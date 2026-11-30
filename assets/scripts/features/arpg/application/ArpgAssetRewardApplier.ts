import { DomainError, fail, succeed } from '../../../framework/kernel';
import type { OperationResult } from '../../../framework/kernel';
import type {
    AssetContainerService,
    AssetDefinitionRegistry,
    AssetInstanceRepository,
} from '../../../framework/modules/user-asset';

import type { AssetRewardApplier } from './ArpgAssetRewardHandler';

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

    public async apply(_kind: string, id: string, amount: number): Promise<OperationResult<void>> {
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
            return this.containers.add(reward.containerKey, id, amount);
        }

        for (let index = 0; index < amount; index += 1) {
            this.instances.create(definition.code, {
                containerKey: reward.containerKey,
                rewardId: id,
            });
        }
        return succeed(undefined);
    }

    public async rollback(_kind: string, id: string, amount: number): Promise<void> {
        const reward = this.definitionsByKey.get(id);
        const definition = this.definitions.getByKey(id);
        if (reward === undefined || definition === undefined || amount <= 0) {
            return;
        }

        if (reward.stackable) {
            await this.containers.remove(reward.containerKey, id, amount);
            return;
        }

        const created = this.instances
            .getByAssetCode(definition.code)
            .filter((instance) => instance.state.rewardId === id)
            .slice(-amount);
        for (const instance of created) {
            this.instances.remove(instance.instanceId);
        }
    }
}
