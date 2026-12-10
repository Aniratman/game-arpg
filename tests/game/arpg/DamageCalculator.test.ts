import { describe, expect, it } from 'vitest';

import { AttributeSet } from '../../../assets/scripts/features/arpg/domain/combat/AttributeSet';
import { calculateDamage } from '../../../assets/scripts/features/arpg/domain/combat/DamageCalculator';

describe('伤害计算', () => {
    it('按倍率、固定值、暴击和防御顺序计算', () => {
        const result = calculateDamage({
            base: 10,
            ratio: 1.5,
            flat: 2,
            criticalMultiplier: 2,
            defenseMultiplier: 0.5,
            isCritical: true,
        });

        expect(result).toEqual({
            amount: 17,
            isCritical: true,
            rawDamage: 34,
        });
    });

    it('属性修正按来源增加和移除', () => {
        const attributes = new AttributeSet({
            attack: 10,
        });
        attributes.addModifier({
            sourceId: 'weapon',
            attribute: 'attack',
            mode: 'flat',
            value: 6,
        });
        attributes.addModifier({
            sourceId: 'relic',
            attribute: 'attack',
            mode: 'percent',
            value: 0.2,
        });

        expect(attributes.get('attack')).toBe(19.2);
        attributes.removeModifier('weapon');
        expect(attributes.get('attack')).toBe(12);
    });
});
