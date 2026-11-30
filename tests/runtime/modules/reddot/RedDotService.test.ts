import { describe, expect, it } from 'vitest';

import { RedDotService } from '@framework/modules/reddot';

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
});
