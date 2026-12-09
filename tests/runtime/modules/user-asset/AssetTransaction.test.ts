import { describe, expect, it, vi } from 'vitest';

import { DomainError, fail } from '@framework/kernel';
import {
    AssetCodeCodec,
    AssetCodeLayout,
    AssetContainerService,
    AssetDefinitionRegistry,
    AssetInstanceRepository,
    AssetPolicyRegistry,
    AssetTransaction,
} from '@framework/user-asset';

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
    it('does not let concurrent transactions spend a balance that will be rolled back', async () => {
        const assets = await createUserAssets();
        const credit = new AssetTransaction('credit', assets);
        credit.add('bag', 'currency.gold', 5);
        credit.remove('bag', 'item.potion', 3);
        const spend = new AssetTransaction('spend', assets);
        spend.remove('bag', 'currency.gold', 12);

        const results = await Promise.all([credit.commit(), spend.commit()]);

        expect(results.map((result) => result.ok)).toEqual([false, false]);
        expect(assets.count('bag', 'currency.gold')).toBe(10);
    });

    it('coalesces simultaneous commits on one transaction', async () => {
        const assets = await createUserAssets();
        const transaction = new AssetTransaction('reward', assets);
        transaction.add('bag', 'currency.gold', 5);

        const first = transaction.commit();
        const second = transaction.commit();

        expect(first).toBe(second);
        expect((await first).ok).toBe(true);
        expect(assets.count('bag', 'currency.gold')).toBe(15);
    });

    it('reports a failed compensation and prevents a retry of a partially applied transaction', async () => {
        const assets = await createUserAssets();
        const transaction = new AssetTransaction('reward', assets);
        transaction.add('bag', 'currency.gold', 5);
        transaction.remove('bag', 'item.potion', 3);
        const remove = assets.remove.bind(assets);
        vi.spyOn(assets, 'remove').mockImplementation((container, asset, amount) =>
            asset === 'currency.gold'
                ? Promise.resolve(fail(new DomainError('Rollback write failed')))
                : remove(container, asset, amount),
        );

        const result = await transaction.commit();

        expect(result).toMatchObject({
            ok: false,
            error: { code: 'asset-transaction-rollback-failed' },
        });
        expect(await transaction.commit()).toBe(result);
        expect(assets.count('bag', 'currency.gold')).toBe(15);
    });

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
