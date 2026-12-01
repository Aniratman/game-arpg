import { describe, expect, it } from 'vitest';

import { succeed } from '@framework/kernel';
import {
    AssetCodeCodec,
    AssetCodeLayout,
    AssetContainerService,
    AssetDefinitionRegistry,
    AssetInstanceRepository,
    AssetPolicyRegistry,
    UserAssetModule,
} from '@framework/user-asset';
import type { UserAssetPersistence, UserAssetSnapshot } from '@framework/user-asset';

describe('user asset module persistence', () => {
    it('restores on start and saves on stop', async () => {
        const fixture = createFixture();
        const persistence = new MemoryPersistence({
            containers: [
                {
                    key: 'bag',
                    balances: [{ code: fixture.goldCode, amount: 12 }],
                },
            ],
            instances: [],
        });
        const module = new UserAssetModule(fixture.service, persistence);

        await module.start();
        expect(fixture.service.count('bag', 'currency.gold')).toBe(12);

        await module.stop();
        expect(persistence.saved?.containers[0]?.balances[0]?.amount).toBe(12);
    });
});

class MemoryPersistence implements UserAssetPersistence {
    public saved: UserAssetSnapshot | null = null;

    public constructor(private readonly initial: UserAssetSnapshot) {}

    public async load() {
        return succeed(this.initial);
    }

    public async save(snapshot: UserAssetSnapshot) {
        this.saved = snapshot;
        return succeed(undefined);
    }
}

function createFixture() {
    const codec = new AssetCodeCodec(AssetCodeLayout.Version1);
    const goldCode = codec.pack({
        layoutVersion: 1,
        domain: 2,
        kind: 10,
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
        ],
        codec,
    );
    const policies = new AssetPolicyRegistry([
        {
            key: 'bag',
            capacity: 10,
            allowStackable: true,
            allowUnique: true,
        },
    ]);
    return {
        service: new AssetContainerService(definitions, new AssetInstanceRepository(), policies),
        goldCode,
    };
}
