import { Color, Node } from 'cc';

import { CocosNodePool } from '../../../cocos/CocosNodePool';
import type { CombatActor } from '../domain/combat/CombatWorld';

import { ActorView } from './ActorView';
import { DamageTextView } from './DamageTextView';
import { ProjectileView } from './ProjectileView';
import { ViewPoolPolicy } from './ViewPoolPolicy';

export interface ProjectileSnapshot {
    readonly id: string;
    readonly x: number;
    readonly y: number;
    readonly radius: number;
    readonly color: Color;
}

export class CombatViewCoordinator {
    private readonly actorViews = new Map<string, ActorView>();
    private readonly actorsPool: CocosNodePool;
    private readonly projectilesPool: CocosNodePool;
    private readonly damagePool: CocosNodePool;
    private readonly projectiles: ViewPoolPolicy<ProjectileView>;
    private readonly damage: ViewPoolPolicy<DamageTextView>;
    private damageSlot = 0;

    public constructor(private readonly layer: Node) {
        this.actorsPool = new CocosNodePool(layer, 64);
        this.projectilesPool = new CocosNodePool(layer, 256);
        this.damagePool = new CocosNodePool(layer, 64);
        this.projectiles = new ViewPoolPolicy({
            acquire: () =>
                this.wrapLease(
                    this.projectilesPool.acquire(() => new Node('Projectile')),
                    (node) => new ProjectileView(node),
                    this.projectilesPool,
                ),
        });
        this.damage = new ViewPoolPolicy({
            acquire: () =>
                this.wrapLease(
                    this.damagePool.acquire(() => new Node('DamageText')),
                    (node) => new DamageTextView(node),
                    this.damagePool,
                ),
        });
    }

    public syncActor(actor: CombatActor, color: Color): void {
        let view = this.actorViews.get(actor.id);
        if (view === undefined) {
            const node = this.actorsPool.acquire(() => new Node(`Actor-${actor.id}`));
            view = new ActorView(node);
            this.actorViews.set(actor.id, view);
        }
        view.sync(actor, color);
    }

    public syncProjectiles(snapshots: readonly ProjectileSnapshot[]): void {
        const active = new Set(snapshots.map((snapshot) => snapshot.id));
        for (const snapshot of snapshots) {
            this.projectiles
                .acquire(snapshot.id)
                .sync(snapshot.x, snapshot.y, snapshot.radius, snapshot.color);
        }
        for (const id of this.projectiles.activeKeys) {
            if (!active.has(id)) {
                this.projectiles.release(id);
            }
        }
    }

    public showDamage(x: number, y: number, amount: number, critical: boolean): void {
        const key = `damage-${this.damageSlot % 16}`;
        this.damageSlot += 1;
        this.damage.acquire(key).show(x, y, amount, critical);
    }

    public releaseActor(id: string): void {
        const view = this.actorViews.get(id);
        if (view === undefined) {
            return;
        }
        this.actorViews.delete(id);
        this.actorsPool.release(view.node);
    }

    public get poolAcquireCount(): number {
        return this.projectiles.poolAcquireCount + this.damage.poolAcquireCount;
    }

    public clear(): void {
        for (const actorId of Array.from(this.actorViews.keys())) {
            this.releaseActor(actorId);
        }
        this.projectiles.releaseAll();
        this.damage.releaseAll();
    }

    private wrapLease<T>(
        node: Node,
        create: (node: Node) => T,
        pool: CocosNodePool,
    ): {
        readonly value: T;
        release: () => void;
    } {
        return {
            value: create(node),
            release: () => {
                node.active = false;
                pool.release(node);
            },
        };
    }
}
