import { EnemyStateMachine } from './EnemyStateMachine';

export interface EnemyBrainOptions {
    readonly chaseRange: number;
    readonly attackRange: number;
    readonly attackInterval: number;
}

export type EnemyIntent = 'wait' | 'chase' | 'attack' | 'dead';

export class EnemyBrain {
    private readonly machine = new EnemyStateMachine();
    private distance = Number.POSITIVE_INFINITY;
    private cooldown = 0;

    public constructor(private readonly options: EnemyBrainOptions) {}

    public get state() {
        return this.machine.state;
    }

    public setDistance(distance: number): void {
        this.distance = Math.max(0, distance);
        this.machine.setDistance(this.distance, this.options.chaseRange, this.options.attackRange);
    }

    public tick(deltaSeconds: number): EnemyIntent {
        this.cooldown = Math.max(0, this.cooldown - deltaSeconds);
        if (this.machine.state === 'Dead') {
            return 'dead';
        }
        if (this.machine.state === 'Idle') {
            return 'wait';
        }
        if (this.machine.state === 'Chase') {
            return 'chase';
        }
        if (this.cooldown > 0) {
            return 'wait';
        }

        this.cooldown = this.options.attackInterval;
        return 'attack';
    }

    public die(): void {
        this.machine.die();
    }
}
