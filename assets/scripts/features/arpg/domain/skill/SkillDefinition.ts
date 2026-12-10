export type SkillShape = 'self' | 'arc' | 'line' | 'circle';

export interface SkillDefinition {
    readonly id: string;
    readonly name: string;
    readonly damageRatio: number;
    readonly cooldown: number;
    readonly range: number;
    readonly shape: SkillShape;
    readonly projectileCount: number;
    readonly weaponId: string;
    readonly tags: readonly string[];
}

export interface WeaponRuntimeDefinition {
    readonly id: string;
    readonly attack: number;
    readonly attackInterval: number;
    readonly range: number;
    readonly projectileSpeed: number;
    readonly defaultSkillId: string;
}
