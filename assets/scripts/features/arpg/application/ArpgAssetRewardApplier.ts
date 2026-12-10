import type { AssetRewardApplier, RevertAssetReward } from './ArpgAssetRewardHandler';

import { DomainError, fail, succeed } from '@framework/kernel';
import type { OperationResult } from '@framework/kernel';
import type {
    AssetContainerService,
    AssetDefinitionRegistry,
    AssetInstanceRepository,
    AssetInstanceId,
} from '@framework/user-asset';

export interface AssetRewardDefinition {
    readonly key: string;
    readonly containerKey: string;
    readonly stackable: boolean;
}

export class ArpgAssetRewardApplier implements AssetRewardApplier {
    private readonly definitionsByKey: ReadonlyMap<string, AssetRewardDefinition>;

    public constructor(
        private readonly containers: AssetContainerService,
        private readonly definitions: AssetDefinitionRegistry,
        private readonly instances: AssetInstanceRepository,
        definitionsByKey: readonly AssetRewardDefinition[],
    ) {
        this.definitionsByKey = new Map(definitionsByKey.map((entry) => [entry.key, entry]));
    }

    public async apply(id: string, amount: number): Promise<OperationResult<RevertAssetReward>> {
        const reward = this.definitionsByKey.get(id);
        const definition = this.definitions.getByKey(id);
        if (reward === undefined || definition === undefined) {
            return fail(new DomainError(`Asset reward is unknown: ${id}`, 'missing-asset-reward'));
        }
        if (!Number.isInteger(amount) || amount <= 0) {
            return fail(
                new DomainError('Asset reward amount must be positive', 'invalid-asset-amount'),
            );
        }

        if (reward.stackable) {
            const result = await this.containers.add(reward.containerKey, id, amount);
            if (!result.ok) {
                return result;
            }
            return succeed(async () => {
                const removed = await this.containers.remove(reward.containerKey, id, amount);
                if (!removed.ok) {
                    throw removed.error;
                }
            });
        }

        const created: AssetInstanceId[] = [];
        for (let index = 0; index < amount; index += 1) {
            const instance = this.instances.create(definition.code, {
                containerKey: reward.containerKey,
                rewardId: id,
            });
            created.push(instance.instanceId);
        }
        return succeed(async () => {
            for (const instanceId of created) {
                this.instances.remove(instanceId);
            }
        });
    }
}
