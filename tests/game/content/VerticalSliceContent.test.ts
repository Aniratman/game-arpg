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
        const [
            commonManifest,
            arpgManifest,
            weapons,
            enemies,
            equipment,
            relics,
            floors,
            assets,
            conditions,
            system,
            settings,
            rewards,
            questObjectives,
        ] = await Promise.all([
            readJson<ConfigManifest>(join(root, 'assets/bundles/config-common/manifest.json')),
            readJson<ConfigManifest>(join(root, 'assets/bundles/config-arpg/manifest.json')),
            readJson<readonly unknown[]>(
                join(root, 'assets/bundles/config-arpg/tables/arpg/combat/Weapon.json'),
            ),
            readJson<readonly unknown[]>(
                join(root, 'assets/bundles/config-arpg/tables/arpg/dungeon/Enemy.json'),
            ),
            readJson<readonly unknown[]>(
                join(root, 'assets/bundles/config-arpg/tables/arpg/equipment/Equipment.json'),
            ),
            readJson<readonly unknown[]>(
                join(root, 'assets/bundles/config-arpg/tables/arpg/loot/Relic.json'),
            ),
            readJson<readonly unknown[]>(
                join(root, 'assets/bundles/config-arpg/tables/arpg/dungeon/Floor.json'),
            ),
            readJson<{ readonly assets: readonly { readonly key: string }[] }>(
                join(root, 'configs/identity/AssetCodeRegistry.json'),
            ),
            readJson<readonly unknown[]>(
                join(root, 'assets/bundles/config-common/tables/shared/rules/Condition.json'),
            ),
            readJson<Readonly<Record<string, unknown>>>(
                join(root, 'assets/bundles/config-common/tables/shared/config/System.json'),
            ),
            readJson<Readonly<Record<string, unknown>>>(
                join(
                    root,
                    'assets/bundles/config-common/tables/shared/settings/SettingDefinition.json',
                ),
            ),
            readJson<readonly unknown[]>(
                join(root, 'assets/bundles/config-arpg/tables/arpg/reward/Reward.json'),
            ),
            readJson<readonly unknown[]>(
                join(root, 'assets/bundles/config-arpg/tables/arpg/guidance/QuestObjective.json'),
            ),
        ]);
        const manifestTables = [...commonManifest.tables, ...arpgManifest.tables];

        expect(manifestTables).toHaveLength(25);
        expect(arpgManifest.tables.map(({ tableKey }) => tableKey)).toContain(
            'arpg.audio.AudioRoute',
        );
        expect(arpgManifest.tables.map(({ tableKey }) => tableKey)).toContain('arpg.ui.UiRoute');
        expect(manifestTables.every((table) => table.hash.length === 64)).toBe(true);
        expect(commonManifest.tables.every((table) => table.tableKey.startsWith('shared.'))).toBe(
            true,
        );
        expect(arpgManifest.tables.every((table) => table.tableKey.startsWith('arpg.'))).toBe(true);
        expect(weapons).toHaveLength(3);
        expect(enemies).toHaveLength(7);
        expect(equipment).toHaveLength(12);
        expect(relics).toHaveLength(12);
        expect(floors).toHaveLength(3);
        expect(assets.assets).toHaveLength(29);
        expect(conditions).toHaveLength(6);
        expect(system['system.debug-draw']).toBe(false);
        expect(typeof system['system.player-move-speed']).toBe('number');
        expect(Object.keys(settings)).toHaveLength(6);
        expect(settings['setting.audio.master']).toMatchObject({
            defaultValue: 1,
            minValue: 0,
            maxValue: 1,
        });
        expect(settings['setting.gameplay.vibration']).toMatchObject({
            defaultValue: true,
            options: [true, false],
        });
        expect(rewards).toHaveLength(3);
        expect(questObjectives).toHaveLength(3);
    });
});

async function readJson<T>(path: string): Promise<T> {
    return JSON.parse(await readFile(path, 'utf8')) as T;
}
