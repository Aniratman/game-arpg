import { describe, expect, it, vi } from 'vitest';

import { DomainError, fail, succeed } from '@framework/kernel';
import { SettingsRegistry, SettingsService, SettingToken } from '@framework/settings';
import type { SettingsPersistence, SettingsSnapshot } from '@framework/settings';

class MemorySettingsPersistence implements SettingsPersistence {
    public snapshot: SettingsSnapshot = {
        version: 1,
        values: {},
    };
    public failNextWrite = false;

    public async load() {
        return succeed(this.snapshot);
    }

    public async save(snapshot: SettingsSnapshot) {
        if (this.failNextWrite) {
            return fail(new DomainError('写入失败'));
        }
        this.snapshot = {
            version: snapshot.version,
            values: { ...snapshot.values },
        };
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
    it('persists both updates when settings are changed concurrently', async () => {
        const { registry, persistence, service } = createSettingsService();
        const locale = new SettingToken<string>('locale', 'en', {
            validate: (value) => value === 'en' || value === 'zh',
        });
        registry.register(volume);
        registry.register(locale);

        const results = await Promise.all([service.set(volume, 0.5), service.set(locale, 'zh')]);

        expect(results.map((result) => result.ok)).toEqual([true, true]);
        expect(persistence.snapshot.values).toEqual({ 'audio.master': 0.5, locale: 'zh' });
    });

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

    it('迁移旧版本设置后恢复值并广播加载变更', async () => {
        const { registry, persistence, service } = createSettingsService();
        registry.register(volume);
        persistence.snapshot = {
            version: 0,
            values: { 'audio.master': 0.4 },
        };
        const changes: string[] = [];
        service.observeChanges((change) => {
            changes.push(`${change.key}:${String(change.previous)}->${String(change.next)}`);
        });

        const result = await service.initialize({
            migrations: {
                0: (values) => ({
                    ...values,
                    'audio.master': 0.5,
                }),
            },
        });

        expect(result.ok).toBe(true);
        expect(service.get(volume)).toBe(0.5);
        expect(changes).toEqual(['audio.master:0.8->0.5']);
        expect(persistence.snapshot.version).toBe(1);
    });

    it('拒绝没有注册迁移函数的旧版本设置', async () => {
        const { registry, persistence, service } = createSettingsService();
        registry.register(volume);
        persistence.snapshot = {
            version: 0,
            values: { 'audio.master': 0.4 },
        };

        const result = await service.initialize();

        expect(result.ok).toBe(false);
        expect(result.ok ? '' : result.error.code).toBe('missing-settings-migration');
    });
});
