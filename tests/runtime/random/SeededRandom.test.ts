import { describe, expect, it } from 'vitest';

import { RandomStreams, SeededRandom } from '@framework/kernel/random';

describe('确定性随机数', () => {
    it('相同种子生成相同序列', () => {
        const first = new SeededRandom(12345);
        const second = new SeededRandom(12345);

        expect([first.next(), first.next(), first.next()]).toEqual([
            second.next(),
            second.next(),
            second.next(),
        ]);
    });

    it('命名随机流彼此独立且可复现', () => {
        const first = new RandomStreams(99);
        const second = new RandomStreams(99);

        expect(first.fork('combat').next()).toBe(second.fork('combat').next());
        expect(first.fork('loot').next()).not.toBe(first.fork('combat').next());
    });
});
