import type { AttributeKey, AttributeSet } from '../combat/AttributeSet';

export type EquipmentSlot = 'head' | 'body' | 'hands' | 'feet' | 'accessory';

export interface EquipmentDefinition {
    readonly id: string;
    readonly name: string;
    readonly slot: EquipmentSlot;
    readonly attack: number;
    readonly defense: number;
    readonly maxHealth: number;
}

export class EquipmentSystem {
    private readonly equipped = new Map<EquipmentSlot, string>();

    public constructor(private readonly attributes: AttributeSet) {}

    public equip(
        instanceId: string,
        definition: EquipmentDefinition,
        attribute?: AttributeKey,
    ): void {
        this.unequip(definition.slot);
        this.equipped.set(definition.slot, instanceId);
        const selectedAttribute = attribute ?? (definition.attack > 0 ? 'attack' : 'defense');
        const value =
            selectedAttribute === 'attack'
                ? definition.attack
                : selectedAttribute === 'defense'
                  ? definition.defense
                  : definition.maxHealth;
        this.attributes.addModifier({
            sourceId: `equipment:${instanceId}`,
            attribute: selectedAttribute,
            mode: 'flat',
            value,
        });
    }

    public unequip(slot: EquipmentSlot): void {
        const instanceId = this.equipped.get(slot);
        if (instanceId === undefined) {
            return;
        }
        this.attributes.removeModifier(`equipment:${instanceId}`);
        this.equipped.delete(slot);
    }

    public equippedInstance(slot: EquipmentSlot): string | null {
        return this.equipped.get(slot) ?? null;
    }
}
