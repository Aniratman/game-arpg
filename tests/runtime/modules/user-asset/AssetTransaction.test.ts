import { describe, expect, it } from 'vitest';

import {
    AssetCodeCodec,
    AssetCodeLayout,
    AssetContainerService,
    AssetDefinitionRegistry,
    AssetInstanceRepository,
    AssetPolicyRegistry,
    AssetTransaction,
} from '@framework/modules/user-asset';

async function createUserAssets() {
    const codec = new AssetCodeCodec(AssetCodeLayout.Version1);
    const goldCode = codec.pack({ layoutVersion: 1, domain: 2, kind: 10, serial: 1 });
    const potionCode = codec.pack({ layoutVersion: 1, domain: 2, kind: 10, serial: 2 });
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
                key: 'item.potion',
                code: potionCode,
                domain: 2,
                kind: 10,
                stackable: true,
            },
        ],
        codec,
    );
    const policies = new AssetPolicyRegistry([
        { key: 'bag', capacity: 99, allowStackable: true, allowUnique: true },
    ]);
    const service = new AssetContainerService(definitions, new AssetInstanceRepository(), policies);
    await service.add('bag', 'currency.gold', 10);
    await service.add('bag', 'item.potion', 2);
    return service;
}

describe('资产事务', () => {
    it('任一步失败时回滚全部资产变更', async () => {
        const assets = await createUserAssets();
        const transaction = new AssetTransaction('reward-1', assets);
        transaction.remove('bag', 'currency.gold', 5);
        transaction.remove('bag', 'item.potion', 3);

        const result = await transaction.commit();

        expect(result.ok).toBe(false);
        expect(assets.count('bag', 'currency.gold')).toBe(10);
        expect(assets.count('bag', 'item.potion')).toBe(2);
    });
});
