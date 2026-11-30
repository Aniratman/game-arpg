import { describe, expect, it } from 'vitest';

import { InputService } from '@framework/modules/input';

describe('输入模块', () => {
    it('弹窗上下文阻塞游戏移动输入', () => {
        const service = new InputService();
        const gameplay = service.pushContext('gameplay', 10);
        const modal = service.pushContext('modal', 100);

        service.setActionValue('move.x', 0.7);
        service.setActionValue('move.y', -0.2);

        expect(service.getSnapshot().actions.get('move')).toEqual({
            x: 0,
            y: 0,
        });

        modal.dispose();
        expect(service.getSnapshot().actions.get('move')).toEqual({
            x: 0.7,
            y: -0.2,
        });
        gameplay.dispose();
    });

    it('上下文释放幂等且最高优先级决定阻塞状态', () => {
        const service = new InputService();
        const gameplay = service.pushContext('gameplay', 10);
        const modal = service.pushContext('modal', 20);

        expect(service.isBlocked('gameplay')).toBe(true);
        modal.dispose();
        modal.dispose();
        expect(service.isBlocked('gameplay')).toBe(false);
        gameplay.dispose();
    });
});
