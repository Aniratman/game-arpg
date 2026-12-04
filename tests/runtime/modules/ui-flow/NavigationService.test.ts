import { describe, expect, it } from 'vitest';

import { CancelSource } from '@framework/kernel';
import { NavigationService } from '@framework/ui-flow';
import type { NavigationPresenter, UiRoute } from '@framework/ui-flow';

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

    it('checks duplicates after earlier requests commit', async () => {
        const navigation = new NavigationService(routes, presenter);
        const token = new CancelSource().token;

        const [first, duplicate] = await Promise.all([
            navigation.push('MainMenu', {}, token),
            navigation.push('MainMenu', {}, token),
        ]);

        expect(first.ok).toBe(true);
        expect(duplicate).toMatchObject({ ok: false, error: { code: 'duplicate-screen' } });
        expect(navigation.getScreenStack()).toEqual(['MainMenu']);
    });

    it('processes back after a pending push and keeps the stack if hiding fails', async () => {
        const hideError = new Error('hide failed');
        const navigation = new NavigationService(routes, {
            ...presenter,
            hideScreen: async () => {
                throw hideError;
            },
        });
        const token = new CancelSource().token;
        await navigation.push('MainMenu', {}, token);

        const open = navigation.push('Inventory', {}, token);
        const back = navigation.back();
        await open;
        expect(await back).toMatchObject({ ok: false, error: { code: 'ui-hide-error' } });
        expect(navigation.getScreenStack()).toEqual(['MainMenu', 'Inventory']);
    });

    it('does not commit a page cancelled during presentation', async () => {
        const source = new CancelSource();
        const hidden: string[] = [];
        const navigation = new NavigationService(routes, {
            showScreen: async () => {
                source.cancel();
                return { ok: true, value: undefined };
            },
            hideScreen: async (route) => {
                hidden.push(route.key);
            },
        });

        const result = await navigation.push('MainMenu', {}, source.token);

        expect(result).toMatchObject({ ok: false, error: { code: 'ui-navigation-cancelled' } });
        expect(navigation.getScreenStack()).toEqual([]);
        expect(hidden).toEqual(['MainMenu']);
    });
});
