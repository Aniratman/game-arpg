import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { ArpgUiRoutes, UiRouteKeys } from '../../../assets/scripts/features/arpg/ui/UiKeys';

describe('ARPG UI 路由', () => {
    it('注册首版安全路由集合', () => {
        expect(UiRouteKeys).toEqual([
            'MainMenu',
            'Battle',
            'Inventory',
            'Settlement',
            'RewardSelection',
        ]);
        expect(ArpgUiRoutes.size).toBe(UiRouteKeys.length);
        expect(ArpgUiRoutes.get('Battle')?.bundle).toBe('arpg-world');
    });

    it('points every route at an asset bundle prefab', () => {
        for (const route of ArpgUiRoutes.values()) {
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
