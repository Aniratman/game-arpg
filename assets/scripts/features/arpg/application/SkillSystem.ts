import type { ArpgEventMap } from '../domain/ArpgEventMap';
import type { SkillDefinition } from '../domain/skill/SkillDefinition';
import { SkillInstance } from '../domain/skill/SkillInstance';

import { DomainError, EventBus, fail, succeed } from '@framework/kernel';
import type { Disposable, OperationResult } from '@framework/kernel';

export class SkillSystem {
    private readonly skills = new Map<string, SkillInstance>();
    private elapsed = 0;

    public constructor(private readonly events: EventBus<ArpgEventMap>) {}

    public register(definition: SkillDefinition): void {
        if (this.skills.has(definition.id)) {
            throw new Error(`Duplicate skill: ${definition.id}`);
        }
        this.skills.set(definition.id, new SkillInstance(definition));
    }

    public cast(skillId: string, casterId = 'player', targetId = 'target'): OperationResult<void> {
        const skill = this.skills.get(skillId);
        if (skill === undefined) {
            return fail(new DomainError(`Unknown skill: ${skillId}`, 'missing-skill'));
        }
        if (!skill.canCast(this.elapsed)) {
            return fail(new DomainError(`Skill is cooling down: ${skillId}`, 'skill-cooldown'));
        }

        skill.beginCast(this.elapsed);
        this.events.emit('skill:cast', {
            skillId,
            casterId,
            targetId,
            at: this.elapsed,
        });
        return succeed(undefined);
    }

    public advance(deltaSeconds: number): void {
        if (deltaSeconds < 0) {
            throw new Error('SkillSystem time cannot move backwards');
        }
        this.elapsed += deltaSeconds;
        for (const skill of this.skills.values()) {
            skill.advance(deltaSeconds);
        }
    }

    public getCooldown(skillId: string): number {
        return this.skills.get(skillId)?.cooldownRemaining ?? 0;
    }

    public onCast(listener: (event: ArpgEventMap['skill:cast']) => void): Disposable {
        return this.events.on('skill:cast', listener);
    }
}
