import { describe, expect, it } from 'vitest';

import { JsonSaveCodec, SaveService } from '@framework/kernel';
import type { SaveStorage } from '@framework/kernel';

class MemorySaveStorage implements SaveStorage {
    public readonly values = new Map<string, string>();

    public constructor(initial: Record<string, string> = {}) {
        for (const [key, value] of Object.entries(initial)) {
            this.values.set(key, value);
        }
    }

    public async read(key: string): Promise<string | null> {
        return this.values.get(key) ?? null;
    }

    public async write(key: string, value: string): Promise<void> {
        this.values.set(key, value);
    }

    public async remove(key: string): Promise<void> {
        this.values.delete(key);
    }
}

interface TestSave {
    readonly level: number;
}

class GatedSaveStorage implements SaveStorage {
    public readonly values = new Map<string, string>();
    public readonly starts: string[] = [];
    private releaseGate: () => void = () => undefined;
    private readonly gate = new Promise<void>((resolve) => {
        this.releaseGate = resolve;
    });

    public async read(key: string): Promise<string | null> {
        return this.values.get(key) ?? null;
    }

    public async write(key: string, value: string): Promise<void> {
        this.starts.push('write');
        await this.gate;
        this.values.set(key, value);
    }

    public async remove(key: string): Promise<void> {
        this.starts.push('remove');
        await this.gate;
        this.values.delete(key);
    }

    public release(): void {
        this.releaseGate();
    }
}

describe('存档服务', () => {
    it('serializes save and remove for the same storage key in call order', async () => {
        const storage = new GatedSaveStorage();
        const options = {
            key: 'arpg:ordered',
            storage,
            codec: new JsonSaveCodec<TestSave>(),
            migrate: (value: TestSave) => value,
        };
        const service = new SaveService(options);
        const other = new SaveService(options);

        const first = service.save({ level: 1 });
        const second = service.save({ level: 2 });
        const removed = other.remove();
        await Promise.resolve();
        expect(storage.starts).toEqual(['write']);

        storage.release();
        await expect(first).resolves.toMatchObject({ ok: true });
        await expect(second).resolves.toMatchObject({ ok: true });
        await expect(removed).resolves.toMatchObject({ ok: true });
        expect(storage.starts).toEqual(['write', 'write', 'remove']);
        expect(storage.values.has('arpg:ordered')).toBe(false);
    });

    it('upgrades a historical payload before decoding with the current codec', async () => {
        const storage = new MemorySaveStorage();
        const legacy = new SaveService<{ readonly rank: number }>({
            key: 'arpg:test',
            storage,
            codec: new JsonSaveCodec(),
            migrate: (value) => value,
        });
        await legacy.save({ rank: 3 });
        const original = await storage.read('arpg:test');

        const service = new SaveService<TestSave>({
            key: 'arpg:test',
            storage,
            contentVersion: 3,
            codec: new JsonSaveCodec(),
            migrate: (value) => value,
            migrations: new Map([
                [1, (payload: string) => payload.replace('"rank"', '"stage"')],
                [2, (payload: string) => payload.replace('"stage"', '"level"')],
            ]),
        });

        expect(await service.load()).toEqual({ ok: true, value: { level: 3 } });
        expect(await storage.read('arpg:test')).toBe(original);
        expect(await service.save({ level: 3 })).toEqual({ ok: true, value: undefined });
        expect(await storage.read('arpg:test')).toContain('"contentVersion":3');
        expect(await service.load()).toEqual({ ok: true, value: { level: 3 } });
    });

    it.each([1, 3])(
        'rejects unsupported content version %s and preserves the save',
        async (version) => {
            const storage = new MemorySaveStorage();
            const options = {
                key: 'arpg:test',
                storage,
                codec: new JsonSaveCodec<TestSave>(),
                migrate: (value: TestSave) => value,
            };
            await new SaveService({ ...options, contentVersion: version }).save({ level: 3 });
            const original = await storage.read('arpg:test');
            const service = new SaveService({ ...options, contentVersion: 2 });

            expect(await service.load()).toMatchObject({
                ok: false,
                error: { code: 'unsupported-save-content-version' },
            });
            expect(await storage.read('arpg:test')).toBe(original);
        },
    );

    it('损坏存档返回失败且不覆盖原值', async () => {
        const storage = new MemorySaveStorage({
            'arpg:test': 'corrupt',
        });
        const service = new SaveService<TestSave>({
            key: 'arpg:test',
            storage,
            codec: new JsonSaveCodec<TestSave>(),
            migrate: (value) => value,
        });

        const result = await service.load();

        expect(result.ok).toBe(false);
        expect(storage.values.get('arpg:test')).toBe('corrupt');
    });

    it('保存后可读取并应用迁移', async () => {
        const storage = new MemorySaveStorage();
        const service = new SaveService<TestSave>({
            key: 'arpg:test',
            storage,
            codec: new JsonSaveCodec<TestSave>(),
            migrate: (value) => ({
                level: value.level + 1,
            }),
        });

        expect((await service.save({ level: 1 })).ok).toBe(true);

        const result = await service.load();

        expect(result).toEqual({
            ok: true,
            value: {
                level: 2,
            },
        });
    });
});
