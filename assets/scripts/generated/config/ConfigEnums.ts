/**
 * 自动生成文件，请勿手工修改。
 * 来源：configs/tables/<namespace>/schema/<Workbook>.schema.json
 */

/** 技能作用形状 */
export const SkillShape = {
    /** 自身 */
    Self: 'self',
    /** 弧形范围 */
    Arc: 'arc',
    /** 直线范围 */
    Line: 'line',
    /** 圆形范围 */
    Circle: 'circle',
} as const;
export type SkillShape = (typeof SkillShape)[keyof typeof SkillShape];

/** 地牢房间类型 */
export const RoomType = {
    /** 起始房 */
    Start: 'start',
    /** 普通战斗房 */
    Combat: 'combat',
    /** 精英战斗房 */
    Elite: 'elite',
    /** 宝箱房 */
    Treasure: 'treasure',
    /** 首领房 */
    Boss: 'boss',
} as const;
export type RoomType = (typeof RoomType)[keyof typeof RoomType];

/** 装备槽位 */
export const EquipmentSlot = {
    /** 头部 */
    Head: 'head',
    /** 身体 */
    Body: 'body',
    /** 手部 */
    Hands: 'hands',
    /** 脚部 */
    Feet: 'feet',
    /** 饰品 */
    Accessory: 'accessory',
} as const;
export type EquipmentSlot = (typeof EquipmentSlot)[keyof typeof EquipmentSlot];

/** 遗物稀有度 */
export const RelicRarity = {
    /** 普通 */
    Common: 'common',
    /** 稀有 */
    Rare: 'rare',
    /** 史诗 */
    Epic: 'epic',
    /** 传说 */
    Legendary: 'legendary',
} as const;
export type RelicRarity = (typeof RelicRarity)[keyof typeof RelicRarity];

/** 红点显示模式 */
export const RedDotMode = {
    /** 圆点模式 */
    Dot: 'dot',
    /** 数量模式 */
    Count: 'count',
    /** 新内容标记 */
    New: 'new',
} as const;
export type RedDotMode = (typeof RedDotMode)[keyof typeof RedDotMode];

/** 红点聚合方式 */
export const RedDotAggregation = {
    /** 任一子项启用 */
    Any: 'any',
    /** 子项数量求和 */
    Sum: 'sum',
    /** 子项最大数量 */
    Max: 'max',
} as const;
export type RedDotAggregation = (typeof RedDotAggregation)[keyof typeof RedDotAggregation];

/** 规则条件类型 */
export const ConditionType = {
    /** 比较提供者值 */
    Compare: 'compare',
    /** 比较集合大小 */
    Collection: 'collection',
    /** 全部子条件成立 */
    All: 'all',
    /** 任一子条件成立 */
    Any: 'any',
    /** 子条件取反 */
    Not: 'not',
    /** 观察事件条件 */
    Event: 'event',
} as const;
export type ConditionType = (typeof ConditionType)[keyof typeof ConditionType];

/** 设置值类型 */
export const SettingType = {
    /** 数值设置 */
    Number: 'number',
    /** 布尔设置 */
    Bool: 'bool',
    /** 字符串设置 */
    String: 'string',
} as const;
export type SettingType = (typeof SettingType)[keyof typeof SettingType];
