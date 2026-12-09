import { describe, expect, it } from 'vitest';

import { DomainError, fail, succeed } from '@framework/kernel';
import type { OperationResult } from '@framework/kernel';
import { RewardService } from '@framework/reward';
import type {
    RewardGrant,
    RewardHandler,
    RewardIdempotencyStore,
    RewardReservation,
} from '@framework/reward';

class GoldHandler implements RewardHandler {
    public readonly kind = 'gold';

    public constructor(public readonly state: { gold: number }) {}

    public async prepare(grant: RewardGrant) {
        return succeed<RewardReservation>({
            kind: this.kind,
            data: grant,
        });
    }

    public async commit(reservation: RewardReservation) {
        const grant = reservation.data as RewardGrant;
        this.state.gold += grant.amount;
        return succeed(undefined);
    }

    public async rollback(reservation: RewardReservation): Promise<void> {
        const grant = reservation.data as RewardGrant;
        this.state.gold -= grant.amount;
    }
}

class FailingItemHandler implements RewardHandler {
    public readonly kind = 'item';

    public async prepare() {
        return fail(new DomainError('背包已满', 'reward-inventory-full'));
    }

    public async commit(): Promise<OperationResult<void>> {
        return succeed(undefined);
    }

    public async rollback(): Promise<void> {}
}

describe('reward idempotency retention', () => {
    it('keeps accepting new keys in a long default session', async () => {
        const service = new RewardService([]);
        for (let index = 0; index < 10_001; index += 1) {
            const result = await service.grant({ idempotencyKey: String(index), rewards: [] });
            if (!result.ok) {
                throw result.error;
            }
        }
    });

    it('fails closed at capacity without replaying existing keys', async () => {
        const state = { gold: 0 };
        const service = new RewardService([new GoldHandler(state)], { maxRetainedKeys: 1 });
        const rewards = [{ kind: 'gold', amount: 2 }];
        const first = service.grant({ idempotencyKey: 'first', rewards });
        await expect(service.grant({ idempotencyKey: 'second', rewards })).resolves.toMatchObject({
            ok: false,
            error: { code: 'reward-idempotency-capacity' },
        });
        await expect(first).resolves.toEqual(succeed(undefined));
        await expect(service.grant({ idempotencyKey: 'first', rewards })).resolves.toEqual(
            succeed(undefined),
        );
        expect(state.gold).toBe(2);
    });

    it('delegates cross-instance deduplication to the configured store', async () => {
        const state = { gold: 0 };
        const results = new Map<string, OperationResult<void>>();
        const idempotencyStore: RewardIdempotencyStore = {
            async execute(key, execute) {
                const existing = results.get(key);
                if (existing !== undefined) {
                    return existing;
                }
                const result = await execute();
                results.set(key, result);
                return result;
            },
        };
        const createService = () =>
            new RewardService([new GoldHandler(state)], { idempotencyStore });
        const request = { idempotencyKey: 'persisted', rewards: [{ kind: 'gold', amount: 2 }] };

        await expect(createService().grant(request)).resolves.toEqual(succeed(undefined));
        await expect(createService().grant(request)).resolves.toEqual(succeed(undefined));
        expect(state.gold).toBe(2);
    });
});

function createReservingHandler(
    kind: string,
    cleanup: string[],
    outcomes: {
        prepare?: 'fail' | 'throw';
        commit?: 'fail' | 'throw';
        rollback?: 'throw';
    } = {},
) {
    const reserved = new Set<RewardReservation>();
    const granted = new Set<RewardReservation>();
    const handler: RewardHandler & {
        release(reservation: RewardReservation): Promise<void>;
    } = {
        kind,
        async prepare(grant) {
            if (outcomes.prepare === 'throw') {
                throw new Error('prepare rejected');
            }
            if (outcomes.prepare === 'fail') {
                return fail(new DomainError('prepare failed', 'prepare-failed'));
            }
            const reservation = { kind, data: grant };
            reserved.add(reservation);
            return succeed(reservation);
        },
        async commit(reservation) {
            if (outcomes.commit === 'throw') {
                throw new Error('commit rejected');
            }
            if (outcomes.commit === 'fail') {
                return fail(new DomainError('commit failed', 'commit-failed'));
            }
            reserved.delete(reservation);
            granted.add(reservation);
            return succeed(undefined);
        },
        async rollback(reservation) {
            if (outcomes.rollback === 'throw') {
                throw new Error('rollback rejected');
            }
            granted.delete(reservation);
            cleanup.push(`rollback:${kind}`);
        },
        async release(reservation) {
            reserved.delete(reservation);
            cleanup.push(`release:${kind}`);
        },
    };
    return { handler, reserved, granted };
}

