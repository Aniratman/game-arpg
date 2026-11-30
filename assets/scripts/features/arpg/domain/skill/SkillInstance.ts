import type { SkillDefinition } from './SkillDefinition';

export class SkillInstance {
    private readyAt = 0;

    public constructor(public readonly definition: SkillDefinition) {}

    public get cooldownRemaining(): number {
        return this.readyAt;
    }

    public canCast(now: number): boolean {
        return now + Number.EPSILON >= this.readyAt;
    }

    public beginCast(now: number): void {
        if (!this.canCast(now)) {
            throw new Error(`Skill is not ready: ${this.definition.id}`);
        }
        this.readyAt = now + this.definition.cooldown;
    }

    public advance(deltaSeconds: number): void {
        this.readyAt = Math.max(0, this.readyAt - deltaSeconds);
    }
}
