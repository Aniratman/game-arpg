import { describe, expect, it } from 'vitest';

import { DomainError, fail, succeed } from '@framework/kernel';
import type { OperationResult } from '@framework/kernel';
import { RewardService } from '@framework/modules/reward';
import type { RewardGrant, RewardHandler, RewardReservation } from '@framework/modules/reward';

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
});
