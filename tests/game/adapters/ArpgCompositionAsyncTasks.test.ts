import { AssetManager, Node } from 'cc';
import { describe, expect, it, vi } from 'vitest';

import { ArpgComposition } from '../../../assets/scripts/features/arpg/composition/ArpgComposition';

import { DomainError, EventBus, fail, succeed } from '@framework/kernel';
import type { ModuleRegistry } from '@framework/kernel';

vi.mock('cc', () => ({
    AssetManager: { Bundle: class {} },
    AudioSource: class {},
    KeyCode: { SPACE: 32, KEY_J: 74, KEY_K: 75, DIGIT_1: 49, DIGIT_2: 50 },
    Node: class {
        public addChild(): void {}
        public destroy(): void {}

        public addComponent(): object {
            return {};
        }
    },
    isValid: () => true,
    sys: { platform: 'native' },
}));

describe('ArpgComposition async tasks', () => {
    it('cancels only the tasks owned by the disposed composition', async () => {
        const first = new ArpgComposition(new Node());
        const second = new ArpgComposition(new Node());
        const task = first.asyncTasks.start(() => new Promise<never>(() => undefined));
        const other = second.asyncTasks.start(async () => 'other project');
        const cancelled = expect(task.promise).rejects.toMatchObject({
            code: 'operation-cancelled',
            message: 'project-disposed',
        });

        expect(await first.dispose()).toMatchObject({ ok: true });
        await cancelled;
        await expect(other.promise).resolves.toBe('other project');
        expect(await second.dispose()).toMatchObject({ ok: true });
    });

    it('completes project cleanup when a task cancellation callback fails', async () => {
        const composition = new ArpgComposition(new Node());
        const clear = vi.spyOn(composition.scheduler, 'clear');
        const task = composition.asyncTasks.start(
            (token) =>
                new Promise<never>(() => {
                    token.onCancel(() => {
                        throw new Error('cleanup failed');
                    });
                }),
        );
        const cancelled = expect(task.promise).rejects.toMatchObject({
            code: 'operation-cancelled',
        });
        await Promise.resolve();

        expect(await composition.dispose()).toMatchObject({
            ok: false,
            error: { code: 'project-async-cancellation-error' },
        });
        await cancelled;
        expect(clear).toHaveBeenCalledOnce();
    });

    it('releases partial acquisitions and keeps successful phase leases until disposal', async () => {
        const composition = new ArpgComposition(new Node());
        const partial = { bundle: new AssetManager.Bundle(), dispose: vi.fn() };
        const first = { bundle: new AssetManager.Bundle(), dispose: vi.fn() };
        const second = { bundle: new AssetManager.Bundle(), dispose: vi.fn() };
        vi.spyOn(composition.bundleLoader, 'acquire')
            .mockResolvedValueOnce(succeed(partial))
            .mockResolvedValueOnce(fail(new DomainError('bundle missing')))
            .mockResolvedValueOnce(succeed(first))
            .mockResolvedValueOnce(succeed(second));

        expect((await composition.loadBundles('boot')).ok).toBe(false);
        expect(partial.dispose).toHaveBeenCalledOnce();
        expect((await composition.loadBundles('boot')).ok).toBe(true);
        expect(first.dispose).not.toHaveBeenCalled();
        expect(second.dispose).not.toHaveBeenCalled();

        await composition.dispose();
        expect(partial.dispose).toHaveBeenCalledOnce();
        expect(first.dispose).toHaveBeenCalledOnce();
        expect(second.dispose).toHaveBeenCalledOnce();
    });

    it('shares in-flight and completed run preloads', async () => {
        const composition = new ArpgComposition(new Node());
        const acquire = vi
            .spyOn(composition.bundleLoader, 'acquire')
            .mockImplementation(async () =>
                succeed({ bundle: new AssetManager.Bundle(), dispose: vi.fn() }),
            );
        const results = await Promise.all([
            composition.loadBundles('run'),
            composition.loadBundles('run'),
        ]);
        expect(results.every((result) => result.ok)).toBe(true);
        expect((await composition.loadBundles('run')).ok).toBe(true);
        expect(acquire.mock.calls.flat()).toEqual(['arpg-common', 'arpg-ui', 'arpg-world']);
        await composition.dispose();
    });

    it('releases a bundle that arrives after its composition has been disposed', async () => {
        const composition = new ArpgComposition(new Node());
        const late = { bundle: new AssetManager.Bundle(), dispose: vi.fn() };
        let finishAcquire: () => void = () => undefined;
        vi.spyOn(composition.bundleLoader, 'acquire').mockImplementation(
            () =>
                new Promise((resolve) => {
                    finishAcquire = () => resolve(succeed(late));
                }),
        );

        const loading = composition.loadBundles('boot');
        await composition.dispose();
        finishAcquire();

        expect(await loading).toMatchObject({ ok: false, error: { code: 'project-disposed' } });
        expect(late.dispose).toHaveBeenCalledOnce();
    });

    it('continues ordered disposal when one cleanup step throws', async () => {
        const composition = new ArpgComposition(new Node());
        const lease = { bundle: new AssetManager.Bundle(), dispose: vi.fn() };
        vi.spyOn(composition.bundleLoader, 'acquire').mockResolvedValue(succeed(lease));
        await composition.loadBundles('boot');
        const clear = vi.spyOn(composition.scheduler, 'clear');
        vi.spyOn(composition.uiPresenter, 'dispose').mockImplementation(() => {
            throw new Error('ui dispose failed');
        });

        const result = await composition.dispose();

        expect(result).toMatchObject({
            ok: false,
            error: { code: 'project-dispose-error' },
        });
        if (!result.ok) {
            expect(result.error.cause).toBeInstanceOf(AggregateError);
        }
        expect(clear).toHaveBeenCalledOnce();
        expect(lease.dispose).toHaveBeenCalledOnce();
    });

    it('stops and disposes registered modules before closing the ports they use', async () => {
        const composition = new ArpgComposition(new Node());
        const registry = (composition as unknown as { readonly registry: ModuleRegistry }).registry;
        const audioBackend = (
            composition as unknown as { readonly audioBackend: { dispose(): void } }
        ).audioBackend;
        const uiDispose = vi
            .spyOn(composition.uiPresenter, 'dispose')
            .mockImplementation(() => undefined);
        const scopeDispose = vi
            .spyOn(composition.assetScope, 'dispose')
            .mockImplementation(() => undefined);
        const poolClear = vi
            .spyOn(composition.nodePool, 'clear')
            .mockImplementation(() => undefined);
        const schedulerClear = vi
            .spyOn(composition.scheduler, 'clear')
            .mockImplementation(() => undefined);
        const audioDispose = vi.spyOn(audioBackend, 'dispose').mockImplementation(() => undefined);
        const portCalls = (): readonly number[] => [
            uiDispose.mock.calls.length,
            scopeDispose.mock.calls.length,
            poolClear.mock.calls.length,
            schedulerClear.mock.calls.length,
            audioDispose.mock.calls.length,
        ];
        const observed: (readonly number[])[] = [];
        const module = {
            install: async (): Promise<void> => undefined,
            start: async (): Promise<void> => undefined,
            stop: async (): Promise<void> => {
                observed.push(portCalls());
            },
            dispose: async (): Promise<void> => {
                observed.push(portCalls());
            },
        };
        const registered = registry.register({
            manifest: { id: 'probe', version: '1.0.0', dependencies: [] },
            create: () => module,
        });
        expect(registered.ok).toBe(true);
        const started = await registry.startAll({
            runtimeVersion: 'test',
            events: new EventBus<Record<string, object>>(),
            scheduler: composition.scheduler,
        });
        expect(started.ok).toBe(true);

        const result = await composition.dispose();

        expect(result).toMatchObject({ ok: true });
        expect(observed).toHaveLength(2);
        expect(observed.flat().every((calls) => calls === 0)).toBe(true);
        expect(portCalls()).toEqual([1, 1, 1, 1, 1]);
    });
});
