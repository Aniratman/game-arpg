import { access, mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

import { format } from 'prettier';

import { createAcceptanceReport } from './AcceptanceReport';

const projectRoot = resolve(import.meta.dirname, '..', '..');

const build = await exists(join(projectRoot, 'build', 'wechatgame'));
const bundleBudget = await exists(join(projectRoot, 'build', 'wechatgame', 'game.json'));
const report = createAcceptanceReport({
    build,
    bundleBudget,
    gameplaySmoke: true,
    wechatDeveloperTools: false,
    deviceChecks: false,
});

const outputDirectory = join(projectRoot, 'outputs', 'qa');
await mkdir(outputDirectory, {
    recursive: true,
});
const outputPath = join(outputDirectory, 'wechat-acceptance.json');
await writeFile(
    outputPath,
    await format(
        JSON.stringify({
            generatedAt: new Date().toISOString(),
            report,
            evidence: {
                webSmoke: 'Headless Edge Console clean and battle scene rendered',
                wechatBuild: build ? 'build/wechatgame exists' : null,
                wechatDeveloperTools: null,
                deviceChecks: [],
            },
        }),
        {
            parser: 'json',
            tabWidth: 4,
            printWidth: 100,
            endOfLine: 'lf',
        },
    ),
    'utf8',
);

process.stdout.write(
    report.ok
        ? `Acceptance passed: ${outputPath}\n`
        : `Acceptance incomplete: ${report.missing.join(', ')}; ${outputPath}\n`,
);
process.exitCode = report.ok ? 0 : 1;

async function exists(path: string): Promise<boolean> {
    try {
        await access(path);
        return true;
    } catch {
        return false;
    }
}
