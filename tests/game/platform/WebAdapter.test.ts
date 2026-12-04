import { describe, expect, it } from 'vitest';

import { AppLifecycleService } from '@framework/app-lifecycle';
import { WebPlatformService, type WebDocument } from '@framework/web';

function createDocument(): {
    readonly document: WebDocument;
    readonly setHidden: (hidden: boolean) => void;
} {
    let listener: (() => void) | null = null;
    let hidden = false;
    return {
        document: {
            get hidden() {
                return hidden;
            },
            addEventListener: (_type, next) => {
                listener = next;
            },
            removeEventListener: (_type, next) => {
                if (listener === next) {
                    listener = null;
                }
            },
        },
        setHidden: (next) => {
            hidden = next;
            listener?.();
        },
    };
}

describe('Web platform adapter', () => {
    it('maps browser visibility into application lifecycle', () => {
        const fixture = createDocument();
        const lifecycle = new AppLifecycleService();
        const service = WebPlatformService.create(lifecycle, fixture.document);

        lifecycle.start();
        service.start();
        fixture.setHidden(true);
        expect(lifecycle.state).toBe('Background');
        fixture.setHidden(false);
        expect(lifecycle.state).toBe('Running');
        service.stop();
    });
});
