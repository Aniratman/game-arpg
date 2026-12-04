import { JsonAsset, type AssetManager } from 'cc';

import type {
    AssetContainerConfig,
    AssetDefinitionConfig,
    AssetPolicyConfig,
    ConditionConfig,
    EnemyConfig,
    EquipmentConfig,
    FloorConfig,
    GuideConfig,
    LocalizationEntryConfig,
    LocaleConfig,
    LootTableConfig,
    QuestConfig,
    QuestObjectiveConfig,
    RedDotConfig,
    RelicConfig,
    RewardConfig,
    RoomConfig,
    SettingDefinitionConfig,
    SkillConfig,
    SystemConfig,
    WeaponConfig,
} from '../../../generated/config/ConfigTypes';

import { createLocalizationContent } from './LocalizationContent';
import type { LocalizationContent } from './LocalizationContent';

import type { CocosBundleLoader } from '@framework/cocos';
import { DomainError, fail, succeed, type OperationResult } from '@framework/kernel';

export type {
    AssetContainerConfig,
    AssetDefinitionConfig,
    AssetPolicyConfig,
    ConditionConfig,
    EnemyConfig,
    EquipmentConfig,
    FloorConfig,
    GuideConfig,
    LocalizationEntryConfig,
    LocaleConfig,
    LootTableConfig,
    QuestConfig,
    QuestObjectiveConfig,
    RedDotConfig,
    RelicConfig,
    RewardConfig,
    RoomConfig,
    SettingDefinitionConfig,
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
    readonly questObjectives: ReadonlyMap<string, QuestObjectiveConfig>;
    readonly rewards: ReadonlyMap<string, RewardConfig>;
    readonly guides: ReadonlyMap<string, GuideConfig>;
    readonly redDots: ReadonlyMap<string, RedDotConfig>;
    readonly conditions: ReadonlyMap<string, ConditionConfig>;
    readonly settings: ReadonlyMap<string, SettingDefinitionConfig>;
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
    readonly questObjectives: readonly QuestObjectiveConfig[];
    readonly rewards: readonly RewardConfig[];
    readonly guides: readonly GuideConfig[];
    readonly redDots: readonly RedDotConfig[];
    readonly conditions: readonly ConditionConfig[];
    readonly settings: readonly SettingDefinitionConfig[];
    readonly assetDefinitions: readonly AssetDefinitionConfig[];
    readonly assetContainers: readonly AssetContainerConfig[];
    readonly assetPolicies: readonly AssetPolicyConfig[];
}

export class ArpgContentLoader {
    public constructor(private readonly bundles: CocosBundleLoader) {}

    public async load(): Promise<OperationResult<ArpgContent>> {
        const common = await this.bundles.acquire('config-common');
        if (!common.ok) {
            return common;
        }
        try {
            const arpg = await this.bundles.acquire('config-arpg');
            if (!arpg.ok) {
                return arpg;
            }
            try {
                const tables = await this.loadTables(common.value.bundle, arpg.value.bundle);
                return succeed(createArpgContent(tables));
            } finally {
                arpg.value.dispose();
            }
        } catch (error: unknown) {
            const message = error instanceof Error ? error.message : String(error);
            return fail(new DomainError(message, 'arpg-content-load-error'));
        } finally {
            common.value.dispose();
        }
    }

    private async loadTables(
        common: AssetManager.Bundle,
        arpg: AssetManager.Bundle,
    ): Promise<LoadedArpgTables> {
        const [commonTables, arpgTables, assetTables] = await waitForTables([
            this.loadCommonTables(common),
            this.loadArpgTables(arpg),
            this.loadAssetTables(common),
        ]);
        return {
            ...commonTables,
            ...arpgTables,
            ...assetTables,
        };
    }

    private async loadCommonTables(
        common: AssetManager.Bundle,
    ): Promise<
        Pick<LoadedArpgTables, 'system' | 'locales' | 'localization' | 'conditions' | 'settings'>
    > {
        const [system, locales, localization, conditions, settings] = await waitForTables([
            this.loadJson<readonly SystemConfig[]>(common, 'tables/shared/config/System'),
            this.loadJson<readonly LocaleConfig[]>(common, 'tables/shared/localization/Locale'),
            this.loadJson<readonly LocalizationEntryConfig[]>(
                common,
                'tables/shared/localization/LocalizationEntry',
            ),
            this.loadJson<readonly ConditionConfig[]>(common, 'tables/shared/rules/Condition'),
            this.loadJson<readonly SettingDefinitionConfig[]>(
                common,
                'tables/shared/settings/SettingDefinition',
            ),
        ]);
        return {
            system,
            locales,
            localization,
            conditions,
            settings,
        };
    }

