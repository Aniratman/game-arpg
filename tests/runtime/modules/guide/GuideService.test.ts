import { describe, expect, it } from 'vitest';

import { GuideService } from '@framework/guide';
import { InputService } from '@framework/input';

it('disposes immediately and invalidates advances waiting on a presenter', async () => {
    let finishHide: () => void = () => undefined;
    const hidden = new Promise<void>((resolve) => {
        finishHide = resolve;
    });
    let startHide: () => void = () => undefined;
    const hiding = new Promise<void>((resolve) => {
        startHide = resolve;
    });
    const shown: string[] = [];
    const guide = new GuideService({
        steps: ['first', 'second'],
        input: new InputService(),
        presenter: {
            showStep: async (step) => {
                shown.push(step);
            },
            hideStep: () => {
                startHide();
                return hidden;
            },
        },
    });
    await guide.start();
    const advance = guide.advance('first');
    await hiding;
    const dispose = guide.dispose();
    expect(guide.isGameplayBlocked()).toBe(false);
    await dispose;
    expect(await advance).toBe(false);
    finishHide();
    expect(await guide.advance('second')).toBe(false);
    expect(shown).toEqual(['first']);
});

it('advances a pending step exactly once when it is requested twice', async () => {
    let finishHide: () => void = () => undefined;
    const hidden = new Promise<void>((resolve) => {
        finishHide = resolve;
    });
    const guide = new GuideService({
        steps: ['first', 'second', 'third'],
        input: new InputService(),
        presenter: { showStep: async () => undefined, hideStep: () => hidden },
    });
    await guide.start();
    const first = guide.advance('first');
    const duplicate = guide.advance('first');
    finishHide();

    await expect(Promise.all([first, duplicate])).resolves.toEqual([true, false]);
    expect(guide.currentStep).toBe('second');
});

it('switches permitted actions between two blocking steps', async () => {
    const input = new InputService();
    const guide = new GuideService({
        input,
        steps: ['move', 'attack'],
        allowedActions: (step) => [step],
    });
    input.setActionValue('move', true);
    input.setActionValue('attack', true);
    await guide.start();
    expect(input.getSnapshot().get('move', false)).toBe(true);
    expect(input.getSnapshot().get('attack', false)).toBe(false);

    await guide.advance('move');
    expect(input.getSnapshot().get('move', false)).toBe(false);
    expect(input.getSnapshot().get('attack', false)).toBe(true);
});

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
