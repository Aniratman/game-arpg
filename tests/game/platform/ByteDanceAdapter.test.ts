import { describe, expect, it, vi } from 'vitest';

import { AppLifecycleService } from '@framework/app-lifecycle';
import {
    ByteDanceLifecycleAdapter,
    ByteDanceMemoryAdapter,
    ByteDanceSafeArea,
    type ByteDanceApi,
    type ByteDanceMemoryWarning,
} from '@framework/bytedance';

function createApi(): {
    readonly api: ByteDanceApi;
    readonly hide: () => void;
    readonly show: () => void;
    readonly warn: (warning: ByteDanceMemoryWarning) => void;
} {
    let hideListener: (() => void) | null = null;
    let showListener: (() => void) | null = null;
    let warningListener: ((warning: ByteDanceMemoryWarning) => void) | null = null;
    const api: ByteDanceApi = {
        onHide: (listener) => {
            hideListener = listener;
        },
        onShow: (listener) => {
            showListener = listener;
        },
        onMemoryWarning: (listener) => {
            warningListener = listener;
        },
        getSystemInfoSync: () => ({
            windowWidth: 400,
            windowHeight: 800,
            safeArea: {
                top: 24,
                right: 400,
                bottom: 776,
                left: 0,
                width: 400,
                height: 752,
            },
        }),
    };

    return {
        api,
        hide: () => hideListener?.(),
        show: () => showListener?.(),
        warn: (warning) => warningListener?.(warning),
    };
}

describe('ByteDance platform adapter', () => {
    it('maps hide/show into application lifecycle', () => {
        const fixture = createApi();
        const lifecycle = new AppLifecycleService();
        const adapter = new ByteDanceLifecycleAdapter(fixture.api, lifecycle);

        lifecycle.start();
        adapter.attach();
        fixture.hide();
        expect(lifecycle.state).toBe('Background');
        fixture.show();
        expect(lifecycle.state).toBe('Running');
    });

    it('broadcasts memory warnings', () => {
        const fixture = createApi();
        const memory = new ByteDanceMemoryAdapter(fixture.api);
        const listener = vi.fn();
        memory.attach();
        memory.observe(listener);

        fixture.warn({ level: 10 });

        expect(listener).toHaveBeenCalledWith(10);
        expect(memory.lastWarningLevel).toBe(10);
    });

    it('converts safe area into viewport insets', () => {
        const safeArea = new ByteDanceSafeArea(createApi().api);

        expect(safeArea.getInsets()).toEqual({
            top: 24,
            right: 0,
            bottom: 24,
            left: 0,
        });
    });
});
