import { spawn } from 'node:child_process';
import { readdir, readFile, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';

import { checkBundleBudget, type MiniGameBudget } from '../framework/src/bundle/BundleBudget';
import { collectMiniGameInventory } from '../framework/src/bundle/MiniGameInventory';

const projectRoot = resolve(import.meta.dirname, '..', '..');
const platformArg = process.argv.find((argument) => argument.startsWith('--platform='));
const platform = platformArg?.slice('--platform='.length) ?? 'wechatgame';
if (platform !== 'wechatgame' && platform !== 'bytedance-mini-game') {
    throw new Error(`Unsupported Creator mini-game platform: ${platform}`);
}
const buildRoot = join(projectRoot, 'build', platform);
const verifyOnly = process.argv.includes('--verify-only');

try {
    if (!verifyOnly) {
        const creator = await resolveCreatorPath();
        const previousEntry = await getEntryTimestamp();
        const code = await runCreator(creator, platform);
        if (code !== 36 && code !== 0) {
            throw new Error(`Creator ${platform} build failed with exit code ${code}`);
        }
        const currentEntry = await getEntryTimestamp();
        if (currentEntry === undefined || currentEntry === previousEntry) {
            throw new Error(`Creator did not refresh ${join(buildRoot, 'game.js')}`);
        }
    }
    process.exitCode = (await verifyBuild()) ? 0 : 1;
} catch (error: unknown) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
}

async function readJson(path: string): Promise<unknown> {
    return JSON.parse(await readFile(path, 'utf8'));
}

function readField(data: unknown, key: string): unknown {
    if (typeof data === 'object' && data !== null && key in data) {
        return (data as Record<string, unknown>)[key];
    }
    return undefined;
}

function readBytes(value: unknown, name: string): number {
    const bytes = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
    if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) {
        throw new Error(`Missing or invalid byte limit: ${name}`);
    }
    return bytes;
}

async function resolveCreatorPath(): Promise<string> {
    const configured = process.env.COCOS_CREATOR_PATH;
    if (configured !== undefined && configured.length > 0) {
        return configured;
    }
    const path = join(projectRoot, 'local', 'cocos-paths.json');
    const creator = readField(await readJson(path), 'creator');
    if (typeof creator !== 'string' || creator.length === 0) {
        throw new Error(`Missing creator path in ${path}`);
    }
    return creator;
}

function runCreator(creator: string, platformName: string): Promise<number> {
    return new Promise((resolvePromise, reject) => {
        const child = spawn(
            creator,
            [
                '--project',
                projectRoot,
                '--build',
                `platform=${platformName};buildPath=project://build;outputName=${platformName};debug=false;md5Cache=true`,
            ],
            { cwd: projectRoot, stdio: 'inherit', windowsHide: true },
        );
        child.on('error', reject);
        child.on('close', (code) => resolvePromise(code ?? 1));
    });
}

async function getEntryTimestamp(): Promise<number | undefined> {
    try {
        return (await stat(join(buildRoot, 'game.js'))).mtimeMs;
    } catch (error: unknown) {
        if (readField(error, 'code') === 'ENOENT') {
            return undefined;
        }
        throw error;
    }
}

async function loadBudget(): Promise<MiniGameBudget> {
    const directory = join(projectRoot, 'configs');
    const config = readField(await readJson(join(directory, 'mini-game-budgets.json')), platform);
    const policies = join(directory, 'bundles');
    const subpackages = new Map<string, number>();
    for (const file of await readdir(policies)) {
        if (file.endsWith('.json')) {
            const policy = await readJson(join(policies, file));
            const name = readField(policy, 'name');
            if (typeof name === 'string') {
                subpackages.set(name, readBytes(readField(policy, 'budgetBytes'), file));
            }
        }
    }
    return {
        main:
            platform === 'wechatgame'
                ? await loadWechatMainBudget()
                : readBytes(readField(config, 'mainBytes'), 'mainBytes'),
        subpackage: readBytes(readField(config, 'subpackageBytes'), 'subpackageBytes'),
        total: readBytes(readField(config, 'totalBytes'), 'totalBytes'),
        subpackages,
    };
}

async function loadWechatMainBudget(): Promise<number> {
    const path = join(
        projectRoot,
        'assets',
        'bundles',
        'config-common',
        'tables',
        'shared',
        'config',
        'System.json',
    );
    const systems = await readJson(path);
    const id = 'system.main-package-budget';
    const entry: unknown = Array.isArray(systems)
        ? systems.find((value: unknown) => readField(value, 'id') === id)
        : undefined;
    return readBytes(readField(entry, 'value'), id);
}

async function verifyBuild(): Promise<boolean> {
    if ((await getEntryTimestamp()) === undefined) {
        throw new Error(`Missing ${platform} build entry: ${join(buildRoot, 'game.js')}`);
    }
    const inventory = await collectMiniGameInventory(buildRoot);
    const budget = await loadBudget();
    const report = checkBundleBudget(inventory, budget);
    let total = inventory.main;
    process.stdout.write(`${platform} main: ${inventory.main}/${budget.main} bytes\n`);
    for (const [name, bytes] of inventory.subpackages) {
        total += bytes;
        const limit = Math.min(
            budget.subpackage,
            budget.subpackages?.get(name) ?? budget.subpackage,
        );
        process.stdout.write(`${platform} subpackage ${name}: ${bytes}/${limit} bytes\n`);
    }
    process.stdout.write(`${platform} total: ${total}/${budget.total} bytes\n`);
    for (const issue of report.issues) {
        process.stderr.write(`${issue.code}: ${issue.message}\n`);
    }
    return report.ok;
}
