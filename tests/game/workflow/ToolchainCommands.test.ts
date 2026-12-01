import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

interface PackageManifest {
    readonly scripts?: Readonly<Record<string, string>>;
}

describe('toolchain commands', () => {
    it('exposes the documented configuration and verification commands', async () => {
        const manifest = JSON.parse(
            await readFile(join(process.cwd(), 'package.json'), 'utf8'),
        ) as PackageManifest;
        const scripts = manifest.scripts ?? {};

        for (const command of [
            'config:watch',
            'verify:naming',
            'verify:architecture',
            'verify:asset-codes',
        ]) {
            expect(scripts[command], command).toBeTypeOf('string');
        }
        expect(scripts['verify:all']).toContain('verify:naming');
        expect(scripts['verify:all']).toContain('verify:architecture');
        expect(scripts['verify:all']).toContain('verify:asset-codes');
    });
});
