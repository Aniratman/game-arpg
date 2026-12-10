import type * as $Enums from './ConfigEnums';

export declare namespace Arpg.Audio {
    export interface AudioRouteConfig {
        /** 音频事件键 */
        readonly cueId: string;
        /** Bundle 名 */
        readonly bundle: string;
        /** 音频相对路径 */
        readonly path: string;
        /** 同一音效并发上限 */
        readonly maxConcurrent: number;
        /** 音量组 */
        readonly volumeGroup: string;
    }
}

export declare namespace Arpg.Combat {
    export interface BuffConfig {
        /** 效果 ID */
        readonly id: string;
        /** 显示名 */
        readonly name: string;
        /** 持续时间秒 */
        readonly duration: number;
        /** 每秒伤害 */
        readonly damagePerSecond: number;
        /** 减速比例 */
        readonly slowRatio: number;
        /** 最大层数 */
        readonly maxStacks: number;
    }

    export interface SkillConfig {
        /** 技能 ID */
        readonly id: string;
        /** 显示名 */
        readonly name: string;
        /** 伤害倍率百分比 */
        readonly damageRatio: number;
        /** 冷却秒 */
        readonly cooldown: number;
        /** 有效距离 */
        readonly range: number;
        /** 作用形状 */
        readonly shape: $Enums.SkillShape;
        /** 投射物数量 */
        readonly projectileCount: number;
        /** 限制武器 */
        readonly weaponId: string;
        /** 标签 */
        readonly tags: readonly string[];
    }

    export interface WeaponConfig {
        /** 武器 ID */
        readonly id: string;
        /** 显示名 */
        readonly name: string;
        /** 攻击力 */
        readonly attack: number;
        /** 攻击间隔毫秒 */
        readonly attackIntervalMs: number;
        /** 有效距离 */
        readonly range: number;
        /** 投射物速度 */
        readonly projectileSpeed: number;
        /** 默认技能 */
        readonly defaultSkillId: string;
        /** 资产编码 */
        readonly assetCode: string;
    }
}

export declare namespace Arpg.Dungeon {
    export interface EnemyConfig {
        /** 敌人 ID */
        readonly id: string;
        /** 显示名 */
        readonly name: string;
        /** 最大生命 */
        readonly maxHealth: number;
        /** 攻击 */
        readonly attack: number;
        /** 防御 */
        readonly defense: number;
        /** 移动速度 */
        readonly speed: number;
        /** 攻击距离 */
        readonly attackRange: number;
        /** 攻击间隔秒 */
        readonly attackInterval: number;
        /** AI 类型 */
        readonly aiProfile: string;
        /** 掉落表 */
        readonly lootTableId: string;
    }

    export interface FloorConfig {
        /** 楼层 ID */
        readonly id: string;
        /** 显示名 */
        readonly name: string;
        /** 房间数 */
        readonly roomCount: number;
        /** 敌人池 */
        readonly enemyPool: readonly string[];
        /** Boss ID */
        readonly bossId: string;
        /** 难度等级 */
        readonly level: number;
        /** 主题色 */
        readonly accentColor: string;
    }

    export interface RoomConfig {
        /** 房间配置 ID */
        readonly id: string;
        /** 房间类型 */
        readonly type: $Enums.RoomType;
        /** 宽 */
        readonly width: number;
        /** 高 */
        readonly height: number;
        /** 最少敌人 */
        readonly enemyCountMin: number;
        /** 最多敌人 */
        readonly enemyCountMax: number;
        /** 最小深度 */
        readonly minDepth: number;
        /** 最大深度 */
        readonly maxDepth: number;
    }
}

export declare namespace Arpg.Equipment {
    export interface EquipmentConfig {
        /** 装备 ID */
        readonly id: string;
        /** 显示名 */
        readonly name: string;
        /** 槽位 */
        readonly slot: $Enums.EquipmentSlot;
        /** 攻击 */
        readonly attack: number;
        /** 防御 */
        readonly defense: number;
        /** 生命 */
        readonly maxHealth: number;
        /** 词缀 ID */
        readonly affixId: string;
        /** 资产编码 */
        readonly assetCode: string;
    }
}

export declare namespace Arpg.Guidance {
    export interface GuideConfig {
        /** 引导 ID */
        readonly id: string;
        /** 顺序 */
        readonly order: number;
        /** 步骤 ID */
        readonly stepId: string;
        /** 提示文本 */
        readonly title: string;
        /** 操作类型 */
        readonly action: string;
        /** 目标 */
        readonly targetKey: string;
        /** 阻塞玩法 */
        readonly blockGameplay: boolean;
    }

    export interface QuestConfig {
        /** 任务 ID */
        readonly id: string;
        /** 本地化标题 Key 或显示文本 */
        readonly title: string;
        /** 前置任务 ID */
        readonly dependsOn: string;
        /** 奖励定义 ID */
        readonly rewardId: string;
        /** 允许自动完成 */
        readonly autoComplete: boolean;
    }

