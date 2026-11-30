import { describe, expect, it } from 'vitest';

import { ViewPoolPolicy } from '../../../assets/scripts/features/arpg/runtime/ViewPoolPolicy';

describe('战斗视图池策略', () => {
    it('同一标识复用视图，不同标识从对象池获取', () => {
        let nextId = 1;
        const released: number[] = [];
        const policy = new ViewPoolPolicy<{ readonly id: number }>({
            acquire: () => {
                const id = nextId;
                nextId += 1;
                return {
                    value: {
                        id,
                    },
                    release: () => {
                        released.push(id);
                    },
                };
            },
        });

        expect(policy.acquire('projectile-1').id).toBe(1);
        expect(policy.acquire('projectile-1').id).toBe(1);
        expect(policy.acquire('projectile-2').id).toBe(2);
        policy.release('projectile-1');

        expect(policy.poolAcquireCount).toBe(2);
        expect(policy.activeCount).toBe(1);
        expect(released).toEqual([1]);
    });
});