describe('奖励模块', () => {
    it('处理器准备失败时不产生部分奖励', async () => {
        const state = { gold: 0 };
        const reward = new RewardService([new GoldHandler(state), new FailingItemHandler()]);

        const result = await reward.grant({
            idempotencyKey: 'quest-1',
            rewards: [
                { kind: 'gold', amount: 10 },
                { kind: 'item', id: 'potion', amount: 1 },
            ],
        });

        expect(result.ok).toBe(false);
        expect(state.gold).toBe(0);
    });

    it.each([
        { outcome: 'missing', code: 'missing-reward-handler' },
        { outcome: 'fail', code: 'prepare-failed' },
        { outcome: 'throw', code: 'reward-handler-failed' },
    ] as const)(
        'releases earlier reservations when prepare is $outcome',
        async ({ outcome, code }) => {
            const cleanup: string[] = [];
            const first = createReservingHandler('first', cleanup);
            const second = createReservingHandler('second', cleanup);
            const handlers = [first.handler, second.handler];
            if (outcome !== 'missing') {
                handlers.push(
                    createReservingHandler('failing', cleanup, { prepare: outcome }).handler,
                );
            }
            const reward = new RewardService(handlers);

            const result = await reward.grant({
                idempotencyKey: 'prepare-failure',
                rewards: [
                    { kind: 'first', amount: 1 },
                    { kind: 'second', amount: 1 },
                    { kind: 'failing', amount: 1 },
                ],
            });

            expect(result).toMatchObject({ ok: false, error: { code } });
            expect(first.reserved.size + second.reserved.size).toBe(0);
            expect(cleanup).toEqual(['release:second', 'release:first']);
        },
    );

    it.each([
        { outcome: 'fail', code: 'commit-failed' },
        { outcome: 'throw', code: 'reward-handler-failed' },
    ] as const)('compensates grants after commit $outcome', async ({ outcome, code }) => {
        const cleanup: string[] = [];
        const state = { gold: 20 };
        const failing = createReservingHandler('failing', cleanup, { commit: outcome });
        const later = createReservingHandler('later', cleanup);
        const reward = new RewardService([new GoldHandler(state), failing.handler, later.handler]);

        const result = await reward.grant({
            idempotencyKey: 'commit-failure',
            rewards: [
                { kind: 'gold', amount: 10 },
                { kind: 'failing', amount: 1 },
                { kind: 'later', amount: 1 },
            ],
        });

        expect(result).toMatchObject({ ok: false, error: { code } });
        expect(state.gold).toBe(20);
        expect(failing.reserved.size + later.reserved.size).toBe(0);
        expect(cleanup).toEqual(['release:later', 'release:failing']);
    });

    it('continues compensation when one rollback throws', async () => {
        const cleanup: string[] = [];
        const state = { gold: 20 };
        const second = createReservingHandler('second', cleanup, { rollback: 'throw' });
        const failing = createReservingHandler('failing', cleanup, { commit: 'fail' });
        const reward = new RewardService([new GoldHandler(state), second.handler, failing.handler]);

        const result = await reward.grant({
            idempotencyKey: 'rollback-failure',
            rewards: [
                { kind: 'gold', amount: 10 },
                { kind: 'second', amount: 1 },
                { kind: 'failing', amount: 1 },
            ],
        });

        expect(result).toMatchObject({ ok: false, error: { code: 'reward-cleanup-failed' } });
        if (!result.ok) {
            expect(result.error.cause).toBeInstanceOf(AggregateError);
        }
        expect(failing.reserved.size).toBe(0);
        expect(state.gold).toBe(20);
    });

    it('does not repeat a grant when rollback left a partial result', async () => {
        const cleanup: string[] = [];
        const first = createReservingHandler('first', cleanup, { rollback: 'throw' });
        const failing = createReservingHandler('failing', cleanup, { commit: 'fail' });
        const reward = new RewardService([first.handler, failing.handler]);
        const request = {
            idempotencyKey: 'partially-applied',
            rewards: [
                { kind: 'first', amount: 1 },
                { kind: 'failing', amount: 1 },
            ],
        };

        const failure = await reward.grant(request);
        const retry = await reward.grant(request);

        expect(failure).toMatchObject({ ok: false, error: { code: 'reward-cleanup-failed' } });
        expect(first.granted.size).toBe(1);
        expect(retry).toMatchObject({ ok: false, error: { code: 'reward-cleanup-failed' } });
    });

    it('allows a retry after a fully compensated failure', async () => {
        const outcomes: { commit?: 'fail' } = { commit: 'fail' };
        const failing = createReservingHandler('failing', [], outcomes);
        const state = { gold: 20 };
        const reward = new RewardService([new GoldHandler(state), failing.handler]);
        const request = {
            idempotencyKey: 'retry-after-cleanup',
            rewards: [
                { kind: 'gold', amount: 10 },
                { kind: 'failing', amount: 1 },
            ],
        };

        expect((await reward.grant(request)).ok).toBe(false);
        expect(state.gold).toBe(20);
        delete outcomes.commit;
        expect((await reward.grant(request)).ok).toBe(true);
        expect(state.gold).toBe(30);
    });

    it('grants concurrent requests with the same key only once', async () => {
        const state = { gold: 0 };
        const reward = new RewardService([new GoldHandler(state)]);
        const request = {
            idempotencyKey: 'same-key',
            rewards: [{ kind: 'gold', amount: 10 }],
        };

        const results = await Promise.all([reward.grant(request), reward.grant(request)]);

        expect(results.every((result) => result.ok)).toBe(true);
        expect(state.gold).toBe(10);
    });
});