    export interface QuestObjectiveConfig {
        /** 目标 ID */
        readonly id: string;
        /** 所属任务 ID */
        readonly questId: string;
        /** 游戏事件名 */
        readonly event: string;
        /** 匹配载荷目标 */
        readonly target: string;
        /** 所需数量 */
        readonly count: number;
        /** 任务列表中隐藏 */
        readonly hidden: boolean;
        /** 目标顺序 */
        readonly order: number;
    }
}

export declare namespace Arpg.Loot {
    export interface LootTableConfig {
        /** 掉落表 ID */
        readonly id: string;
        /** 最少金币 */
        readonly goldMin: number;
        /** 最多金币 */
        readonly goldMax: number;
        /** 装备概率 */
        readonly equipmentChance: number;
        /** 遗物概率 */
        readonly relicChance: number;
        /** 装备池 */
        readonly equipmentPool: readonly string[];
        /** 遗物池 */
        readonly relicPool: readonly string[];
    }

    export interface RelicConfig {
        /** 遗物 ID */
        readonly id: string;
        /** 显示名 */
        readonly name: string;
        /** 描述 */
        readonly description: string;
        /** 效果类型 */
        readonly effectType: string;
        /** 效果数值 */
        readonly value: number;
        /** 稀有度 */
        readonly rarity: $Enums.RelicRarity;
        /** 资产编码 */
        readonly assetCode: string;
    }
}

export declare namespace Arpg.Reward {
    export interface RewardConfig {
        /** 稳定奖励 ID */
        readonly id: string;
        /** 资产定义 ID */
        readonly assetId: string;
        /** 发放数量 */
        readonly amount: number;
    }
}

export declare namespace Arpg.Ui {
    export interface RedDotConfig {
        /** 红点 ID */
        readonly id: string;
        /** 父红点 */
        readonly parentId: string;
        /** 条件 Key */
        readonly conditionKey: string;
        /** 显示模式 */
        readonly mode: $Enums.RedDotMode;
        /** 聚合方式 */
        readonly aggregation: $Enums.RedDotAggregation;
        /** 默认显示 */
        readonly visibleByDefault: boolean;
        /** 优先级，数值越大越靠前 */
        readonly priority: number;
    }

    export interface UiRouteConfig {
        /** 路由键 */
        readonly key: string;
        /** Bundle 名 */
        readonly bundle: string;
        /** Prefab 相对路径 */
        readonly prefab: string;
        /** 允许多开 */
        readonly allowDuplicate: boolean;
    }
}

export declare namespace Idle.Audio {
    export interface AudioRouteConfig {
        /** Cue ID */
        readonly cueId: string;
        /** Asset Bundle */
        readonly bundle: string;
        /** Asset path */
        readonly path: string;
        /** Maximum concurrent playbacks */
        readonly maxConcurrent: number;
        /** Volume group */
        readonly volumeGroup: string;
    }
}

export declare namespace Idle.Gameplay {
    export interface IdleRulesConfig {
        /** 规则键 */
        readonly id: string;
        /** 每轮间隔秒数 */
        readonly cycleSeconds: number;
        /** 每级每轮产量 */
        readonly unitsPerCycle: number;
        /** 基础升级消耗 */
        readonly baseUpgradeCost: number;
        /** 最高等级 */
        readonly maxLevel: number;
        /** 离线计产秒数上限 */
        readonly maxOfflineSeconds: number;
    }
}

export declare namespace Match3.Audio {
    export interface AudioRouteConfig {
        /** Cue ID */
        readonly cueId: string;
        /** Asset Bundle */
        readonly bundle: string;
        /** Asset path */
        readonly path: string;
        /** Maximum concurrent playbacks */
        readonly maxConcurrent: number;
        /** Volume group */
        readonly volumeGroup: string;
    }
}

export declare namespace Match3.Gameplay {
    export interface Match3RulesConfig {
        /** 规则键 */
        readonly id: string;
        /** 棋盘列数 */
        readonly columns: number;
        /** 棋盘行数 */
        readonly rows: number;
        /** 颜色数 */
        readonly colors: number;
        /** 步数 */
        readonly moves: number;
        /** 每格分数 */
        readonly pointsPerTile: number;
    }
}

export declare namespace Shared.Asset {
    export interface AssetContainerConfig {
        /** 容器 ID */
        readonly id: string;
        /** 容量 */
        readonly capacity: number;
        /** 策略 ID */
        readonly policyId: string;
        /** 显示名 */
        readonly displayName: string;
    }

    export interface AssetDefinitionConfig {
        /** 资产稳定 ID */
        readonly id: string;
        /** 十六进制 AssetCode */
        readonly assetCode: string;
        /** 资产域 */
        readonly domain: number;
        /** 资产类型 */
        readonly kind: number;
        /** 显示名 */
        readonly displayName: string;
        /** 容器 ID */
        readonly containerId: string;
        /** 堆叠上限 */
        readonly stackLimit: number;
    }

