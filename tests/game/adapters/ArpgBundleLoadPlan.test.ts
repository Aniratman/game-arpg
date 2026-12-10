import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { createArpgBundleLoadPlan } from '../../../assets/scripts/features/arpg/composition/ArpgBundleLoadPlan';

interface DirectoryMeta {
    readonly userData?: {
        readonly isBundle?: boolean;
        readonly bundleName?: string;
    };
}

describe('Bundle 加载计划', () => {
    it('先加载共用配置，再加载玩法和 UI 资源', () => {
        const plan = createArpgBundleLoadPlan();
        expect(plan.map((entry) => entry.name)).toEqual([
            'config-common',
            'config-arpg',
            'arpg-common',
            'arpg-ui',
            'arpg-world',
        ]);
        expect(plan[0]?.phase).toBe('boot');
    });

    it('计划中的 Bundle 必须存在真实目录和 Bundle 元数据', () => {
        for (const entry of createArpgBundleLoadPlan()) {
            const root = join(process.cwd(), 'assets', 'bundles', entry.name);
            expect(existsSync(root), entry.name).toBe(true);

            const meta = JSON.parse(readFileSync(`${root}.meta`, 'utf8')) as DirectoryMeta;
            expect(meta.userData?.isBundle, entry.name).toBe(true);
            expect(meta.userData?.bundleName, entry.name).toBe(entry.name);
        }
    });
});
