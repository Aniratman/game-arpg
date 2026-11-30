import { describe, expect, it, vi } from 'vitest';

import { AppLifecycleService } from '../../../assets/scripts/framework/modules/app-lifecycle';
import type { WechatApi, WechatMemoryWarning } from '../../../assets/scripts/platform/WechatApi';
import { WechatLifecycleAdapter } from '../../../assets/scripts/platform/WechatLifecycleAdapter';
import { WechatMemoryAdapter } from '../../../assets/scripts/platform/WechatMemoryAdapter';
import { WechatSafeArea } from '../../../assets/scripts/platform/WechatSafeArea';

function createApi(): {
    readonly api: WechatApi;
    readonly hide: () => void;
    readonly show: () => void;
    readonly warn: (warning: WechatMemoryWarning) => void;
} {
    let hideListener: (() => void) | null = null;
    let showListener: (() => void) | null = null;
    let warningListener: ((warning: WechatMemoryWarning) => void) | null = null;
    const api: WechatApi = {
        onHide: (listener) => {
            hideListener = listener;
        },
        onShow: (listener) => {
            showListener = listener;
        },
        onMemoryWarning: (listener) => {
            warningListener = listener;
        },
        getWindowInfo: () => ({
            windowWidth: 400,
            windowHeight: 800,
            safeArea: {
                top: 20,
                right: 400,
                bottom: 780,
                left: 0,
                width: 400,
                height: 760,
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

describe('微信平台适配', () => {
    it('将微信 hide/show 转换为应用生命周期', () => {
        const fixture = createApi();
        const lifecycle = new AppLifecycleService();
        const adapter = new WechatLifecycleAdapter(fixture.api, lifecycle);

        lifecycle.start();
        adapter.attach();
        fixture.hide();
        expect(lifecycle.state).toBe('Background');
        fixture.show();
        expect(lifecycle.state).toBe('Running');
    });

    it('广播内存告警并保留最高等级', () => {
        const fixture = createApi();
        const memory = new WechatMemoryAdapter(fixture.api);
        const listener = vi.fn();
        memory.attach();
        memory.observe(listener);

        fixture.warn({ level: 5 });
        fixture.warn({ level: 10 });
        fixture.warn({ level: 5 });

        expect(listener).toHaveBeenLastCalledWith(5);
        expect(memory.lastWarningLevel).toBe(10);
    });

    it('将微信安全区转换为方向内边距', () => {
        const fixture = createApi();
        const safeArea = new WechatSafeArea(fixture.api);

        expect(safeArea.getInsets()).toEqual({
            top: 20,
            right: 0,
            bottom: 20,
            left: 0,
        });
    });
});