    private async loadArpgTables(
        arpg: AssetManager.Bundle,
    ): Promise<
        Pick<
            LoadedArpgTables,
            | 'weapons'
            | 'skills'
            | 'floors'
            | 'enemies'
            | 'lootTables'
            | 'rooms'
            | 'equipment'
            | 'relics'
            | 'quests'
            | 'questObjectives'
            | 'rewards'
            | 'guides'
            | 'redDots'
        >
    > {
        const [
            weapons,
            skills,
            floors,
            enemies,
            lootTables,
            rooms,
            equipment,
            relics,
            quests,
            questObjectives,
            rewards,
            guides,
            redDots,
        ] = await waitForTables([
            this.loadJson<readonly WeaponConfig[]>(arpg, 'tables/arpg/combat/Weapon'),
            this.loadJson<readonly SkillConfig[]>(arpg, 'tables/arpg/combat/Skill'),
            this.loadJson<readonly FloorConfig[]>(arpg, 'tables/arpg/dungeon/Floor'),
            this.loadJson<readonly EnemyConfig[]>(arpg, 'tables/arpg/dungeon/Enemy'),
            this.loadJson<readonly LootTableConfig[]>(arpg, 'tables/arpg/loot/LootTable'),
            this.loadJson<readonly RoomConfig[]>(arpg, 'tables/arpg/dungeon/Room'),
            this.loadJson<readonly EquipmentConfig[]>(arpg, 'tables/arpg/equipment/Equipment'),
            this.loadJson<readonly RelicConfig[]>(arpg, 'tables/arpg/loot/Relic'),
            this.loadJson<readonly QuestConfig[]>(arpg, 'tables/arpg/guidance/Quest'),
            this.loadJson<readonly QuestObjectiveConfig[]>(
                arpg,
                'tables/arpg/guidance/QuestObjective',
            ),
            this.loadJson<readonly RewardConfig[]>(arpg, 'tables/arpg/reward/Reward'),
            this.loadJson<readonly GuideConfig[]>(arpg, 'tables/arpg/guidance/Guide'),
            this.loadJson<readonly RedDotConfig[]>(arpg, 'tables/arpg/ui/RedDot'),
        ]);
        return {
            weapons,
            skills,
            floors,
            enemies,
            lootTables,
            rooms,
            equipment,
            relics,
            quests,
            questObjectives,
            rewards,
            guides,
            redDots,
        };
    }

    private async loadAssetTables(
        common: AssetManager.Bundle,
    ): Promise<Pick<LoadedArpgTables, 'assetDefinitions' | 'assetContainers' | 'assetPolicies'>> {
        const [assetDefinitions, assetContainers, assetPolicies] = await waitForTables([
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

async function waitForTables<T extends readonly unknown[] | []>(
    loads: T,
): Promise<{ -readonly [Index in keyof T]: Awaited<T[Index]> }> {
    try {
        return await Promise.all(loads);
    } catch (error: unknown) {
        // Keep the bundles alive until Cocos has returned all outstanding table callbacks.
        await Promise.allSettled(loads);
        throw error;
    }
}

function createArpgContent(tables: LoadedArpgTables): ArpgContent {
    const defaultLocale = tables.settings.find(
        (setting) => setting.id === 'setting.localization.locale',
    )?.defaultValue;
    return {
        system: toMap(tables.system),
        weapons: toMap(tables.weapons),
        skills: toMap(tables.skills),
        floors: toMap(tables.floors),
        enemies: toMap(tables.enemies),
        rooms: toMap(tables.rooms),
        lootTables: toMap(tables.lootTables),
        localization: createLocalizationContent(tables.locales, tables.localization, defaultLocale),
        equipment: toMap(tables.equipment),
        relics: toMap(tables.relics),
        quests: toMap(tables.quests),
        questObjectives: toMap(tables.questObjectives),
        rewards: toMap(tables.rewards),
        guides: toMap(tables.guides),
        redDots: toMap(tables.redDots),
        conditions: toMap(tables.conditions),
        settings: toMap(tables.settings),
        assetDefinitions: toMap(tables.assetDefinitions),
        assetContainers: toMap(tables.assetContainers),
        assetPolicies: toMap(tables.assetPolicies),
    };
}

function toMap<T extends { readonly id: string }>(items: readonly T[]): ReadonlyMap<string, T> {
    return new Map(items.map((item) => [item.id, item]));
}
