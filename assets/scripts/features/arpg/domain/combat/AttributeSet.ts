export type AttributeKey =
    | 'attack'
    | 'defense'
    | 'maxHealth'
    | 'moveSpeed'
    | 'criticalChance'
    | 'criticalMultiplier'
    | 'cooldownReduction';

export type ModifierMode = 'flat' | 'percent';

export interface StatModifier {
    readonly sourceId: string;
    readonly attribute: AttributeKey;
    readonly mode: ModifierMode;
    readonly value: number;
}

export class AttributeSet {
    private readonly base = new Map<AttributeKey, number>();
    private readonly modifiers = new Map<string, StatModifier>();

    public constructor(values: Readonly<Partial<Record<AttributeKey, number>>> = {}) {
        for (const [attribute, value] of Object.entries(values)) {
            if (value !== undefined) {
                this.base.set(attribute as AttributeKey, value);
            }
        }
    }

    public setBase(attribute: AttributeKey, value: number): void {
        this.base.set(attribute, value);
    }

    public addModifier(modifier: StatModifier): void {
        if (this.modifiers.has(modifier.sourceId)) {
            throw new Error(`Duplicate modifier source: ${modifier.sourceId}`);
        }
        this.modifiers.set(modifier.sourceId, modifier);
    }

    public removeModifier(sourceId: string): boolean {
        return this.modifiers.delete(sourceId);
    }

    public get(attribute: AttributeKey): number {
        let flat = 0;
        let percent = 0;
        for (const modifier of this.modifiers.values()) {
            if (modifier.attribute !== attribute) {
                continue;
            }
            if (modifier.mode === 'flat') {
                flat += modifier.value;
            } else {
                percent += modifier.value;
            }
        }
        return Math.max(0, (this.base.get(attribute) ?? 0) + flat) * (1 + percent);
    }
}
