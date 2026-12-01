import type { BuffConfig, SkillConfig, WeaponConfig, EnemyConfig, FloorConfig, RoomConfig, EquipmentConfig, GuideConfig, QuestConfig, QuestObjectiveConfig, LootTableConfig, RelicConfig, RewardConfig, RedDotConfig, AssetContainerConfig, AssetDefinitionConfig, AssetPolicyConfig, SystemConfig, LocaleConfig, LocalizationAssetConfig, LocalizationEntryConfig, ConditionConfig, SettingDefinitionConfig } from './ConfigTypes';

export interface ConfigTableRegistry {
    readonly 'arpg.combat.Buff': BuffConfig;
    readonly 'arpg.combat.Skill': SkillConfig;
    readonly 'arpg.combat.Weapon': WeaponConfig;
    readonly 'arpg.dungeon.Enemy': EnemyConfig;
    readonly 'arpg.dungeon.Floor': FloorConfig;
    readonly 'arpg.dungeon.Room': RoomConfig;
    readonly 'arpg.equipment.Equipment': EquipmentConfig;
    readonly 'arpg.guidance.Guide': GuideConfig;
    readonly 'arpg.guidance.Quest': QuestConfig;
    readonly 'arpg.guidance.QuestObjective': QuestObjectiveConfig;
    readonly 'arpg.loot.LootTable': LootTableConfig;
    readonly 'arpg.loot.Relic': RelicConfig;
    readonly 'arpg.reward.Reward': RewardConfig;
    readonly 'arpg.ui.RedDot': RedDotConfig;
    readonly 'shared.asset.AssetContainer': AssetContainerConfig;
    readonly 'shared.asset.AssetDefinition': AssetDefinitionConfig;
    readonly 'shared.asset.AssetPolicy': AssetPolicyConfig;
    readonly 'shared.config.System': SystemConfig;
    readonly 'shared.localization.Locale': LocaleConfig;
    readonly 'shared.localization.LocalizationAsset': LocalizationAssetConfig;
    readonly 'shared.localization.LocalizationEntry': LocalizationEntryConfig;
    readonly 'shared.rules.Condition': ConditionConfig;
    readonly 'shared.settings.SettingDefinition': SettingDefinitionConfig;
}

export type ConfigTableKey = keyof ConfigTableRegistry;
