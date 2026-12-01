import { JsonAsset, type AssetManager } from 'cc';

import type {
    AssetContainerConfig,
    AssetDefinitionConfig,
    AssetPolicyConfig,
    EnemyConfig,
    EquipmentConfig,
    FloorConfig,
    GuideConfig,
    LocalizationEntryConfig,
    LocaleConfig,
    LootTableConfig,
    QuestConfig,
    RedDotConfig,
    RelicConfig,
    RoomConfig,
    SkillConfig,
    SystemConfig,
    WeaponConfig,
} from '../../../generated/config/ConfigTypes';

import { createLocalizationContent } from './LocalizationContent';
import type { LocalizationContent } from './LocalizationContent';

import type { CocosBundleLoader } from '@framework/cocos';
import { DomainError, fail, succeed } from '@framework/kernel';
import type { OperationResult } from '@framework/kernel';

export type {
    AssetContainerConfig,
    AssetDefinitionConfig,
    AssetPolicyConfig,
    EnemyConfig,
    EquipmentConfig,
    FloorConfig,
    GuideConfig,
    LocalizationEntryConfig,
    LocaleConfig,
    LootTableConfig,
    QuestConfig,
    RedDotConfig,
    RelicConfig,
    RoomConfig,
    SkillConfig,
    SystemConfig,
    WeaponConfig,
};

export interface ArpgContent {
    readonly system: ReadonlyMap<string, SystemConfig>;
    readonly weapons: ReadonlyMap<string, WeaponConfig>;
    readonly skills: ReadonlyMap<string, SkillConfig>;
    readonly floors: ReadonlyMap<string, FloorConfig>;
    readonly enemies: ReadonlyMap<string, EnemyConfig>;
    readonly rooms: ReadonlyMap<string, RoomConfig>;
    readonly lootTables: ReadonlyMap<string, LootTableConfig>;
    readonly localization: LocalizationContent;
    readonly equipment: ReadonlyMap<string, EquipmentConfig>;
    readonly relics: ReadonlyMap<string, RelicConfig>;
    readonly quests: ReadonlyMap<string, QuestConfig>;
    readonly guides: ReadonlyMap<string, GuideConfig>;
    readonly redDots: ReadonlyMap<string, RedDotConfig>;
    readonly assetDefinitions: ReadonlyMap<string, AssetDefinitionConfig>;
    readonly assetContainers: ReadonlyMap<string, AssetContainerConfig>;
    readonly assetPolicies: ReadonlyMap<string, AssetPolicyConfig>;
}

interface LoadedArpgTables {
    readonly system: readonly SystemConfig[];
    readonly weapons: readonly WeaponConfig[];
    readonly skills: readonly SkillConfig[];
    readonly floors: readonly FloorConfig[];
    readonly enemies: readonly EnemyConfig[];
    readonly lootTables: readonly LootTableConfig[];
    readonly rooms: readonly RoomConfig[];
    readonly locales: readonly LocaleConfig[];
    readonly localization: readonly LocalizationEntryConfig[];
    readonly equipment: readonly EquipmentConfig[];
    readonly relics: readonly RelicConfig[];
    readonly quests: readonly QuestConfig[];
    readonly guides: readonly GuideConfig[];
    readonly redDots: readonly RedDotConfig[];
    readonly assetDefinitions: readonly AssetDefinitionConfig[];
    readonly assetContainers: readonly AssetContainerConfig[];
    readonly assetPolicies: readonly AssetPolicyConfig[];
}

export class ArpgContentLoader {
    public constructor(private readonly bundles: CocosBundleLoader) {}

    public async load(): Promise<OperationResult<ArpgContent>> {
        const common = await this.bundles.load('config-common');
        if (!common.ok) {
            return common;
        }
        const arpg = await this.bundles.load('config-arpg');
        if (!arpg.ok) {
            return arpg;
        }

        try {
            const tables = await this.loadTables(common.value, arpg.value);
            return succeed(createArpgContent(tables));
        } catch (error: unknown) {
            const message = error instanceof Error ? error.message : String(error);
            return fail(new DomainError(message, 'arpg-content-load-error'));
        }
    }

