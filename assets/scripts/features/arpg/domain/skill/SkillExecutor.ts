import type { SkillDefinition } from './SkillDefinition';

export interface SkillCastRequest {
    readonly casterId: string;
    readonly targetId: string;
    readonly now: number;
}

export interface SkillCastPlan {
    readonly skillId: string;
    readonly casterId: string;
    readonly targetId: string;
    readonly damageRatio: number;
    readonly projectileCount: number;
}

export function createSkillCastPlan(
    definition: SkillDefinition,
    request: SkillCastRequest,
): SkillCastPlan {
    return {
        skillId: definition.id,
        casterId: request.casterId,
        targetId: request.targetId,
        damageRatio: definition.damageRatio,
        projectileCount: definition.projectileCount,
    };
}
