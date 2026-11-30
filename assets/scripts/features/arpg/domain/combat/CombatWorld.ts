import { EventBus } from '../../../../framework/kernel';

import type { AttributeSet } from './AttributeSet';
import { calculateDamage } from './DamageCalculator';
import { SpatialHash } from './SpatialHash';

export interface CombatActor {
    readonly id: string;
    readonly team: 'player' | 'enemy';
    readonly attributes: AttributeSet;
    health: number;
    x: number;
    y: number;
    radius: number;
}

export interface DamageRequest {
    readonly sourceId: string;
    readonly targetId: string;
    readonly base: number;
    readonly ratio: number;
    readonly flat: number;
    readonly isCritical: boolean;
}

interface CombatEvents extends Record<string, object> {
    'entity:damaged': {
        readonly sourceId: string;
        readonly targetId: string;
        readonly amount: number;
        readonly remainingHealth: number;
    };
    'entity:died': {
        readonly entityId: string;
        readonly sourceId: string;
    };
}

export class CombatWorld {
    private readonly actors = new Map<string, CombatActor>();
    private readonly spatial = new SpatialHash(64);
    private readonly events = new EventBus<CombatEvents>();

    public addActor(actor: CombatActor): void {
        if (this.actors.has(actor.id)) {
            throw new Error(`Duplicate combat actor: ${actor.id}`);
        }
        this.actors.set(actor.id, actor);
        this.updateSpatial(actor);
    }

    public removeActor(id: string): boolean {
        this.spatial.remove(id);
        return this.actors.delete(id);
    }

    public moveActor(id: string, x: number, y: number): void {
        const actor = this.requireActor(id);
        actor.x = x;
        actor.y = y;
        this.updateSpatial(actor);
    }

    public applyDamage(request: DamageRequest): number {
        const source = this.requireActor(request.sourceId);
        const target = this.requireActor(request.targetId);
        if (source.team === target.team || target.health <= 0) {
            return 0;
        }

        const defense = target.attributes.get('defense');
        const result = calculateDamage({
            base: request.base + source.attributes.get('attack'),
            ratio: request.ratio,
            flat: request.flat,
            criticalMultiplier: source.attributes.get('criticalMultiplier'),
            defenseMultiplier: Math.max(0.1, 100 / (100 + defense)),
            isCritical: request.isCritical,
        });
        target.health = Math.max(0, target.health - result.amount);
        this.events.emit('entity:damaged', {
            sourceId: source.id,
            targetId: target.id,
            amount: result.amount,
            remainingHealth: target.health,
        });
        if (target.health === 0) {
            this.events.emit('entity:died', {
                entityId: target.id,
                sourceId: source.id,
            });
        }
        return result.amount;
    }

    public queryNearby(x: number, y: number, radius: number): readonly CombatActor[] {
        return this.spatial
            .query(x, y, radius)
            .map((entry) => this.actors.get(entry.id))
            .filter((actor): actor is CombatActor => actor !== undefined);
    }

    public getActor(id: string): CombatActor | null {
        return this.actors.get(id) ?? null;
    }

    public onDamaged(listener: (event: CombatEvents['entity:damaged']) => void): void {
        this.events.on('entity:damaged', listener);
    }

    private requireActor(id: string): CombatActor {
        const actor = this.actors.get(id);
        if (actor === undefined) {
            throw new Error(`Unknown combat actor: ${id}`);
        }
        return actor;
    }

    private updateSpatial(actor: CombatActor): void {
        this.spatial.insert({
            id: actor.id,
            x: actor.x,
            y: actor.y,
            radius: actor.radius,
        });
    }
}
