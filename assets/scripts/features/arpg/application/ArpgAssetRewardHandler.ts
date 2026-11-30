import { DomainError, fail, succeed } from '../../../framework/kernel';
import type { OperationResult } from '../../../framework/kernel';
import type {
    RewardGrant,
    RewardHandler,
    RewardReservation,
} from '../../../framework/modules/reward';

export interface AssetRewardApplier {
    apply(kind: string, id: string, amount: number): Promise<OperationResult<void>>;
    rollback(kind: string, id: string, amount: number): Promise<void>;
}

interface AssetReservationData {
    readonly kind: string;
    readonly id: string;
    readonly amount: number;
}

export class ArpgAssetRewardHandler implements RewardHandler {
    public readonly kind = 'asset';

    public constructor(private readonly applier: AssetRewardApplier) {}

    public async prepare(grant: RewardGrant): Promise<OperationResult<RewardReservation>> {
        if (grant.id === undefined || grant.id.length === 0 || grant.amount < 0) {
            return fail(new DomainError('Invalid asset reward', 'invalid-asset-reward'));
        }
        return succeed<RewardReservation>({
            kind: this.kind,
            data: {
                kind: grant.kind,
                id: grant.id,
                amount: grant.amount,
            },
        });
    }

    public async commit(reservation: RewardReservation): Promise<OperationResult<void>> {
        const data = reservation.data as AssetReservationData;
        return this.applier.apply(data.kind, data.id, data.amount);
    }

    public async rollback(reservation: RewardReservation): Promise<void> {
        const data = reservation.data as AssetReservationData;
        await this.applier.rollback(data.kind, data.id, data.amount);
    }
}
