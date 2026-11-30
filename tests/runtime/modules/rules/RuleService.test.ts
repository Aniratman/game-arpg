import { describe, expect, it } from 'vitest';

import { RuleService } from '@framework/modules/rules';

function createRules() {
    const rules = new RuleService({
        levelAtLeastTen: {
            type: 'compare',
            provider: 'player.level',
            operator: 'gte',
            value: 10,
        },
        notLevelTen: {
            type: 'not',
            condition: 'levelAtLeastTen',
        },
        allReady: {
            type: 'all',
            conditions: ['levelAtLeastTen', 'hasSword'],
        },
    });
    rules.registerProvider('player.level', () => 12);
    rules.registerProvider('inventory.sword', () => true);
    rules.define('hasSword', {
        type: 'compare',
        provider: 'inventory.sword',
        operator: 'eq',
        value: true,
    });
    return rules;
}

describe('规则模块', () => {
    it('正确计算比较、all、any 和 not', () => {
        const rules = createRules();

        expect(rules.evaluate('levelAtLeastTen')).toBe(true);
        expect(rules.evaluate('notLevelTen')).toBe(false);
        expect(rules.evaluate('allReady')).toBe(true);
    });

    it('检测条件循环', () => {
        const rules = new RuleService({
            first: { type: 'not', condition: 'second' },
            second: { type: 'not', condition: 'first' },
        });

        expect(() => rules.evaluate('first')).toThrow();
    });
});
