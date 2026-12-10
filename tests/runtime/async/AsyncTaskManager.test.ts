import { describe, expect, it, vi } from 'vitest';

import { AsyncTaskManager } from '@framework/kernel';

describe('AsyncTaskManager', () => {
    it('cancels one task and leaves the other running', async () => {
        const manager = new AsyncTaskManager();
        const stop = vi.fn();
        const cancelled = manager.start(
            (token) =>
                new Promise<never>(() => {
                    token.onCancel(stop);
                }),
        );
        const completed = manager.start(async () => 42);
        await Promise.resolve();

        cancelled.cancel('scene-unloaded');
        cancelled.cancel('second-call');

        await expect(cancelled.promise).rejects.toMatchObject({ code: 'operation-cancelled' });
        await expect(completed.promise).resolves.toBe(42);
        expect(stop).toHaveBeenCalledExactlyOnceWith('scene-unloaded');
    });

    it('cancels pending tasks without starting queued work or cancelling completed tasks', async () => {
        const manager = new AsyncTaskManager();
        const stop = vi.fn();
        const completed = manager.start(async (token) => {
            token.onCancel(stop);
            return 42;
        });
        await completed.promise;

        const operation = vi.fn(async () => 0);
        const first = manager.start(operation);
        const second = manager.start(operation);
        const results = Promise.allSettled([first.promise, second.promise]);
        manager.cancelAll('owner-disposed');

        expect(await results).toEqual([
            {
                status: 'rejected',
                reason: expect.objectContaining({ code: 'operation-cancelled' }),
            },
            {
                status: 'rejected',
                reason: expect.objectContaining({ code: 'operation-cancelled' }),
            },
        ]);
        expect(operation).not.toHaveBeenCalled();
        expect(stop).not.toHaveBeenCalled();
    });

    it('consumes a late rejection from cancelled work and preserves ordinary failures', async () => {
        const manager = new AsyncTaskManager();
        const failure = new Error('load failed');
        let rejectWork: (reason: unknown) => void = () => undefined;
        const task = manager.start(
            () =>
                new Promise<never>((_resolve, reject) => {
                    rejectWork = reject;
                }),
        );
        await Promise.resolve();
        task.cancel();
        await expect(task.promise).rejects.toMatchObject({ code: 'operation-cancelled' });
        rejectWork(failure);

        const failed = manager.start(() => {
            throw failure;
        });
        await expect(failed.promise).rejects.toBe(failure);
    });

    it('can be reused after bulk cancellation while earlier work is still pending', async () => {
        const manager = new AsyncTaskManager();
        const applyData = vi.fn();
        let completeLoad: (value: string) => void = () => undefined;
        const load = new Promise<string>((resolve) => {
            completeLoad = resolve;
        });

        const previous = manager.start(async (token) => {
            const value = await load;
            token.throwIfCancelled();
            applyData(value);
        });
        await Promise.resolve();

        const cancelled = expect(previous.promise).rejects.toMatchObject({
            code: 'operation-cancelled',
        });
        manager.cancelAll('scene-unloaded');
        await cancelled;

        const current = manager.start(async () => 'current');
        completeLoad('stale');
        await expect(current.promise).resolves.toBe('current');
        expect(applyData).not.toHaveBeenCalled();
    });

    it('continues cancelling other tasks when a cancellation callback throws', async () => {
        const manager = new AsyncTaskManager();
        const failure = new Error('cleanup failed');
        const first = manager.start(
            (token) =>
                new Promise<never>(() => {
                    token.onCancel(() => {
                        throw failure;
                    });
                }),
        );
        const second = manager.start(() => new Promise<never>(() => undefined));
        const results = Promise.allSettled([first.promise, second.promise]);
        await Promise.resolve();

        expect(() => manager.cancelAll()).toThrow(AggregateError);
        expect(await results).toEqual([
            {
                status: 'rejected',
                reason: expect.objectContaining({ code: 'operation-cancelled' }),
            },
            {
                status: 'rejected',
                reason: expect.objectContaining({ code: 'operation-cancelled' }),
            },
        ]);
    });

    it('hands a result that arrives after cancellation to the cleanup hook', async () => {
        const manager = new AsyncTaskManager();
        const cleanup = vi.fn();
        let resolveWork: (value: string) => void = () => undefined;
        const task = manager.start(
            () =>
                new Promise<string>((resolve) => {
                    resolveWork = resolve;
                }),
            { onLateResult: cleanup },
        );
        await Promise.resolve();

        task.cancel('scene-unloaded');
        await expect(task.promise).rejects.toMatchObject({ code: 'operation-cancelled' });
        resolveWork('late result');
        await Promise.resolve();
        await Promise.resolve();

        expect(cleanup).toHaveBeenCalledExactlyOnceWith('late result');
    });
});
