import { describe, expect, it } from 'vitest';

import { CancelSource } from '@framework/kernel';
import { NavigationService } from '@framework/modules/ui-flow';
import type { NavigationPresenter, UiRoute } from '@framework/modules/ui-flow';

const routes = new Map<string, UiRoute>([
    [
        'MainMenu',
        { key: 'MainMenu', bundle: 'arpg-ui', prefab: 'main-menu', allowDuplicate: false },
    ],
    [
        'Inventory',
        { key: 'Inventory', bundle: 'arpg-ui', prefab: 'inventory', allowDuplicate: false },
    ],
]);

const presenter: NavigationPresenter = {
    showScreen: async () => ({
        ok: true,
        value: undefined,
    }),
    hideScreen: async () => undefined,
};

describe('页面导航', () => {
    it('串行完成页面跳转并正确返回', async () => {
        const navigation = new NavigationService(routes, presenter);
        const token = new CancelSource().token;

        await Promise.all([
            navigation.push('MainMenu', {}, token),
            navigation.push('Inventory', {}, token),
        ]);

        expect(navigation.getScreenStack()).toEqual(['MainMenu', 'Inventory']);
        await navigation.back();
        expect(navigation.getScreenStack()).toEqual(['MainMenu']);
    });

    it('拒绝未知路由', async () => {
        const navigation = new NavigationService(routes, presenter);
        const result = await navigation.push('Missing', {}, new CancelSource().token);

        expect(result.ok).toBe(false);
    });
});
