import { AttributeSet } from '../domain/combat/AttributeSet';
import type { AttributeKey } from '../domain/combat/AttributeSet';

export class AttributeSystem {
    private readonly attributes = new Map<string, AttributeSet>();

    public register(
        entityId: string,
        values: Readonly<Partial<Record<AttributeKey, number>>>,
    ): AttributeSet {
        if (this.attributes.has(entityId)) {
            throw new Error(`Attributes already registered: ${entityId}`);
        }
        const set = new AttributeSet(values);
        this.attributes.set(entityId, set);
        return set;
    }

    public get(entityId: string): AttributeSet | null {
        return this.attributes.get(entityId) ?? null;
    }

    public remove(entityId: string): boolean {
        return this.attributes.delete(entityId);
    }
}
