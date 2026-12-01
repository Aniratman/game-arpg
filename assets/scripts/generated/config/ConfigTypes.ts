export interface BuffConfig {
    readonly id: string;
    readonly name: string;
    readonly duration: number;
    readonly damagePerSecond: number;
    readonly slowRatio: number;
    readonly maxStacks: number;
}

export interface SkillConfig {
    readonly id: string;
    readonly name: string;
    readonly damageRatio: number;
    readonly cooldown: number;
    readonly range: number;
    readonly shape: string;
    readonly projectileCount: number;
    readonly weaponId: string;
    readonly tags: readonly string[];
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

export interface FloorConfig {
    readonly id: string;
    readonly name: string;
    readonly roomCount: number;
    readonly enemyPool: readonly string[];
    readonly bossId: string;
    readonly level: number;
    readonly accentColor: string;
}

export interface RoomConfig {
    readonly id: string;
    readonly type: string;
    readonly width: number;
    readonly height: number;
    readonly enemyCountMin: number;
    readonly enemyCountMax: number;
    readonly minDepth: number;
    readonly maxDepth: number;
}

export interface EquipmentConfig {
    readonly id: string;
    readonly name: string;
    readonly slot: string;
    readonly attack: number;
    readonly defense: number;
    readonly maxHealth: number;
    readonly affixId: string;
    readonly assetCode: string;
}

export interface GuideConfig {
    readonly id: string;
    readonly order: number;
    readonly stepId: string;
    readonly title: string;
    readonly action: string;
    readonly targetKey: string;
    readonly blockGameplay: boolean;
}

export interface QuestConfig {
    readonly id: string;
    readonly title: string;
    readonly dependsOn: string;
    readonly rewardId: string;
    readonly autoComplete: boolean;
}

export interface QuestObjectiveConfig {
    readonly id: string;
    readonly questId: string;
    readonly event: string;
    readonly target: string;
    readonly count: number;
    readonly hidden: boolean;
    readonly order: number;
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

export interface RelicConfig {
    readonly id: string;
    readonly name: string;
    readonly description: string;
    readonly effectType: string;
    readonly value: number;
    readonly rarity: string;
    readonly assetCode: string;
}

export interface RewardConfig {
    readonly id: string;
    readonly assetId: string;
    readonly amount: number;
}

export interface RedDotConfig {
    readonly id: string;
    readonly parentId: string;
    readonly conditionKey: string;
    readonly mode: string;
    readonly aggregation: string;
    readonly visibleByDefault: boolean;
    readonly priority: number;
}

export interface AssetContainerConfig {
    readonly id: string;
    readonly capacity: number;
    readonly policyId: string;
    readonly displayName: string;
}

export interface AssetDefinitionConfig {
    readonly id: string;
    readonly assetCode: string;
    readonly domain: number;
    readonly kind: number;
    readonly displayName: string;
    readonly containerId: string;
    readonly stackLimit: number;
}

export interface AssetPolicyConfig {
    readonly id: string;
    readonly allowStacking: boolean;
    readonly allowNegative: boolean;
    readonly allowInstance: boolean;
}

export interface SystemConfig {
    readonly id: string;
    readonly kind: string;
    readonly value: string;
    readonly description: string;
}

export interface LocaleConfig {
    readonly id: string;
    readonly displayName: string;
    readonly fallback: string;
}

export interface LocalizationAssetConfig {
    readonly id: string;
    readonly locale: string;
    readonly key: string;
    readonly assetCode: string;
}

export interface LocalizationEntryConfig {
    readonly id: string;
    readonly locale: string;
    readonly key: string;
    readonly text: string;
}

export interface ConditionConfig {
    readonly id: string;
    readonly type: string;
    readonly provider: string;
    readonly operator: string;
    readonly value: string;
    readonly event: string;
    readonly count: number;
    readonly condition: string;
    readonly conditions: readonly string[];
}

export interface SettingDefinitionConfig {
    readonly id: string;
    readonly type: string;
    readonly defaultValue: string;
    readonly minValue: number;
    readonly maxValue: number;
    readonly options: readonly string[];
}