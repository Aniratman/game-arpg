import { describe, expect, it, vi } from 'vitest';

import { DomainError, fail, succeed } from '@framework/kernel';
import { SettingsRegistry, SettingsService, SettingToken } from '@framework/modules/settings';
import type { SettingsPersistence } from '@framework/modules/settings';

class MemorySettingsPersistence implements SettingsPersistence {
    public values: Record<string, unknown> = {};
    public failNextWrite = false;

    public async load() {
        return succeed(this.values);
    }

    public async save(values: Readonly<Record<string, unknown>>) {
        if (this.failNextWrite) {
            return fail(new DomainError('写入失败'));
        }
        this.values = { ...values };
        return succeed(undefined);
    }
}

function createSettingsService() {
    const registry = new SettingsRegistry();
    const persistence = new MemorySettingsPersistence();
    return {
        registry,
        persistence,
        service: new SettingsService(registry, persistence),
    };
}

const volume = new SettingToken<number>('audio.master', 0.8, {
    validate: (value) => value >= 0 && value <= 1,
});

describe('设置模块', () => {
    it('拒绝非法设置且不修改内存值', async () => {
        const { registry, service } = createSettingsService();
        registry.register(volume);

        const result = await service.set(volume, 2);

        expect(result.ok).toBe(false);
        expect(service.get(volume)).toBe(0.8);
    });

    it('持久化失败时回滚并保持观察者不触发', async () => {
        const { registry, persistence, service } = createSettingsService();
        registry.register(volume);
        const listener = vi.fn();
        service.observe(volume, listener);
        persistence.failNextWrite = true;

        const result = await service.set(volume, 0.5);

        expect(result.ok).toBe(false);
        expect(service.get(volume)).toBe(0.8);
        expect(listener).not.toHaveBeenCalled();
    });
});
