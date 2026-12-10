import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import type { UiRoute } from '@framework/ui-flow';

const routes = JSON.parse(
    readFileSync('assets/bundles/config-arpg/tables/arpg/ui/UiRoute.json', 'utf8'),
) as readonly UiRoute[];

describe('ARPG UI 路由', () => {
    it('注册首版安全路由集合', () => {
        expect(routes.map(({ key }) => key)).toEqual([
            'MainMenu',
            'Battle',
            'Inventory',
            'Settlement',
            'RewardSelection',
        ]);
        expect(routes.find(({ key }) => key === 'Battle')?.bundle).toBe('arpg-world');
    });

    it('points every route at an asset bundle prefab', () => {
        for (const route of routes) {
            const path = join(
                process.cwd(),
                'assets',
                'bundles',
                route.bundle,
                `${route.prefab}.prefab`,
            );
            expect(existsSync(path), `${route.key} prefab must exist at ${path}`).toBe(true);
        }
    });
});