    export interface AssetPolicyConfig {
        /** 策略 ID */
        readonly id: string;
        /** 允许堆叠 */
        readonly allowStacking: boolean;
        /** 允许负数 */
        readonly allowNegative: boolean;
        /** 允许实例 */
        readonly allowInstance: boolean;
    }
}

export declare namespace Shared.Config {
    export interface SystemConfig {
        /** Playable arena half height */
        readonly "system.arena-half-height": number;
        /** Playable arena half width */
        readonly "system.arena-half-width": number;
        /** Config attack-range multiplier used by combat */
        readonly "system.attack-range-world-scale": number;
        /** Battle introduction duration in seconds */
        readonly "system.battle-intro-seconds": number;
        /** Enable combat debug overlays */
        readonly "system.debug-draw": boolean;
        /** Extra dungeon branch generation chance */
        readonly "system.dungeon-branch-chance": number;
        /** Elite room generation chance */
        readonly "system.dungeon-elite-chance": number;
        /** Minimum dungeon room count */
        readonly "system.dungeon-min-rooms": number;
        /** Treasure room position ratio in the generated path */
        readonly "system.dungeon-treasure-position-ratio": number;
        /** Boss collision radius */
        readonly "system.enemy-boss-radius": number;
        /** Enemy aggro range in world units */
        readonly "system.enemy-chase-range": number;
        /** Normal enemy collision radius */
        readonly "system.enemy-radius": number;
        /** Initial enemy spawn radius */
        readonly "system.enemy-spawn-radius": number;
        /** First floor used by a new run */
        readonly "system.initial-floor": string;
        /** WeChat main package soft limit in bytes */
        readonly "system.main-package-budget": number;
        /** Basic attack interval in seconds */
        readonly "system.player-attack-interval": number;
        /** Player base attack */
        readonly "system.player-base-attack": number;
        /** Basic attack damage ratio */
        readonly "system.player-basic-ratio": number;
        /** Player critical chance */
        readonly "system.player-critical-chance": number;
        /** Player critical damage multiplier */
        readonly "system.player-critical-multiplier": number;
        /** Player base maximum health */
        readonly "system.player-max-health": number;
        /** Player movement speed in world units per second */
        readonly "system.player-move-speed": number;
        /** Player collision radius */
        readonly "system.player-radius": number;
        /** Framework runtime version */
        readonly "system.runtime": string;
        /** Default weapon */
        readonly "system.starting-weapon": string;
    }
}

export declare namespace Shared.Localization {
    export interface LocaleConfig {
        /** 语言 ID */
        readonly id: string;
        /** 显示名 */
        readonly displayName: string;
        /** 回退语言 */
        readonly fallback: string;
    }

    export interface LocalizationAssetConfig {
        /** 本地化资源 ID */
        readonly id: string;
        /** 语言 */
        readonly locale: string;
        /** Key */
        readonly key: string;
        /** 资产编码 */
        readonly assetCode: string;
    }

    export interface LocalizationEntryConfig {
        /** 条目 ID */
        readonly id: string;
        /** 语言 */
        readonly locale: string;
        /** 本地化 Key */
        readonly key: string;
        /** 文本 */
        readonly text: string;
    }
}

export declare namespace Shared.Rules {
    export interface ConditionConfig {
        /** 稳定条件 ID */
        readonly id: string;
        /** 条件类型：比较、集合、全部、任一、取反或事件 */
        readonly type: $Enums.ConditionType;
        /** 已注册提供者 Key */
        readonly provider: string;
        /** 比较运算符 */
        readonly operator: string;
        /** 期望值 */
        readonly value: string;
        /** 观察事件名 */
        readonly event: string;
        /** 所需事件次数 */
        readonly count: number;
        /** 单个子条件 */
        readonly condition: string;
        /** 子条件列表 */
        readonly conditions: readonly string[];
    }
}

export declare namespace Shared.Settings {
    export interface SettingDefinitionConfig {
        readonly "setting.audio.effects": { readonly "defaultValue": number; readonly "minValue": number; readonly "maxValue": number; readonly "options": readonly number[]; };
        readonly "setting.audio.master": { readonly "defaultValue": number; readonly "minValue": number; readonly "maxValue": number; readonly "options": readonly number[]; };
        readonly "setting.audio.music": { readonly "defaultValue": number; readonly "minValue": number; readonly "maxValue": number; readonly "options": readonly number[]; };
        readonly "setting.gameplay.vibration": { readonly "defaultValue": boolean; readonly "minValue": number; readonly "maxValue": number; readonly "options": readonly boolean[]; };
        readonly "setting.localization.locale": { readonly "defaultValue": string; readonly "minValue": number; readonly "maxValue": number; readonly "options": readonly string[]; };
        readonly "setting.video.quality": { readonly "defaultValue": string; readonly "minValue": number; readonly "maxValue": number; readonly "options": readonly string[]; };
    }
}