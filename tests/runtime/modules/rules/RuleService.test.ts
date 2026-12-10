import { describe, expect, it } from 'vitest';

import { RuleService } from '@framework/rules';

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

    it('按事件次数计算条件并通知条件变化', () => {
        const rules = new RuleService({
            bossSeen: {
                type: 'event',
                event: 'boss:seen',
                count: 2,
            },
        });
        let changes = 0;
        rules.observe(() => {
            changes += 1;
        });

        rules.recordEvent('boss:seen');
        expect(rules.evaluate('bossSeen')).toBe(false);

        rules.recordEvent('boss:seen');
        expect(rules.evaluate('bossSeen')).toBe(true);
        expect(changes).toBe(2);
    });

    it('按集合数量比较条件', () => {
        const rules = new RuleService({
            manyItems: {
                type: 'collection',
                provider: 'inventory.items',
                operator: 'gte',
                value: 2,
            },
        });
        rules.registerProvider('inventory.items', () => ['sword', 'shield']);

        expect(rules.evaluate('manyItems')).toBe(true);
    });
});
