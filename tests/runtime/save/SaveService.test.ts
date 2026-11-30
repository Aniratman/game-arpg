import { describe, expect, it } from 'vitest';

import { JsonSaveCodec, SaveService } from '@framework/kernel/save';
import type { SaveStorage } from '@framework/kernel/save';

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

describe('存档服务', () => {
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
