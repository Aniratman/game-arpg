import { describe, expect, it } from 'vitest';

import { RedDotService } from '@framework/reddot';

describe('红点模块', () => {
    it('子节点计数聚合到父节点并可标记已读', () => {
        const redDots = new RedDotService([
            { id: 'assets', parentId: null, mode: 'count', aggregation: 'sum' },
            {
                id: 'assets.weapons',
                parentId: 'assets',
                mode: 'count',
                aggregation: 'sum',
            },
        ]);

        redDots.setCount('assets.weapons', 3);

        expect(redDots.get('assets')).toEqual({
            mode: 'count',
            count: 3,
            isNew: true,
            visible: true,
            priority: 0,
        });

        redDots.markRead('assets');
        expect(redDots.get('assets')?.isNew).toBe(false);
    });

    it('拒绝父节点循环', () => {
        expect(
            () =>
                new RedDotService([
                    { id: 'a', parentId: 'b', mode: 'dot', aggregation: 'any' },
                    { id: 'b', parentId: 'a', mode: 'dot', aggregation: 'any' },
                ]),
        ).toThrow();
    });

    it('按条件批量刷新并持久化已读状态', () => {
        const definitions = [
            {
                id: 'root',
                parentId: null,
                mode: 'dot' as const,
                aggregation: 'any' as const,
            },
            {
                id: 'child',
                parentId: 'root',
                mode: 'dot' as const,
                aggregation: 'any' as const,
                conditionKey: 'feature.unlocked',
            },
        ];
        const redDots = new RedDotService(definitions, {
            evaluate: (conditionKey) => conditionKey === 'feature.unlocked',
        });
        let changes = 0;
        redDots.observe('root', () => {
            changes += 1;
        });

        redDots.refresh();
        expect(redDots.get('root')).toMatchObject({
            count: 1,
            isNew: true,
            visible: true,
        });
        expect(changes).toBe(1);

        redDots.markRead('root');
        const restored = new RedDotService(definitions, {
            evaluate: (conditionKey) => conditionKey === 'feature.unlocked',
        });
        expect(restored.restoreSnapshot(redDots.exportSnapshot()).ok).toBe(true);
        restored.refresh();

        expect(restored.get('root')).toMatchObject({
            count: 1,
            isNew: false,
            visible: true,
        });
    });

    it('通知所有祖先并对同一监听器只触发一次', () => {
        const redDots = new RedDotService(
            [
                {
                    id: 'root',
                    parentId: null,
                    mode: 'dot' as const,
                    aggregation: 'any' as const,
                },
                {
                    id: 'branch',
                    parentId: 'root',
                    mode: 'dot' as const,
                    aggregation: 'any' as const,
                },
                {
                    id: 'leaf',
                    parentId: 'branch',
                    mode: 'dot' as const,
                    aggregation: 'any' as const,
                    conditionKey: 'feature.unlocked',
                },
            ],
            {
                evaluate: (conditionKey) => conditionKey === 'feature.unlocked',
            },
        );
        let changes = 0;
        const listener = (): void => {
            changes += 1;
        };
        redDots.observe('root', listener);
        redDots.observe('branch', listener);

        redDots.refresh();
        expect(changes).toBe(1);

        changes = 0;
        redDots.markRead('leaf');
        expect(changes).toBe(1);
        expect(redDots.get('root')?.isNew).toBe(false);
    });
});
