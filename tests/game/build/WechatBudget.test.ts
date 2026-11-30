import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

interface BundlePolicy {
    readonly name: string;
    readonly phase: 'boot' | 'run';
    readonly priority: number;
    readonly budgetBytes: number;
}

describe('微信 Bundle 策略', () => {
    it('配置化列出主包与分包策略', async () => {
        const root = join(process.cwd(), 'configs/bundles');
        const files = (await readdir(root))
            .filter((file) => file.endsWith('.json'))
            .sort((left, right) => left.localeCompare(right));
        const policies = await Promise.all(
            files.map((file) => readJson<BundlePolicy>(join(root, file))),
        );

        expect(policies.map((policy) => policy.name)).toEqual([
            'arpg-common',
            'arpg-stage-01',
            'arpg-ui',
            'arpg-world',
            'config-arpg',
            'config-common',
        ]);
        expect(policies.every((policy) => policy.budgetBytes > 0)).toBe(true);
        expect(policies.find((policy) => policy.phase === 'boot')?.name).toBe('config-common');
    });
});

async function readJson<T>(path: string): Promise<T> {
    return JSON.parse(await readFile(path, 'utf8')) as T;
}
