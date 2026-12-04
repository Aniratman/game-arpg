import type { ConditionType, EquipmentSlot, RedDotAggregation, RedDotMode, RelicRarity, RoomType, SettingType, SkillShape } from './ConfigEnums';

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
    readonly shape: SkillShape;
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
    readonly type: RoomType;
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

export interface EquipmentConfig {
    /** 装备 ID */
    readonly id: string;
    /** 显示名 */
    readonly name: string;
    /** 槽位 */
    readonly slot: EquipmentSlot;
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
    readonly rarity: RelicRarity;
    /** 资产编码 */
    readonly assetCode: string;
}

export interface RewardConfig {
    /** 稳定奖励 ID */
    readonly id: string;
    /** 资产定义 ID */
    readonly assetId: string;
    /** 发放数量 */
    readonly amount: number;
}

export interface RedDotConfig {
    /** 红点 ID */
    readonly id: string;
    /** 父红点 */
    readonly parentId: string;
    /** 条件 Key */
    readonly conditionKey: string;
    /** 显示模式 */
    readonly mode: RedDotMode;
    /** 聚合方式 */
    readonly aggregation: RedDotAggregation;
    /** 默认显示 */
    readonly visibleByDefault: boolean;
    /** 优先级，数值越大越靠前 */
    readonly priority: number;
}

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

export interface SystemConfig {
    /** 系统项 ID */
    readonly id: string;
    /** 值类型 */
    readonly kind: string;
    /** 配置值 */
    readonly value: string;
    /** 用途说明 */
    readonly description: string;
}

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

export interface ConditionConfig {
    /** 稳定条件 ID */
    readonly id: string;
    /** 条件类型：比较、集合、全部、任一、取反或事件 */
    readonly type: ConditionType;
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

export interface SettingDefinitionConfig {
    /** 稳定设置 Key */
    readonly id: string;
    /** 值类型：number、bool 或 string */
    readonly type: SettingType;
    /** 默认序列化值 */
    readonly defaultValue: string;
    /** 最小数值 */
    readonly minValue: number;
    /** 最大数值 */
    readonly maxValue: number;
    /** 允许的字符串值 */
    readonly options: readonly string[];
}