import { describe, expect, it } from 'vitest';

import { LoadingService } from '@framework/ui-flow';

describe('loading service', () => {
    it('tracks progress for a route-bound loading operation', () => {
        const loading = new LoadingService();

        expect(loading.start('load-1', 'Battle').ok).toBe(true);
        expect(loading.update('load-1', 0.4).ok).toBe(true);
        expect(loading.complete('load-1').ok).toBe(true);

        expect(loading.snapshot).toEqual({
            id: 'load-1',
            routeKey: 'Battle',
            progress: 1,
            state: 'Completed',
        });
    });

    it('rejects invalid progress and supports failure and cancellation', () => {
        const loading = new LoadingService();
        loading.start('load-1', 'Battle');

        expect(loading.update('load-1', -0.1).ok).toBe(false);
        expect(loading.update('unknown', 0.5).ok).toBe(false);
        expect(loading.fail('load-1', 'bundle-load-error', 'Bundle failed').ok).toBe(true);
        expect(loading.snapshot?.state).toBe('Failed');
        expect(loading.snapshot?.error).toEqual({
            code: 'bundle-load-error',
            message: 'Bundle failed',
        });

        expect(loading.start('load-2', 'Inventory').ok).toBe(true);
        expect(loading.cancel('load-2').ok).toBe(true);
        expect(loading.snapshot?.state).toBe('Cancelled');
    });
});
