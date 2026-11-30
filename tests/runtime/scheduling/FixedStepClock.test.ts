import { describe, expect, it } from 'vitest';

import { FixedStepClock } from '@framework/kernel/scheduling';

describe('固定步长时钟', () => {
    it('单帧最多推进三个逻辑步', () => {
        const clock = new FixedStepClock({
            stepSeconds: 1 / 60,
            maxCatchUpSteps: 3,
        });

        expect(clock.advance(1)).toBe(3);
    });

    it('不足一个逻辑步时累计到下一帧', () => {
        const clock = new FixedStepClock({
            stepSeconds: 0.1,
            maxCatchUpSteps: 3,
        });

        expect(clock.advance(0.06)).toBe(0);
        expect(clock.advance(0.06)).toBe(1);
    });
});
