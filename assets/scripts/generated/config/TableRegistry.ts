import type * as Config from './ConfigTypes';

export interface ConfigTableRegistry {
    readonly 'arpg.audio.AudioRoute': Config.Arpg.Audio.AudioRouteConfig;
    readonly 'arpg.combat.Buff': Config.Arpg.Combat.BuffConfig;
    readonly 'arpg.combat.Skill': Config.Arpg.Combat.SkillConfig;
    readonly 'arpg.combat.Weapon': Config.Arpg.Combat.WeaponConfig;
    readonly 'arpg.dungeon.Enemy': Config.Arpg.Dungeon.EnemyConfig;
    readonly 'arpg.dungeon.Floor': Config.Arpg.Dungeon.FloorConfig;
    readonly 'arpg.dungeon.Room': Config.Arpg.Dungeon.RoomConfig;
    readonly 'arpg.equipment.Equipment': Config.Arpg.Equipment.EquipmentConfig;
    readonly 'arpg.guidance.Guide': Config.Arpg.Guidance.GuideConfig;
    readonly 'arpg.guidance.Quest': Config.Arpg.Guidance.QuestConfig;
    readonly 'arpg.guidance.QuestObjective': Config.Arpg.Guidance.QuestObjectiveConfig;
    readonly 'arpg.loot.LootTable': Config.Arpg.Loot.LootTableConfig;
    readonly 'arpg.loot.Relic': Config.Arpg.Loot.RelicConfig;
    readonly 'arpg.reward.Reward': Config.Arpg.Reward.RewardConfig;
    readonly 'arpg.ui.RedDot': Config.Arpg.Ui.RedDotConfig;
    readonly 'arpg.ui.UiRoute': Config.Arpg.Ui.UiRouteConfig;
    readonly 'idle.audio.AudioRoute': Config.Idle.Audio.AudioRouteConfig;
    readonly 'idle.gameplay.IdleRules': Config.Idle.Gameplay.IdleRulesConfig;
    readonly 'match3.audio.AudioRoute': Config.Match3.Audio.AudioRouteConfig;
    readonly 'match3.gameplay.Match3Rules': Config.Match3.Gameplay.Match3RulesConfig;
    readonly 'shared.asset.AssetContainer': Config.Shared.Asset.AssetContainerConfig;
    readonly 'shared.asset.AssetDefinition': Config.Shared.Asset.AssetDefinitionConfig;
    readonly 'shared.asset.AssetPolicy': Config.Shared.Asset.AssetPolicyConfig;
    readonly 'shared.config.System': Config.Shared.Config.SystemConfig;
    readonly 'shared.localization.Locale': Config.Shared.Localization.LocaleConfig;
    readonly 'shared.localization.LocalizationAsset': Config.Shared.Localization.LocalizationAssetConfig;
    readonly 'shared.localization.LocalizationEntry': Config.Shared.Localization.LocalizationEntryConfig;
    readonly 'shared.rules.Condition': Config.Shared.Rules.ConditionConfig;
    readonly 'shared.settings.SettingDefinition': Config.Shared.Settings.SettingDefinitionConfig;
}

export type ConfigTableKey = keyof ConfigTableRegistry;
