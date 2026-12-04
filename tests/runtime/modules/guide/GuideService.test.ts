import { describe, expect, it } from 'vitest';

import { GuideService } from '@framework/guide';
import { InputService } from '@framework/input';

function createGuide() {
    const input = new InputService();
    input.pushContext('gameplay', 10);
    return {
        input,
        guide: new GuideService({
            steps: ['move', 'attack'],
            input,
        }),
    };
}

describe('引导模块', () => {
    it('starts replay with the first step input policy', async () => {
        const guide = new GuideService({
            steps: ['move', 'attack'],
            input: new InputService(),
            shouldBlockGameplay: (step) => step === 'move',
        });
        await guide.start();
        await guide.advance('move');
        expect(guide.isGameplayBlocked()).toBe(false);

        await guide.replay();
        expect(guide.currentStep).toBe('move');
        expect(guide.isGameplayBlocked()).toBe(true);
    });

    it('步骤完成前保持输入阻塞，跳过后恢复', async () => {
        const { input, guide } = createGuide();

        await guide.start();
        expect(guide.isGameplayBlocked()).toBe(true);

        await guide.advance('move');
        expect(guide.isGameplayBlocked()).toBe(true);

        await guide.skip();
        expect(guide.isGameplayBlocked()).toBe(false);
        expect(input.isBlocked('gameplay')).toBe(false);
    });

    it('完成全部步骤后解除阻塞', async () => {
        const { guide } = createGuide();
        await guide.start();
        await guide.advance('move');
        await guide.advance('attack');

        expect(guide.isCompleted()).toBe(true);
        expect(guide.isGameplayBlocked()).toBe(false);
    });
});
