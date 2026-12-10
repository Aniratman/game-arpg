import { describe, expect, it } from 'vitest';

import { ArpgAssetRewardApplier } from '../../../assets/scripts/features/arpg/application/ArpgAssetRewardApplier';

import {
    AssetCodeCodec,
    AssetCodeLayout,
    AssetContainerService,
    AssetDefinitionRegistry,
    AssetInstanceRepository,
    AssetPolicyRegistry,
} from '@framework/user-asset';

function createApplier() {
    const codec = new AssetCodeCodec(AssetCodeLayout.Version1);
    const definitions = new AssetDefinitionRegistry(
        [
            {
                key: 'currency.gold',
                code: codec.pack({
                    layoutVersion: 1,
                    domain: 2,
                    kind: 10,
                    serial: 1,
                }),
                domain: 2,
                kind: 10,
                stackable: true,
            },
            {
                key: 'equipment.iron-helm',
                code: codec.pack({
                    layoutVersion: 1,
                    domain: 1,
                    kind: 4,
                    serial: 2,
                }),
                domain: 1,
                kind: 4,
                stackable: false,
            },
        ],
        codec,
    );
    const policies = new AssetPolicyRegistry([
        {
            key: 'container.currency',
            capacity: 8,
            allowStackable: true,
            allowUnique: false,
        },
        {
            key: 'container.equipment',
            capacity: 12,
            allowStackable: false,
            allowUnique: true,
        },
    ]);
    const instances = new AssetInstanceRepository();
    const containers = new AssetContainerService(definitions, instances, policies);
    const applier = new ArpgAssetRewardApplier(containers, definitions, instances, [
        {
            key: 'currency.gold',
            containerKey: 'container.currency',
            stackable: true,
        },
        {
            key: 'equipment.iron-helm',
            containerKey: 'container.equipment',
            stackable: false,
        },
    ]);
    return {
        applier,
        containers,
        definitions,
        instances,
    };
}

describe('ARPG asset reward applier', () => {
    it('adds stackable rewards to their configured container', async () => {
        const { applier, containers } = createApplier();

        const result = await applier.apply('currency.gold', 25);

        expect(result.ok).toBe(true);
        expect(containers.count('container.currency', 'currency.gold')).toBe(25);
    });

    it('creates and rolls back unique equipment instances', async () => {
        const { applier, definitions, instances } = createApplier();
        const definition = definitions.getByKey('equipment.iron-helm');

        expect(definition).toBeDefined();
        const applyResult = await applier.apply('equipment.iron-helm', 2);
        if (!applyResult.ok) {
            throw applyResult.error;
        }
        expect(instances.getByAssetCode(definition?.code ?? 0)).toHaveLength(2);

        await applyResult.value();
        expect(instances.getByAssetCode(definition?.code ?? 0)).toHaveLength(0);
    });

    it('compensates the first grant without removing later equipment', async () => {
        const { applier, instances } = createApplier();
        const first = await applier.apply('equipment.iron-helm', 1);
        const second = await applier.apply('equipment.iron-helm', 1);
        if (!first.ok) {
            throw first.error;
        }
        if (!second.ok) {
            throw second.error;
        }
        const latest = instances.entries().at(-1);

        await first.value();

        expect(instances.entries()).toEqual([latest]);
    });
});
