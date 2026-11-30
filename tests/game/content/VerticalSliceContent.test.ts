import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

interface ManifestTable {
    readonly tableKey: string;
    readonly hash: string;
}

interface ConfigManifest {
    readonly version: number;
    readonly tables: readonly ManifestTable[];
}

describe('垂直切片配置内容', () => {
    it('生成完整的首版玩法表与资产编码', async () => {
        const root = process.cwd();
        const [manifest, weapons, enemies, equipment, relics, floors, assets] = await Promise.all([
            readJson<ConfigManifest>(
                join(root, 'assets/bundles/config-common/config/manifest.json'),
            ),
            readJson<readonly unknown[]>(
                join(root, 'assets/bundles/config-arpg/config/arpg/combat/Weapon.json'),
            ),
            readJson<readonly unknown[]>(
                join(root, 'assets/bundles/config-arpg/config/arpg/dungeon/Enemy.json'),
            ),
            readJson<readonly unknown[]>(
                join(root, 'assets/bundles/config-arpg/config/arpg/equipment/Equipment.json'),
            ),
            readJson<readonly unknown[]>(
                join(root, 'assets/bundles/config-arpg/config/arpg/loot/Relic.json'),
            ),
            readJson<readonly unknown[]>(
                join(root, 'assets/bundles/config-arpg/config/arpg/dungeon/Floor.json'),
            ),
            readJson<{ readonly assets: readonly { readonly key: string }[] }>(
                join(root, 'configs/identity/AssetCodeRegistry.json'),
            ),
        ]);

        expect(manifest.tables).toHaveLength(19);
        expect(manifest.tables.every((table) => table.hash.length === 64)).toBe(true);
        expect(weapons).toHaveLength(3);
        expect(enemies).toHaveLength(7);
        expect(equipment).toHaveLength(12);
        expect(relics).toHaveLength(12);
        expect(floors).toHaveLength(3);
        expect(assets.assets).toHaveLength(29);
    });
});

async function readJson<T>(path: string): Promise<T> {
    return JSON.parse(await readFile(path, 'utf8')) as T;
}
