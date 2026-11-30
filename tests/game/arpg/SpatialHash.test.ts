import { describe, expect, it } from 'vitest';

import { SpatialHash } from '../../../assets/scripts/features/arpg/domain/combat/SpatialHash';

describe('空间索引', () => {
    it('只返回精确半径内且顺序稳定的对象', () => {
        const hash = new SpatialHash(32);
        hash.insert({ id: 'b', x: 5, y: 0, radius: 2 });
        hash.insert({ id: 'a', x: 3, y: 0, radius: 2 });
        hash.insert({ id: 'far', x: 100, y: 100, radius: 2 });

        expect(hash.query(0, 0, 6).map((entry) => entry.id)).toEqual(['a', 'b']);
    });
});
