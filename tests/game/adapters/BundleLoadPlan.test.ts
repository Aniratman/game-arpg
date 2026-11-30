import { describe, expect, it } from 'vitest';

import { createBundleLoadPlan } from '../../../assets/scripts/project/BundleLoadPlan';

describe('Bundle 加载计划', () => {
    it('先加载共用配置，再加载玩法和 UI 资源', () => {
        const plan = createBundleLoadPlan();
        expect(plan.map((entry) => entry.name)).toEqual([
            'config-common',
            'arpg-common',
            'arpg-ui',
            'arpg-world',
        ]);
        expect(plan[0]?.phase).toBe('boot');
    });
});
