import { describe, expect, it, vi } from 'vitest';

import { ObjectPool } from '@framework/kernel/pooling';
import type { Poolable } from '@framework/kernel/pooling';

interface TestObject extends Poolable {
    readonly createdOrder: number;
}

function createObject(createdOrder: number): TestObject {
    return {
        createdOrder,
        onSpawn: vi.fn(),
        onDespawn: vi.fn(),
        dispose: vi.fn(),
    };
}

describe('对象池', () => {
    it('回收后复用并重置对象状态', () => {
        let created = 0;
        const pool = new ObjectPool<TestObject>({
            create: () => createObject((created += 1)),
            maxSize: 2,
        });

        const first = pool.acquire();
        pool.release(first);
        const second = pool.acquire();

        expect(second).toBe(first);
        expect(created).toBe(1);
        expect(second.onSpawn).toHaveBeenCalledTimes(2);
        expect(second.onDespawn).toHaveBeenCalledTimes(1);
    });

    it('拒绝重复归还和超过容量获取', () => {
        const pool = new ObjectPool<TestObject>({
            create: () => createObject(1),
            maxSize: 1,
        });
        const first = pool.acquire();

        expect(() => pool.acquire()).toThrow();
        pool.release(first);
        expect(() => pool.release(first)).toThrow();
    });
});
