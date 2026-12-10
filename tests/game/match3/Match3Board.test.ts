import { describe, expect, it } from 'vitest';

import { Match3Board } from '../../../assets/scripts/features/match3/domain/Match3Board';

import { RandomStreams } from '@framework/kernel';

const rules = { columns: 6, rows: 6, colors: 5, moves: 4, pointsPerTile: 10 };

describe('Match3 framework validation', () => {
    it('creates a deterministic playable board and spends moves only on matching swaps', () => {
        const board = new Match3Board(rules, new RandomStreams(42).fork('match3'));
        const copy = new Match3Board(rules, new RandomStreams(42).fork('match3'));
        expect(board.tiles).toEqual(copy.tiles);
        expect(board.swap(0, rules.columns + 1)).toBe(false);
        expect(board.remaining).toBe(rules.moves);
        for (let move = 0; move < rules.moves; move += 1) {
            const legal = board.findMove();
            expect(legal).toBeDefined();
            if (legal === undefined) {
                throw new Error('Board has no legal move');
            }
            expect(board.swap(...legal)).toBe(true);
        }
        expect(board.remaining).toBe(0);
        expect(board.score).toBeGreaterThanOrEqual(rules.moves * 3 * rules.pointsPerTile);
        expect(board.swap(0, 1)).toBe(false);
    });
});
