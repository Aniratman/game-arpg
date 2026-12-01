import { describe, expect, it } from 'vitest';

import { FixedStepScheduler } from '@framework/kernel';

describe('fixed step scheduler', () => {
    it('ticks every registered tickable for each fixed step', () => {
        const ticks: number[] = [];
        const afterSteps: number[] = [];
        const scheduler = new FixedStepScheduler({
            stepSeconds: 0.1,
            maxCatchUpSteps: 3,
            afterStep: () => afterSteps.push(afterSteps.length + 1),
        });
        const subscription = scheduler.schedule({
            tick: (deltaSeconds) => ticks.push(deltaSeconds),
        });

        expect(scheduler.advance(0.25)).toBe(2);
        expect(ticks).toEqual([0.1, 0.1]);
        expect(afterSteps).toEqual([1, 2]);

        subscription.dispose();
        expect(scheduler.advance(0.1)).toBe(1);
        expect(ticks).toEqual([0.1, 0.1]);
    });
});
