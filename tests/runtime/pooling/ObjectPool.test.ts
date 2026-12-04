import { describe, expect, it, vi } from 'vitest';

import { ObjectPool } from '@framework/kernel';
import type { Poolable } from '@framework/kernel';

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

    it.each(['onSpawn', 'onDespawn'] as const)('%s 抛错后仍可取得替代对象', (hook) => {
        const broken = createObject(1);
        vi.mocked(broken[hook]).mockImplementation(() => {
            throw new Error(`${hook} failed`);
        });
        const recovered = createObject(2);
        const pool = new ObjectPool<TestObject>({
            create: vi.fn().mockReturnValueOnce(broken).mockReturnValue(recovered),
            maxSize: 1,
        });
        const operation =
            hook === 'onSpawn' ? () => pool.acquire() : () => pool.release(pool.acquire());

        expect(operation).toThrow(`${hook} failed`);
        expect(broken.dispose).toHaveBeenCalledOnce();
        expect(pool.getStats()).toMatchObject({ active: 0, inactive: 0, created: 0 });
        expect(pool.acquire()).toBe(recovered);
    });

    it('闲置上限触发销毁且销毁抛错时仍归还容量', () => {
        const broken = createObject(1);
        vi.mocked(broken.dispose).mockImplementation(() => {
            throw new Error('dispose failed');
        });
        const recovered = createObject(2);
        const pool = new ObjectPool<TestObject>({
            create: vi.fn().mockReturnValueOnce(broken).mockReturnValue(recovered),
            maxSize: 1,
            maxIdle: 0,
        });
        const item = pool.acquire();

        expect(() => pool.release(item)).toThrow('dispose failed');
        expect(pool.acquire()).toBe(recovered);
    });

    it('清空时继续销毁其余闲置对象并归还容量', () => {
        const broken = createObject(1);
        vi.mocked(broken.dispose).mockImplementation(() => {
            throw new Error('dispose failed');
        });
        const other = createObject(2);
        const pool = new ObjectPool<TestObject>({
            create: vi.fn().mockReturnValueOnce(broken).mockReturnValue(other),
            maxSize: 2,
        });
        pool.prewarm(2);

        expect(() => pool.clear()).toThrow('dispose failed');
        expect(other.dispose).toHaveBeenCalledOnce();
        expect(pool.getStats()).toMatchObject({ inactive: 0, created: 0 });
    });

    it('预热后闲置对象数量受闲置上限约束', () => {
        let created = 0;
        const pool = new ObjectPool<TestObject>({
            create: () => createObject((created += 1)),
            maxSize: 3,
            maxIdle: 1,
        });

        pool.prewarm(5);
        pool.prewarm(1);

        expect(created).toBe(1);
        expect(pool.getStats()).toMatchObject({ inactive: 1, created: 1 });
    });
});
