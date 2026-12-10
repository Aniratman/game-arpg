import { describe, expect, it } from 'vitest';

import { InputService } from '@framework/input';

describe('输入模块', () => {
    it('only exposes actions permitted by every active block', () => {
        const input = new InputService();
        input.setActionValue('move.x', 1);
        input.setActionValue('attack', true);
        const guide = input.acquireBlock('guide', ['move']);
        expect(input.isBlocked('gameplay')).toBe(true);
        expect(input.isActionBlocked('move')).toBe(false);
        expect(input.isActionBlocked('attack')).toBe(true);
        expect(input.getSnapshot().get('move', { x: 0, y: 0 })).toEqual({ x: 1, y: 0 });
        expect(input.getSnapshot().get('attack', true)).toBe(false);
        const modal = input.acquireBlock('modal');
        expect(input.isActionBlocked('move')).toBe(true);
        expect(input.getSnapshot().get('move', { x: 1, y: 1 })).toEqual({ x: 0, y: 0 });
        modal.dispose();
        guide.dispose();
    });
    it('suppresses snapshot actions until all block tokens are released', () => {
        const service = new InputService();
        const guide = service.acquireBlock('guide');
        const modal = service.acquireBlock('modal');
        service.setActionValue('confirm', true);
        expect(service.getSnapshot().get('confirm', true)).toBe(false);
        guide.dispose();
        expect(service.getSnapshot().get('confirm', true)).toBe(false);
        modal.dispose();
        expect(service.getSnapshot().get('confirm', false)).toBe(true);
    });
    it('弹窗上下文阻塞游戏移动输入', () => {
        const service = new InputService();
        const gameplay = service.pushContext('gameplay', 10);
        const modal = service.pushContext('modal', 100);

        service.setActionValue('move.x', 0.7);
        service.setActionValue('move.y', -0.2);

        expect(service.getSnapshot().actions.get('move')).toEqual({
            x: 0,
            y: 0,
        });

        modal.dispose();
        expect(service.getSnapshot().actions.get('move')).toEqual({
            x: 0.7,
            y: -0.2,
        });
        gameplay.dispose();
    });

    it('上下文释放幂等且最高优先级决定阻塞状态', () => {
        const service = new InputService();
        const gameplay = service.pushContext('gameplay', 10);
        const modal = service.pushContext('modal', 20);

        expect(service.isBlocked('gameplay')).toBe(true);
        modal.dispose();
        modal.dispose();
        expect(service.isBlocked('gameplay')).toBe(false);
        gameplay.dispose();
    });
});
