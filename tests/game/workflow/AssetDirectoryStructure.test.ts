import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

const ARPG_COMMON_ROOT = 'assets/bundles/arpg-common';

const REQUIRED_DIRECTORIES = [
    'prefabs',
    'textures',
    'animations',
    'audios',
    'effects',
    'materials',
] as const;

const GIT_PLACEHOLDER_DIRECTORIES = [
    'prefabs',
    'textures',
    'animations',
    'audios',
    'effects',
    'materials',
] as const;

interface BundleStructure {
    readonly directories: readonly string[];
    readonly emptyDirectories: readonly string[];
}

const EXISTING_BUNDLE_STRUCTURES: Readonly<Record<string, BundleStructure>> = {
    'arpg-common': {
        directories: REQUIRED_DIRECTORIES,
        emptyDirectories: GIT_PLACEHOLDER_DIRECTORIES,
    },
    'arpg-ui': {
        directories: ['prefabs', 'textures', 'fonts', 'animations', 'audios'],
        emptyDirectories: ['textures', 'fonts', 'animations', 'audios'],
    },
    'arpg-world': {
        directories: [
            'scenes',
            'prefabs',
            'textures',
            'tilemaps',
            'animations',
            'effects',
            'audios',
        ],
        emptyDirectories: ['prefabs', 'textures', 'tilemaps', 'animations', 'effects', 'audios'],
    },
    'config-common': {
        directories: ['tables'],
        emptyDirectories: [],
    },
    'config-arpg': {
        directories: ['tables'],
        emptyDirectories: [],
    },
};

describe('Asset directory structure', () => {
    it('keeps the complete arpg-common hierarchy', () => {
        for (const directory of REQUIRED_DIRECTORIES) {
            expect(existsSync(join(process.cwd(), ARPG_COMMON_ROOT, directory)), directory).toBe(
                true,
            );
        }
    });

    it('tracks every empty leaf directory in Git', () => {
        for (const directory of GIT_PLACEHOLDER_DIRECTORIES) {
            expect(
                existsSync(join(process.cwd(), ARPG_COMMON_ROOT, directory, '.gitkeep')),
                directory,
            ).toBe(true);
        }
    });

    it('keeps folder meta files for Creator imports', () => {
        for (const directory of REQUIRED_DIRECTORIES) {
            expect(
                existsSync(join(process.cwd(), ARPG_COMMON_ROOT, `${directory}.meta`)),
                directory,
            ).toBe(true);
        }
    });

    it('uses only standard first-level directories in existing bundles', () => {
        for (const [bundleName, structure] of Object.entries(EXISTING_BUNDLE_STRUCTURES)) {
            const root = join(process.cwd(), 'assets', 'bundles', bundleName);
            const actual = readdirSync(root, { withFileTypes: true })
                .filter((entry) => entry.isDirectory())
                .map((entry) => entry.name)
                .sort();
            expect(actual, bundleName).toEqual([...structure.directories].sort());
        }
    });

    it('provides Git placeholders for empty standard directories', () => {
        for (const [bundleName, structure] of Object.entries(EXISTING_BUNDLE_STRUCTURES)) {
            for (const directory of structure.emptyDirectories) {
                expect(
                    existsSync(
                        join(process.cwd(), 'assets', 'bundles', bundleName, directory, '.gitkeep'),
                    ),
                    `${bundleName}/${directory}`,
                ).toBe(true);
            }
        }
    });

    it('provides Creator meta files for standard first-level directories', () => {
        for (const [bundleName, structure] of Object.entries(EXISTING_BUNDLE_STRUCTURES)) {
            for (const directory of structure.directories) {
                expect(
                    existsSync(
                        join(process.cwd(), 'assets', 'bundles', bundleName, `${directory}.meta`),
                    ),
                    `${bundleName}/${directory}`,
                ).toBe(true);
            }
        }
    });

    it('keeps config manifests at bundle roots', () => {
        for (const bundleName of ['config-common', 'config-arpg']) {
            expect(
                existsSync(join(process.cwd(), 'assets', 'bundles', bundleName, 'manifest.json')),
                bundleName,
            ).toBe(true);
        }
    });
});
