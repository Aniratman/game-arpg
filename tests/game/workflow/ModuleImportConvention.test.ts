import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';

import { describe, expect, it } from 'vitest';

interface ProjectSettings {
    readonly script?: {
        readonly importMap?: string;
    };
}

interface ImportMap {
    readonly imports: Readonly<Record<string, string>>;
}

interface TypeScriptConfig {
    readonly extends?: string;
    readonly compilerOptions?: {
        readonly baseUrl?: string;
        readonly paths?: Readonly<Record<string, readonly string[]>>;
    };
}

interface WorkspaceSettings {
    readonly 'typescript.tsdk'?: string;
    readonly 'typescript.enablePromptUseWorkspaceTsdk'?: boolean;
}

const SOURCE_ROOTS = [
    'assets/scripts',
    'tests',
    'tools/project',
    'tools/framework/src',
    'tools/framework/tests',
] as const;
const SKIPPED_DIRECTORIES = new Set(['node_modules', 'library', 'temp', 'build', 'dist']);
const DB_IMPORT_PATTERN = /(?:from\s+|import\s*\()(['"])db:\/\//;
const FRAMEWORK_DEEP_MODULE_PATTERN = /(?:from\s+|import\s*\()(['"])@framework\/modules\//;
const FRAMEWORK_ALIAS_PATTERN = /@framework\/[A-Za-z0-9-]+/gu;

describe('module import convention', () => {
    it('keeps installed dependencies outside Creator asset roots', () => {
        expect(existsSync(join(process.cwd(), 'assets/scripts/framework/node_modules'))).toBe(
            false,
        );
    });

    it('keeps reusable platform adapters inside framework public entries', () => {
        expect(existsSync(join(process.cwd(), 'assets/scripts/cocos'))).toBe(false);
        expect(existsSync(join(process.cwd(), 'assets/scripts/platform'))).toBe(false);
    });

    it('enables and defines the project import map', async () => {
        const settings = await readJson<ProjectSettings>(
            join(process.cwd(), 'settings/v2/packages/project.json'),
        );
        const importMap = await readJson<ImportMap>(join(process.cwd(), 'import-map.json'));
        const tsconfig = await readJson<TypeScriptConfig>(join(process.cwd(), 'tsconfig.json'));
        const tsconfigTest = await readJson<TypeScriptConfig>(
            join(process.cwd(), 'tsconfig.test.json'),
        );

        expect(tsconfig.extends).toBe('./temp/tsconfig.cocos.json');
        expect(settings.script?.importMap).toBe('project://import-map.json');
        expect(importMap.imports['@framework/kernel']).toBe(
            './assets/scripts/framework/kernel/index.ts',
        );
        expect(importMap.imports['@framework/cocos']).toBe(
            './assets/scripts/framework/adapters/cocos/index.ts',
        );
        expect(importMap.imports['@framework/platform']).toBe(
            './assets/scripts/framework/adapters/platform/index.ts',
        );
        expect(importMap.imports['@framework/web']).toBe(
            './assets/scripts/framework/adapters/platform/web/index.ts',
        );
        expect(importMap.imports['@framework/bytedance']).toBe(
            './assets/scripts/framework/adapters/platform/bytedance/index.ts',
        );
        expect(importMap.imports['@framework/wechat']).toBe(
            './assets/scripts/framework/adapters/platform/wechat/index.ts',
        );
        expect(importMap.imports['@framework/']).toBeUndefined();
        expect(tsconfig.compilerOptions?.paths?.['@framework/kernel']).toEqual([
            './assets/scripts/framework/kernel',
        ]);
        expect(tsconfig.compilerOptions?.paths?.['@framework/cocos']).toEqual([
            './assets/scripts/framework/adapters/cocos',
        ]);
        expect(tsconfig.compilerOptions?.paths?.['@framework/platform']).toEqual([
            './assets/scripts/framework/adapters/platform',
        ]);
        expect(tsconfig.compilerOptions?.paths?.['@framework/web']).toEqual([
            './assets/scripts/framework/adapters/platform/web',
        ]);
        expect(tsconfig.compilerOptions?.paths?.['@framework/bytedance']).toEqual([
            './assets/scripts/framework/adapters/platform/bytedance',
        ]);
        expect(tsconfig.compilerOptions?.paths?.['@framework/wechat']).toEqual([
            './assets/scripts/framework/adapters/platform/wechat',
        ]);
        expect(tsconfig.compilerOptions?.paths?.['@framework/*']).toBeUndefined();
        expect(tsconfigTest.compilerOptions?.paths?.['@framework/*']).toBeUndefined();

        for (const config of [tsconfig, tsconfigTest]) {
            expect(config.compilerOptions?.baseUrl).toBeUndefined();
            for (const targets of Object.values(config.compilerOptions?.paths ?? {})) {
                for (const target of targets) {
                    expect(target.startsWith('./')).toBe(true);
                }
            }
        }

        for (const target of Object.values(importMap.imports)) {
            expect(existsSync(join(process.cwd(), target)), target).toBe(true);
        }
    });

    it('uses the import map instead of db or deep module imports', async () => {
        const importMap = await readJson<ImportMap>(join(process.cwd(), 'import-map.json'));
        for (const sourceRoot of SOURCE_ROOTS) {
            for (const file of await listTypeScriptFiles(join(process.cwd(), sourceRoot))) {
                const content = await readFile(file, 'utf8');
                const displayPath = relative(process.cwd(), file);
                expect(content, displayPath).not.toMatch(DB_IMPORT_PATTERN);
                expect(content, displayPath).not.toMatch(FRAMEWORK_DEEP_MODULE_PATTERN);
                for (const alias of content.match(FRAMEWORK_ALIAS_PATTERN) ?? []) {
                    expect(importMap.imports[alias], `${displayPath}: ${alias}`).toBeDefined();
                }
            }
        }
    });

    it('maps every framework adapter and module public entry', async () => {
        const importMap = await readJson<ImportMap>(join(process.cwd(), 'import-map.json'));
        const tsconfig = await readJson<TypeScriptConfig>(join(process.cwd(), 'tsconfig.json'));
        const entries = [
            ...(await listDirectories(join(process.cwd(), 'assets/scripts/framework/adapters'))),
            ...(await listDirectories(join(process.cwd(), 'assets/scripts/framework/modules'))),
        ];

        for (const entry of entries) {
            const alias = `@framework/${entry}`;
            expect(importMap.imports[alias], alias).toBeDefined();
            expect(tsconfig.compilerOptions?.paths?.[alias], alias).toBeDefined();
        }
    });

    it('uses the workspace TypeScript version in the IDE', async () => {
        const settings = await readJson<WorkspaceSettings>(
            join(process.cwd(), '.vscode/settings.json'),
        );

        expect(settings['typescript.tsdk']).toBe('node_modules/typescript/lib');
        expect(settings['typescript.enablePromptUseWorkspaceTsdk']).toBe(true);
    });
});

async function readJson<T>(path: string): Promise<T> {
    return JSON.parse(await readFile(path, 'utf8')) as T;
}

async function listTypeScriptFiles(directory: string): Promise<readonly string[]> {
    const entries = await readdir(directory, {
        withFileTypes: true,
        recursive: true,
    });
    return entries
        .filter(
            (entry) =>
                entry.isFile() &&
                entry.name.endsWith('.ts') &&
                !entry.parentPath
                    .split(/[\\/]/)
                    .some((segment) => SKIPPED_DIRECTORIES.has(segment)),
        )
        .map((entry) => join(entry.parentPath, entry.name));
}

async function listDirectories(directory: string): Promise<readonly string[]> {
    return (await readdir(directory, { withFileTypes: true }))
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
        .sort((left, right) => left.localeCompare(right));
}
