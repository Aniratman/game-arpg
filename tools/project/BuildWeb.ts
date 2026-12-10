import { spawn } from 'node:child_process';
import { access, readFile, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';

import { readStartScene } from './StartScene';

interface CocosPaths {
    readonly creator: string;
}

const projectRoot = resolve(import.meta.dirname, '..', '..');
const outputRoot = join(projectRoot, 'build', 'web-desktop');
const startedAt = Date.now();
const creatorPath = await resolveCreatorPath();
const exitCode = await runCreator(creatorPath, await readStartScene(projectRoot));

if (exitCode !== 36 && exitCode !== 0) {
    process.stderr.write(`Creator Web build failed with exit code ${exitCode}\n`);
    process.exitCode = 1;
} else if (await hasFreshOutput()) {
    process.stdout.write(`Web build ready: ${outputRoot}\n`);
} else {
    process.stderr.write(`Web build output was not refreshed: ${outputRoot}\n`);
    process.exitCode = 1;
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

function runCreator(creator: string, startScene: string): Promise<number> {
    return new Promise((resolvePromise, reject) => {
        const child = spawn(
            creator,
            [
                '--project',
                projectRoot,
                '--build',
                `platform=web-desktop;buildPath=project://build;outputName=web-desktop;debug=false;md5Cache=false;startScene=${startScene}`,
            ],
            {
                cwd: projectRoot,
                stdio: 'inherit',
                windowsHide: true,
            },
        );
        child.on('error', reject);
        child.on('exit', (code) => {
            resolvePromise(code ?? 1);
        });
    });
}

async function hasFreshOutput(): Promise<boolean> {
    try {
        await access(join(outputRoot, 'index.html'));
        const application = await stat(join(outputRoot, 'application.js'));
        return application.mtimeMs >= startedAt;
    } catch {
        return false;
    }
}
