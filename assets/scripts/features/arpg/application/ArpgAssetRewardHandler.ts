import { DomainError, fail, succeed } from '@framework/kernel';
import type { OperationResult } from '@framework/kernel';
import type { RewardGrant, RewardHandler, RewardReservation } from '@framework/reward';

export type RevertAssetReward = () => Promise<void>;

export interface AssetRewardApplier {
    apply(id: string, amount: number): Promise<OperationResult<RevertAssetReward>>;
}

export class ArpgAssetRewardHandler implements RewardHandler {
    public readonly kind = 'asset';
    private readonly grants = new WeakMap<RewardReservation, { id: string; amount: number }>();
    private readonly applied = new WeakMap<RewardReservation, RevertAssetReward>();

    public constructor(private readonly applier: AssetRewardApplier) {}

    public async prepare(grant: RewardGrant): Promise<OperationResult<RewardReservation>> {
        if (
            grant.id === undefined ||
            grant.id.length === 0 ||
            !Number.isInteger(grant.amount) ||
            grant.amount <= 0
        ) {
            return fail(new DomainError('Invalid asset reward', 'invalid-asset-reward'));
        }
        const reservation: RewardReservation = { kind: this.kind, data: undefined };
        this.grants.set(reservation, { id: grant.id, amount: grant.amount });
        return succeed(reservation);
    }

    public async commit(reservation: RewardReservation): Promise<OperationResult<void>> {
        const grant = this.grants.get(reservation);
        if (grant === undefined) {
            return fail(
                new DomainError('Unknown asset reward reservation', 'invalid-asset-reward'),
            );
        }
        this.grants.delete(reservation);
        const result = await this.applier.apply(grant.id, grant.amount);
        if (!result.ok) {
            return result;
        }
        this.applied.set(reservation, result.value);
        return succeed(undefined);
    }

    public async rollback(reservation: RewardReservation): Promise<void> {
        await this.applied.get(reservation)?.();
        this.applied.delete(reservation);
    }
}
