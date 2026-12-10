import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

interface PackageManifest {
    readonly scripts?: Readonly<Record<string, string>>;
    readonly devDependencies?: Readonly<Record<string, string>>;
}

const SUBMODULES = ['assets/scripts/framework', 'tools/framework'] as const;

describe('Submodule quality configuration', () => {
    it.each(SUBMODULES)('%s owns ESLint and Prettier gates', async (submodule) => {
        const root = join(process.cwd(), submodule);
        for (const file of [
            '.eslintrc.json',
            '.eslintignore',
            '.prettierrc.json',
            '.prettierignore',
        ]) {
            expect(existsSync(join(root, file)), `${submodule}/${file}`).toBe(true);
        }

        const manifest = JSON.parse(
            await readFile(join(root, 'package.json'), 'utf8'),
        ) as PackageManifest;
        expect(manifest.scripts?.lint).toContain('eslint');
        expect(manifest.scripts?.['format:check']).toContain('prettier');
        expect(manifest.scripts?.verify).toContain('npm run lint');
        expect(manifest.devDependencies?.eslint).toBeDefined();
        expect(manifest.devDependencies?.['@typescript-eslint/parser']).toBeDefined();
        expect(manifest.devDependencies?.['@typescript-eslint/eslint-plugin']).toBeDefined();
        expect(manifest.devDependencies?.prettier).toBeDefined();
    });
});