    private async loadTables(
        common: AssetManager.Bundle,
        arpg: AssetManager.Bundle,
    ): Promise<LoadedArpgTables> {
        const [
            system,
            weapons,
            skills,
            floors,
            enemies,
            lootTables,
            rooms,
            locales,
            localization,
            equipment,
            relics,
            quests,
            guides,
            redDots,
            assetDefinitions,
            assetContainers,
            assetPolicies,
        ] = await Promise.all([
            this.loadJson<readonly SystemConfig[]>(common, 'tables/shared/config/System'),
            this.loadJson<readonly WeaponConfig[]>(arpg, 'tables/arpg/combat/Weapon'),
            this.loadJson<readonly SkillConfig[]>(arpg, 'tables/arpg/combat/Skill'),
            this.loadJson<readonly FloorConfig[]>(arpg, 'tables/arpg/dungeon/Floor'),
            this.loadJson<readonly EnemyConfig[]>(arpg, 'tables/arpg/dungeon/Enemy'),
            this.loadJson<readonly LootTableConfig[]>(arpg, 'tables/arpg/loot/LootTable'),
            this.loadJson<readonly RoomConfig[]>(arpg, 'tables/arpg/dungeon/Room'),
            this.loadJson<readonly LocaleConfig[]>(common, 'tables/shared/localization/Locale'),
            this.loadJson<readonly LocalizationEntryConfig[]>(
                common,
                'tables/shared/localization/LocalizationEntry',
            ),
            this.loadJson<readonly EquipmentConfig[]>(arpg, 'tables/arpg/equipment/Equipment'),
            this.loadJson<readonly RelicConfig[]>(arpg, 'tables/arpg/loot/Relic'),
            this.loadJson<readonly QuestConfig[]>(arpg, 'tables/arpg/guidance/Quest'),
            this.loadJson<readonly GuideConfig[]>(arpg, 'tables/arpg/guidance/Guide'),
            this.loadJson<readonly RedDotConfig[]>(arpg, 'tables/arpg/ui/RedDot'),
            this.loadJson<readonly AssetDefinitionConfig[]>(
                common,
                'tables/shared/asset/AssetDefinition',
            ),
            this.loadJson<readonly AssetContainerConfig[]>(
                common,
                'tables/shared/asset/AssetContainer',
            ),
            this.loadJson<readonly AssetPolicyConfig[]>(common, 'tables/shared/asset/AssetPolicy'),
        ]);
        return {
            system,
            weapons,
            skills,
            floors,
            enemies,
            lootTables,
            rooms,
            locales,
            localization,
            equipment,
            relics,
            quests,
            guides,
            redDots,
            assetDefinitions,
            assetContainers,
            assetPolicies,
        };
    }

    private loadJson<T>(bundle: AssetManager.Bundle, path: string): Promise<T> {
        return new Promise((resolve, reject) => {
            bundle.load(path, JsonAsset, (error, asset) => {
                if (error !== null && error !== undefined) {
                    reject(new Error(`Failed to load ${path}: ${error.message}`));
                    return;
                }
                resolve(asset.json as T);
            });
        });
    }
}

function createArpgContent(tables: LoadedArpgTables): ArpgContent {
    return {
        system: toMap(tables.system),
        weapons: toMap(tables.weapons),
        skills: toMap(tables.skills),
        floors: toMap(tables.floors),
        enemies: toMap(tables.enemies),
        rooms: toMap(tables.rooms),
        lootTables: toMap(tables.lootTables),
        localization: createLocalizationContent(tables.locales, tables.localization),
        equipment: toMap(tables.equipment),
        relics: toMap(tables.relics),
        quests: toMap(tables.quests),
        guides: toMap(tables.guides),
        redDots: toMap(tables.redDots),
        assetDefinitions: toMap(tables.assetDefinitions),
        assetContainers: toMap(tables.assetContainers),
        assetPolicies: toMap(tables.assetPolicies),
    };
}

function toMap<T extends { readonly id: string }>(items: readonly T[]): ReadonlyMap<string, T> {
    return new Map(items.map((item) => [item.id, item]));
}
