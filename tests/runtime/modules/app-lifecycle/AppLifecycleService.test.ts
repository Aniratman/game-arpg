import { describe, expect, it } from 'vitest';

import { AppLifecycleService } from '@framework/app-lifecycle';

describe('应用生命周期', () => {
    it('returns to boot until start, and start preserves background', () => {
        const service = new AppLifecycleService();
        const pause = service.acquirePause('startup');
        expect(service.state).toBe('Boot');
        pause.dispose();
        service.enterBackground();
        service.enterForeground();
        expect(service.state).toBe('Boot');
        service.enterBackground();
        service.start();
        expect(service.state).toBe('Background');
        service.enterForeground();
        expect(service.state).toBe('Running');
    });
    it('只有全部暂停令牌释放后才恢复', () => {
        const service = new AppLifecycleService();
        service.start();
        const modal = service.acquirePause('modal');
        const guide = service.acquirePause('guide');

        modal.dispose();
        modal.dispose();
        expect(service.isPaused()).toBe(true);

        guide.dispose();
        expect(service.isPaused()).toBe(false);
    });

    it('后台恢复时保留内部暂停令牌', () => {
        const service = new AppLifecycleService();
        service.start();
        const fix = service.acquirePause('android');

        service.enterBackground();
        expect(service.state).toBe('Background');

        service.enterForeground();
        expect(service.state).toBe('Paused');

        fix.dispose();
        expect(service.state).toBe('Running');
    });
});
