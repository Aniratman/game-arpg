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
});
