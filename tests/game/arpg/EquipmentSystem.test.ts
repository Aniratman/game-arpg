import { describe, expect, it } from 'vitest';

import { AttributeSet } from '../../../assets/scripts/features/arpg/domain/combat/AttributeSet';
import { EquipmentSystem } from '../../../assets/scripts/features/arpg/domain/equipment/EquipmentSystem';

describe('装备系统', () => {
    it('卸下装备时只移除该装备提供的属性', () => {
        const attributes = new AttributeSet({
            attack: 10,
            defense: 5,
        });
        attributes.addModifier({
            sourceId: 'relic:base',
            attribute: 'attack',
            mode: 'flat',
            value: 2,
        });
        const equipment = new EquipmentSystem(attributes);
        equipment.equip('instance-sword', {
            id: 'equipment.iron-sword',
            name: 'Iron Sword',
            slot: 'hands',
            attack: 4,
            defense: 0,
            maxHealth: 0,
        });

        expect(attributes.get('attack')).toBe(16);
        equipment.unequip('hands');
        expect(attributes.get('attack')).toBe(12);
        expect(equipment.equippedInstance('hands')).toBeNull();
    });
});
