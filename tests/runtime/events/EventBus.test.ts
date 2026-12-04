import { describe, expect, it, vi } from 'vitest';

import { EventBus } from '@framework/kernel';

type Events = {
    'entity:damaged': {
        readonly entityId: number;
        readonly amount: number;
    };
    'entity:died': {
        readonly entityId: number;
    };
};

describe('类型事件总线', () => {
    it('按优先级派发并在退订后停止调用', () => {
        const calls: string[] = [];
        const bus = new EventBus<Events>();
        const low = bus.on('entity:damaged', () => calls.push('low'), 1);
        bus.on('entity:damaged', () => calls.push('high'), 10);

        bus.emit('entity:damaged', {
            entityId: 1,
            amount: 2,
        });
        low.dispose();
        bus.emit('entity:damaged', {
            entityId: 1,
            amount: 2,
        });

        expect(calls).toEqual(['high', 'low', 'high']);
    });

    it('延迟事件在 flush 时按 FIFO 派发', () => {
        const listener = vi.fn();
        const bus = new EventBus<Events>();
        bus.on('entity:died', listener);

        bus.queue('entity:died', { entityId: 1 });
        bus.queue('entity:died', { entityId: 2 });
        expect(listener).not.toHaveBeenCalled();

        bus.flush();

        expect(listener).toHaveBeenNthCalledWith(1, { entityId: 1 });
        expect(listener).toHaveBeenNthCalledWith(2, { entityId: 2 });
    });

    it('将派发期间入队的事件留到下一次 flush', () => {
        const calls: number[] = [];
        const bus = new EventBus<Events>();
        bus.on('entity:died', ({ entityId }) => {
            calls.push(entityId);
            if (entityId === 1) {
                bus.queue('entity:died', { entityId: 3 });
            }
        });
        bus.queue('entity:died', { entityId: 1 });
        bus.queue('entity:died', { entityId: 2 });

        bus.flush();
        expect(calls).toEqual([1, 2]);

        bus.flush();
        expect(calls).toEqual([1, 2, 3]);
    });

    it('监听器抛错后只保留尚未派发的事件', () => {
        const calls: number[] = [];
        const bus = new EventBus<Events>();
        bus.on('entity:died', ({ entityId }) => {
            calls.push(entityId);
            if (entityId === 2) {
                bus.queue('entity:died', { entityId: 4 });
                throw new Error('listener failed');
            }
        });
        bus.queue('entity:died', { entityId: 1 });
        bus.queue('entity:died', { entityId: 2 });
        bus.queue('entity:died', { entityId: 3 });

        expect(() => bus.flush()).toThrow('listener failed');
        expect(calls).toEqual([1, 2]);

        bus.flush();
        expect(calls).toEqual([1, 2, 3, 4]);
    });
});
