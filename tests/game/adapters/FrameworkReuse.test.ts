import { describe, expect, it } from 'vitest';

import { InputService } from '@framework/input';
import {
    AsyncTaskManager,
    CancelSource,
    ConfigRepository,
    EventBus,
    FixedStepScheduler,
    JsonSaveCodec,
    ModuleRegistry,
    SaveService,
    succeed,
} from '@framework/kernel';
import type { Disposable, SaveStorage } from '@framework/kernel';
import { NavigationService } from '@framework/ui-flow';

describe('framework reuse in a puzzle composition', () => {
    it('opens a puzzle, resolves an action on a tick, and restores progress after disposal', async () => {
        const disk = new Map<string, string>();
        const storage: SaveStorage = {
            read: async (key) => disk.get(key) ?? null,
            write: async (key, value) => {
                disk.set(key, value);
            },
            remove: async (key) => {
                disk.delete(key);
            },
        };
        const createSave = () =>
            new SaveService({
                key: 'puzzle',
                storage,
                codec: new JsonSaveCodec<{ solved: number }>(),
                migrate: (value) => value,
            });
        const save = createSave();
        const board = new ConfigRepository()
            .register('puzzles', [{ id: 'intro', target: 1 }])
            .getById('intro');
        if (board === undefined) {
            throw new Error('Missing puzzle');
        }

        const input = new InputService();
        const events = new EventBus<Record<string, object>>();
        const asyncTasks = new AsyncTaskManager();
        const scheduler = new FixedStepScheduler({
            stepSeconds: 1,
            maxCatchUpSteps: 1,
            afterStep: () => events.flush(),
        });
        const registry = new ModuleRegistry();
        let tick: Disposable | undefined;
        let subscription: Disposable | undefined;
        let solved = 0;
        expect(
            registry.register({
                manifest: { id: 'puzzle', version: '1.0.0', dependencies: [] },
                create: () => ({
                    install: async () => {
                        subscription = events.on('puzzle-solved', (progress) => {
                            if ('solved' in progress && typeof progress.solved === 'number') {
                                solved = progress.solved;
                            }
                        });
                    },
                    start: async () => {
                        tick = scheduler.schedule({
                            tick: () => {
                                if (
                                    solved < board.target &&
                                    input.getSnapshot().get('place', false)
                                ) {
                                    events.queue('puzzle-solved', { solved: solved + 1 });
                                }
                            },
                        });
                    },
                    stop: async () => tick?.dispose(),
                    dispose: async () => {
                        subscription?.dispose();
                        asyncTasks.cancelAll('puzzle-disposed');
                    },
                }),
            }).ok,
        ).toBe(true);

        const navigation = new NavigationService(
            new Map([
                [
                    'PuzzleBoard',
                    {
                        key: 'PuzzleBoard',
                        bundle: 'puzzle',
                        prefab: 'board',
                        allowDuplicate: false,
                    },
                ],
            ]),
            { showScreen: async () => succeed(undefined), hideScreen: async () => undefined },
        );
        expect((await navigation.push('PuzzleBoard', {}, new CancelSource().token)).ok).toBe(true);
        expect(
            (await registry.startAll({ runtimeVersion: '1', events, scheduler, asyncTasks })).ok,
        ).toBe(true);

        input.setActionValue('place', true);
        scheduler.advance(1);
        expect(solved).toBe(1);
        expect((await save.save({ solved })).ok).toBe(true);
        const hint = asyncTasks.start(() => new Promise<never>(() => undefined));
        const cancelled = expect(hint.promise).rejects.toMatchObject({
            code: 'operation-cancelled',
        });
        expect((await registry.disposeAll()).ok).toBe(true);
        await cancelled;
        await expect(createSave().load()).resolves.toEqual(succeed({ solved: 1 }));
    });
});
