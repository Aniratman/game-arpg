import { spawn } from 'node:child_process';
import { access, readdir, readFile, stat } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';

import { checkBundleBudget } from '../framework/src/bundle/BundleBudget';

interface CocosPaths {
    readonly creator: string;
}

interface BuildOptions {
    readonly projectRoot: string;
    readonly creatorPath: string;
    readonly outputName: string;
}

const projectRoot = resolve(import.meta.dirname, '..', '..');
const verifyOnly = process.argv.includes('--verify-only');

if (verifyOnly) {
    const report = await verifyBuild();
    process.exitCode = report ? 0 : 1;
} else {
    const creatorPath = await resolveCreatorPath();
    const code = await runCreator({
        projectRoot,
        creatorPath,
        outputName: 'wechatgame',
    });
    if (code !== 36) {
        process.stderr.write(`Creator WeChat build failed with exit code ${code}\n`);
        process.exitCode = 1;
    } else {
        process.exitCode = (await verifyBuild()) ? 0 : 1;
    }
}

async function resolveCreatorPath(): Promise<string> {
    const configured = process.env.COCOS_CREATOR_PATH;
    if (configured !== undefined && configured.length > 0) {
        return configured;
    }

    const path = join(projectRoot, 'local', 'cocos-paths.json');
    const content = JSON.parse(await readFile(path, 'utf8')) as CocosPaths;
    if (content.creator.length === 0) {
        throw new Error(`Missing creator path in ${path}`);
    }
    return content.creator;
}

function runCreator(options: BuildOptions): Promise<number> {
    const buildArguments = [
        '--project',
        options.projectRoot,
        '--build',
        'platform=wechatgame;buildPath=project://build;outputName=wechatgame;debug=false;md5Cache=true',
    ];
    return new Promise((resolvePromise, reject) => {
        const child = spawn(options.creatorPath, buildArguments, {
            cwd: options.projectRoot,
            stdio: 'inherit',
            windowsHide: true,
        });
        child.on('error', reject);
        child.on('exit', (code) => {
            resolvePromise(code ?? 1);
        });
    });
}

async function verifyBuild(): Promise<boolean> {
    const buildRoot = join(projectRoot, 'build', 'wechatgame');
    try {
        await access(buildRoot);
    } catch {
        process.stderr.write(`Missing WeChat build: ${buildRoot}\n`);
        return false;
    }

    const policyNames = await loadPolicyNames();
    const sizes = await collectSizes(buildRoot, policyNames);
    const mainBudget = await loadMainBudget();
    const report = checkBundleBudget(
        {
            main: sizes.main,
            subpackages: sizes.subpackages,
            duplicates: [],
        },
        mainBudget,
    );
    process.stdout.write(
        `WeChat bundles: main=${formatBytes(sizes.main)} budget=${formatBytes(mainBudget)} subpackages=${sizes.subpackages.size}\n`,
    );
    for (const issue of report.issues) {
        process.stderr.write(`${issue.code}: ${issue.message}\n`);
    }
    return report.ok;
}

async function loadPolicyNames(): Promise<ReadonlySet<string>> {
    const directory = join(projectRoot, 'configs', 'bundles');
    const files = await readdir(directory);
    const names = new Set<string>();
    for (const file of files) {
        if (!file.endsWith('.json')) {
            continue;
        }
        const data = JSON.parse(await readFile(join(directory, file), 'utf8')) as {
            readonly name?: string;
        };
        if (typeof data.name === 'string') {
            names.add(data.name);
        }
    }
    return names;
}

async function loadMainBudget(): Promise<number> {
    const systems = JSON.parse(
        await readFile(
            join(
                projectRoot,
                'assets',
                'bundles',
                'config-common',
                'tables',
                'shared',
                'config',
                'System.json',
            ),
            'utf8',
        ),
    ) as readonly { readonly id: string; readonly value: string }[];
    const configured = Number(
        systems.find((entry) => entry.id === 'system.main-package-budget')?.value,
    );
    if (!Number.isFinite(configured) || configured <= 0) {
        throw new Error('system.main-package-budget is missing');
    }
    return configured;
}

async function collectSizes(
    root: string,
    policyNames: ReadonlySet<string>,
): Promise<{
    readonly main: number;
    readonly subpackages: ReadonlyMap<string, number>;
}> {
    const subpackages = new Map<string, number>();
    let main = 0;
    const visit = async (directory: string): Promise<void> => {
        const entries = await readdir(directory, {
            withFileTypes: true,
        });
        for (const entry of entries) {
            const path = join(directory, entry.name);
            if (entry.isDirectory()) {
                await visit(path);
                continue;
            }
            if (!entry.isFile()) {
                continue;
            }
            const file = await stat(path);
            const segments = relative(root, path).split(/[\\/]/);
            const policy = segments.find((segment) => policyNames.has(segment));
            if (policy === undefined) {
                main += file.size;
            } else {
                subpackages.set(policy, (subpackages.get(policy) ?? 0) + file.size);
            }
        }
    };
    await visit(root);
    return {
        main,
        subpackages,
    };
}

function formatBytes(bytes: number): string {
    return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}
