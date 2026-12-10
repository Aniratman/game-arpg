import { describe, expect, it } from 'vitest';

import { EventBus, FixedStepScheduler, ModuleRegistry } from '@framework/kernel';
import type { GameModule, ModuleContext, ModuleDefinition } from '@framework/kernel';

const context: ModuleContext = {
    runtimeVersion: '0.1.0',
    events: new EventBus<Record<string, object>>(),
    scheduler: new FixedStepScheduler({
        stepSeconds: 1 / 60,
        maxCatchUpSteps: 3,
    }),
};

function createModule(
    id: string,
    dependencies: readonly string[],
    order: string[],
    overrides: Partial<GameModule> = {},
): ModuleDefinition {
    return {
        manifest: {
            id,
            version: '0.1.0',
            dependencies,
        },
        create: (): GameModule => ({
            install: async () => {
                order.push(`${id}:install`);
            },
            start: async () => {
                order.push(`${id}:start`);
            },
            stop: async () => {
                order.push(`${id}:stop`);
            },
            dispose: async () => {
                order.push(`${id}:dispose`);
            },
            ...overrides,
        }),
    };
}

describe('模块注册表', () => {
    it('先安装依赖，再按逆序停止和释放', async () => {
        const order: string[] = [];
        const registry = new ModuleRegistry();
        registry.register(createModule('quest', ['rules'], order));
        registry.register(createModule('rules', [], order));

        const startResult = await registry.startAll(context);
        const stopResult = await registry.stopAll();
        const disposeResult = await registry.disposeAll();

        expect(startResult.ok).toBe(true);
        expect(stopResult.ok).toBe(true);
        expect(disposeResult.ok).toBe(true);
        expect(order).toEqual([
            'rules:install',
            'quest:install',
            'rules:start',
            'quest:start',
            'quest:stop',
            'rules:stop',
            'quest:dispose',
            'rules:dispose',
        ]);
    });

    it('缺失依赖时返回可诊断失败', async () => {
        const registry = new ModuleRegistry();
        registry.register(createModule('quest', ['rules'], []));

        const result = await registry.startAll(context);

        expect(result.ok).toBe(false);
        if (!result.ok) {
            expect(result.error.code).toBe('missing-module-dependency');
        }
    });

    it('合并并发启动并复用已启动的实例', async () => {
        const order: string[] = [];
        const registry = new ModuleRegistry();
        registry.register(createModule('rules', [], order));

        const results = await Promise.all([registry.startAll(context), registry.startAll(context)]);
        expect(results.map((result) => result.ok)).toEqual([true, true]);
        expect((await registry.startAll(context)).ok).toBe(true);
        expect(order).toEqual(['rules:install', 'rules:start']);
    });

    it('等待在途启动完成后释放模块', async () => {
        const order: string[] = [];
        const registry = new ModuleRegistry();
        registry.register(createModule('rules', [], order));

        const [startResult, disposeResult] = await Promise.all([
            registry.startAll(context),
            registry.disposeAll(),
        ]);

        expect(startResult.ok).toBe(true);
        expect(disposeResult.ok).toBe(true);
        expect(registry.getState('rules')).toBe('Disposed');
        expect(order).toEqual(['rules:install', 'rules:start', 'rules:stop', 'rules:dispose']);
    });

    it('重新启动已停止的实例时不重复安装', async () => {
        const order: string[] = [];
        const registry = new ModuleRegistry();
        registry.register(createModule('rules', [], order));

        await registry.startAll(context);
        await registry.stopAll();
        expect((await registry.startAll(context)).ok).toBe(true);
        expect(order).toEqual(['rules:install', 'rules:start', 'rules:stop', 'rules:start']);
    });

    it('恢复已停止实例失败时释放本次尝试启动的实例', async () => {
        const order: string[] = [];
        const registry = new ModuleRegistry();
        let starts = 0;
        registry.register(
            createModule('rules', [], order, {
                start: async () => {
                    order.push('rules:start');
                    starts += 1;
                    if (starts === 2) {
                        throw new Error('rules restart failed');
                    }
                },
            }),
        );
        await registry.startAll(context);
        await registry.stopAll();

        const results = await Promise.all([registry.startAll(context), registry.startAll(context)]);

        expect(results.map((result) => result.ok)).toEqual([false, false]);
        expect(order).toEqual([
            'rules:install',
            'rules:start',
            'rules:stop',
            'rules:start',
            'rules:dispose',
        ]);
        expect(registry.getState('rules')).toBe('Disposed');
    });

    it('一个模块停止失败后继续停止其依赖', async () => {
        const order: string[] = [];
        const registry = new ModuleRegistry();
        registry.register(createModule('rules', [], order));
        registry.register(
            createModule('quest', ['rules'], order, {
                stop: async () => {
                    order.push('quest:stop');
                    throw new Error('quest stop failed');
                },
            }),
        );
        await registry.startAll(context);
        order.length = 0;

        const result = await registry.stopAll();

        expect(result).toMatchObject({ ok: false, error: { code: 'module-stop-error' } });
        expect(order).toEqual(['quest:stop', 'rules:stop']);
        expect(registry.getState('rules')).toBe('Stopped');
    });

    it('停止或释放失败后继续释放剩余模块', async () => {
        const order: string[] = [];
        const registry = new ModuleRegistry();
        registry.register(createModule('rules', [], order));
        registry.register(
            createModule('quest', ['rules'], order, {
                stop: async () => {
                    order.push('quest:stop');
                    throw new Error('quest stop failed');
                },
                dispose: async () => {
                    order.push('quest:dispose');
                    throw new Error('quest dispose failed');
                },
            }),
        );
        await registry.startAll(context);
        order.length = 0;

        const result = await registry.disposeAll();

        expect(result).toMatchObject({
            ok: false,
            error: { code: 'module-dispose-error', message: 'quest stop failed' },
        });
        expect(order).toEqual(['quest:stop', 'quest:dispose', 'rules:stop', 'rules:dispose']);
        expect(registry.getState('rules')).toBe('Disposed');
    });

    it('重启前先重试上次失败的释放', async () => {
        const order: string[] = [];
        const registry = new ModuleRegistry();
        let attempts = 0;
        registry.register(
            createModule('rules', [], order, {
                dispose: async () => {
                    order.push('rules:dispose');
                    attempts += 1;
                    if (attempts === 1) {
                        throw new Error('rules dispose failed');
                    }
                },
            }),
        );
        await registry.startAll(context);
        expect((await registry.disposeAll()).ok).toBe(false);

        expect((await registry.startAll(context)).ok).toBe(true);
        expect(order).toEqual([
            'rules:install',
            'rules:start',
            'rules:stop',
            'rules:dispose',
            'rules:dispose',
            'rules:install',
            'rules:start',
        ]);
    });

    it('启动回滚时释放停止失败的模块并保留启动错误', async () => {
        const order: string[] = [];
        const registry = new ModuleRegistry();
        registry.register(
            createModule('rules', [], order, {
                stop: async () => {
                    order.push('rules:stop');
                    throw new Error('rules stop failed');
                },
            }),
        );
        registry.register(
            createModule('quest', ['rules'], order, {
                start: async () => {
                    throw new Error('quest start failed');
                },
            }),
        );

        const result = await registry.startAll(context);

        expect(result).toMatchObject({
            ok: false,
            error: { code: 'module-start-error', message: 'quest start failed' },
        });
        expect(order.slice(-3)).toEqual(['rules:stop', 'quest:dispose', 'rules:dispose']);
        expect(registry.getState('rules')).toBe('Disposed');
    });
});
