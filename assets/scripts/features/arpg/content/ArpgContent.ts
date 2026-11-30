import { JsonAsset, type AssetManager } from 'cc';

import type { CocosBundleLoader } from '../../../cocos/CocosBundleLoader';
import { DomainError, fail, succeed } from '../../../framework/kernel';
import type { OperationResult } from '../../../framework/kernel';
import type {
    AssetContainerConfig,
    AssetDefinitionConfig,
    AssetPolicyConfig,
    EquipmentConfig,
    GuideConfig,
    QuestConfig,
    RedDotConfig,
    RelicConfig,
} from '../../../generated/config/ConfigTypes';

export type {
    AssetContainerConfig,
    AssetDefinitionConfig,
    AssetPolicyConfig,
    EquipmentConfig,
    GuideConfig,
    QuestConfig,
    RedDotConfig,
    RelicConfig,
};

export interface SystemConfig {
    readonly id: string;
    readonly kind: string;
    readonly value: string;
    readonly description: string;
}

export interface WeaponConfig {
    readonly id: string;
    readonly name: string;
    readonly attack: number;
    readonly attackIntervalMs: number;
    readonly range: number;
    readonly projectileSpeed: number;
    readonly defaultSkillId: string;
    readonly assetCode: string;
}

export interface SkillConfig {
    readonly id: string;
    readonly name: string;
    readonly damageRatio: number;
    readonly cooldown: number;
    readonly range: number;
    readonly shape: 'self' | 'arc' | 'line' | 'circle';
    readonly projectileCount: number;
    readonly weaponId: string;
    readonly tags: readonly string[];
}

export interface FloorConfig {
    readonly id: string;
    readonly name: string;
    readonly roomCount: number;
    readonly enemyPool: readonly string[];
    readonly bossId: string;
    readonly level: number;
    readonly accentColor: string;
}

export interface EnemyConfig {
    readonly id: string;
    readonly name: string;
    readonly maxHealth: number;
    readonly attack: number;
    readonly defense: number;
    readonly speed: number;
    readonly attackRange: number;
    readonly attackInterval: number;
    readonly aiProfile: string;
    readonly lootTableId: string;
}

export interface RoomConfig {
    readonly id: string;
    readonly type: 'start' | 'combat' | 'elite' | 'treasure' | 'boss';
    readonly width: number;
    readonly height: number;
    readonly enemyCountMin: number;
    readonly enemyCountMax: number;
    readonly minDepth: number;
    readonly maxDepth: number;
}

export interface LootTableConfig {
    readonly id: string;
    readonly goldMin: number;
    readonly goldMax: number;
    readonly equipmentChance: number;
    readonly relicChance: number;
    readonly equipmentPool: readonly string[];
    readonly relicPool: readonly string[];
}

export interface LocalizationEntryConfig {
    readonly id: string;
    readonly locale: string;
    readonly key: string;
    readonly text: string;
}

export interface ArpgContent {
    readonly system: ReadonlyMap<string, SystemConfig>;
    readonly weapons: ReadonlyMap<string, WeaponConfig>;
    readonly skills: ReadonlyMap<string, SkillConfig>;
    readonly floors: ReadonlyMap<string, FloorConfig>;
    readonly enemies: ReadonlyMap<string, EnemyConfig>;
    readonly rooms: ReadonlyMap<string, RoomConfig>;
    readonly lootTables: ReadonlyMap<string, LootTableConfig>;
    readonly localization: ReadonlyMap<string, string>;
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
            this.loadJson<readonly SystemConfig[]>(common, 'config/shared/config/System'),
            this.loadJson<readonly WeaponConfig[]>(arpg, 'config/arpg/combat/Weapon'),
            this.loadJson<readonly SkillConfig[]>(arpg, 'config/arpg/combat/Skill'),
            this.loadJson<readonly FloorConfig[]>(arpg, 'config/arpg/dungeon/Floor'),
            this.loadJson<readonly EnemyConfig[]>(arpg, 'config/arpg/dungeon/Enemy'),
            this.loadJson<readonly LootTableConfig[]>(arpg, 'config/arpg/loot/LootTable'),
            this.loadJson<readonly RoomConfig[]>(arpg, 'config/arpg/dungeon/Room'),
            this.loadJson<readonly LocalizationEntryConfig[]>(
                common,
                'config/shared/localization/LocalizationEntry',
            ),
            this.loadJson<readonly EquipmentConfig[]>(arpg, 'config/arpg/equipment/Equipment'),
            this.loadJson<readonly RelicConfig[]>(arpg, 'config/arpg/loot/Relic'),
            this.loadJson<readonly QuestConfig[]>(arpg, 'config/arpg/guidance/Quest'),
            this.loadJson<readonly GuideConfig[]>(arpg, 'config/arpg/guidance/Guide'),
            this.loadJson<readonly RedDotConfig[]>(arpg, 'config/arpg/ui/RedDot'),
            this.loadJson<readonly AssetDefinitionConfig[]>(
                common,
                'config/shared/asset/AssetDefinition',
            ),
            this.loadJson<readonly AssetContainerConfig[]>(
                common,
                'config/shared/asset/AssetContainer',
            ),
            this.loadJson<readonly AssetPolicyConfig[]>(common, 'config/shared/asset/AssetPolicy'),
        ]);
        return {
            system,
            weapons,
            skills,
            floors,
            enemies,
            lootTables,
            rooms,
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
        localization: new Map(
            tables.localization
                .filter((entry) => entry.locale === 'zh-CN')
                .map((entry) => [entry.key, entry.text]),
        ),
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

export function findSystemNumber(
    system: ReadonlyMap<string, SystemConfig>,
    id: string,
    fallback: number,
): number {
    const value = Number(system.get(id)?.value);
    return Number.isFinite(value) ? value : fallback;
}
