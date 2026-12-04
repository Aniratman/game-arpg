import { afterEach, describe, expect, it } from 'vitest';

import { AppLifecycleService } from '@framework/app-lifecycle';
import { createRuntimePlatformService, selectRuntimePlatform } from '@framework/platform';

describe('runtime platform selection', () => {
    afterEach(() => {
        const scope = globalThis as unknown as {
            wx?: unknown;
            tt?: unknown;
            document?: unknown;
        };
        delete scope.wx;
        delete scope.tt;
        delete scope.document;
    });

    it('maps Cocos runtime platforms to framework adapters', () => {
        expect(selectRuntimePlatform('DESKTOP_BROWSER')).toBe('web');
        expect(selectRuntimePlatform('MOBILE_BROWSER')).toBe('web');
        expect(selectRuntimePlatform('WECHAT_GAME')).toBe('wechat');
        expect(selectRuntimePlatform('WECHAT_MINI_PROGRAM')).toBe('wechat');
        expect(selectRuntimePlatform('BYTEDANCE_MINI_GAME')).toBe('bytedance');
        expect(selectRuntimePlatform('IOS')).toBe('native');
    });

    it('selects ByteDance from runtime platform even when wx is also present', () => {
        const scope = globalThis as unknown as {
            wx?: unknown;
            tt?: unknown;
        };
        scope.wx = {};
        scope.tt = {};

        const service = createRuntimePlatformService(
            new AppLifecycleService(),
            'BYTEDANCE_MINI_GAME',
        );

        expect(service?.kind).toBe('bytedance');
    });

    it('selects Web from browser runtime platforms', () => {
        const scope = globalThis as unknown as {
            document?: unknown;
        };
        scope.document = {
            hidden: false,
            addEventListener: () => undefined,
            removeEventListener: () => undefined,
        };

        const service = createRuntimePlatformService(new AppLifecycleService(), 'DESKTOP_BROWSER');

        expect(service?.kind).toBe('web');
    });
});
