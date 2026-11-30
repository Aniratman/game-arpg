export type EnemyState = 'Idle' | 'Chase' | 'Attack' | 'Dead';

export class EnemyStateMachine {
    private stateValue: EnemyState = 'Idle';

    public get state(): EnemyState {
        return this.stateValue;
    }

    public setDistance(distance: number, chaseRange: number, attackRange: number): void {
        if (this.stateValue === 'Dead') {
            return;
        }
        if (distance <= attackRange) {
            this.stateValue = 'Attack';
        } else if (distance <= chaseRange) {
            this.stateValue = 'Chase';
        } else {
            this.stateValue = 'Idle';
        }
    }

    public die(): void {
        this.stateValue = 'Dead';
    }
}
