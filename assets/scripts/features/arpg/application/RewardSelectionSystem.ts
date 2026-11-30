import { RewardService } from '../../../framework/modules/reward';
import type { RewardOption } from '../domain/loot/LootRoller';

export class RewardSelectionSystem {
    private options: readonly RewardOption[] = [];
    private selectionId: string | null = null;

    public constructor(private readonly rewards: RewardService) {}

    public present(selectionId: string, options: readonly RewardOption[]): void {
        this.selectionId = selectionId;
        this.options = [...options];
    }

    public get currentOptions(): readonly RewardOption[] {
        return this.options;
    }

    public async choose(index: number): Promise<boolean> {
        const selectionId = this.selectionId;
        const option = this.options[index];
        if (selectionId === null || option === undefined) {
            return false;
        }

        const result = await this.rewards.grant({
            idempotencyKey: `${selectionId}:${option.id}`,
            rewards: [
                {
                    kind: 'asset',
                    id: option.id,
                    amount: option.amount,
                },
            ],
        });
        if (!result.ok) {
            return false;
        }

        this.selectionId = null;
        this.options = [];
        return true;
    }
}
