export const TABLE_KEYS = [
    'arpg.combat.Buff',
    'arpg.combat.Skill',
    'arpg.combat.Weapon',
    'arpg.dungeon.Enemy',
    'arpg.dungeon.Floor',
    'arpg.dungeon.Room',
    'arpg.equipment.Equipment',
    'arpg.guidance.Guide',
    'arpg.guidance.Quest',
    'arpg.loot.LootTable',
    'arpg.loot.Relic',
    'arpg.ui.RedDot',
    'shared.asset.AssetContainer',
    'shared.asset.AssetDefinition',
    'shared.asset.AssetPolicy',
    'shared.config.System',
    'shared.localization.Locale',
    'shared.localization.LocalizationAsset',
    'shared.localization.LocalizationEntry',
] as const;

export type TableKey = (typeof TABLE_KEYS)[number];
