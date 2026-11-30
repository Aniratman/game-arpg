import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

describe('AI 指令同步', () => {
    it('三个工具入口包含相同的关键约束', async () => {
        const files = ['AGENTS.md', 'CLAUDE.md', '.cursor/rules/ProjectRules.mdc'];
        const contents = await Promise.all(
            files.map((path) => readFile(join(process.cwd(), path), 'utf8')),
        );

        for (const content of contents) {
            expect(content).toContain('禁止 any');
            expect(content).toContain('4 个空格');
            expect(content).toContain('ESLint');
            expect(content).toContain('npm run lint');
            expect(content).toContain('import map');
            expect(content).toContain('Excel 是唯一玩法数据源');
            expect(content).toContain('只依赖公开端口');
        }
    });
});
