import { describe, expect, it } from 'vitest';

import {
    AssetCodeCodec,
    AssetCodeLayout,
    AssetDefinitionRegistry,
    AssetPolicyRegistry,
    AssetContainerService,
    AssetInstanceRepository,
} from '@framework/user-asset';

function createContainerService() {
    const codec = new AssetCodeCodec(AssetCodeLayout.Version1);
    const goldCode = codec.pack({
        layoutVersion: 1,
        domain: 2,
        kind: 10,
        serial: 1,
    });
    const equipmentCode = codec.pack({
        layoutVersion: 1,
        domain: 1,
        kind: 4,
        serial: 1,
    });
    const definitions = new AssetDefinitionRegistry(
        [
            {
                key: 'currency.gold',
                code: goldCode,
                domain: 2,
                kind: 10,
                stackable: true,
            },
            {
                key: 'equipment.iron-helm',
                code: equipmentCode,
                domain: 1,
                kind: 4,
                stackable: false,
            },
        ],
        codec,
    );
    const policies = new AssetPolicyRegistry([
        {
            key: 'bag',
            capacity: 99,
            allowStackable: true,
            allowUnique: true,
        },
    ]);

    return {
        service: new AssetContainerService(definitions, new AssetInstanceRepository(), policies),
        goldCode,
        equipmentCode,
    };
}

describe('用户资产容器', () => {
    it('拆分后合并保持总数量不变', async () => {
        const { service } = createContainerService();
        await service.add('bag', 'currency.gold', 10);

        const split = await service.split('bag', 'currency.gold', 4);
        expect(split.ok).toBe(true);
        expect(service.count('bag', 'currency.gold')).toBe(6);

        await service.merge('bag', 'currency.gold');
        expect(service.count('bag', 'currency.gold')).toBe(10);
    });

    it('拒绝超过持有数量或非法容器', async () => {
        const { service } = createContainerService();
        await service.add('bag', 'currency.gold', 10);

        expect((await service.split('bag', 'currency.gold', 11)).ok).toBe(false);
        expect((await service.add('missing', 'currency.gold', 1)).ok).toBe(false);
    });

    it('exports and restores stack balances and unique instances', () => {
        const { service, goldCode, equipmentCode } = createContainerService();
        service.restoreSnapshot({
            containers: [
                {
                    key: 'bag',
                    balances: [{ code: goldCode, amount: 8 }],
                },
            ],
            instances: [
                {
                    instanceId: 7,
                    code: equipmentCode,
                    state: { affix: 'critical' },
                },
            ],
        });

        expect(service.count('bag', 'currency.gold')).toBe(8);
        expect(service.getInstanceRepository().get(7)).toEqual({
            instanceId: 7,
            assetCode: equipmentCode,
            state: { affix: 'critical' },
        });
        expect(service.exportSnapshot()).toEqual({
            containers: [
                {
                    key: 'bag',
                    balances: [{ code: goldCode, amount: 8 }],
                },
            ],
            instances: [
                {
                    instanceId: 7,
                    code: equipmentCode,
                    state: { affix: 'critical' },
                },
            ],
        });
    });
});
