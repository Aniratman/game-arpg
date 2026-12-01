import { describe, expect, it } from 'vitest';

import { generateDungeon } from '../../../assets/scripts/features/arpg/domain/dungeon/DungeonGenerator';

const RULES = {
    minRoomCount: 3,
    treasurePositionRatio: 0.45,
    eliteChance: 0.2,
    branchChance: 0.28,
} as const;

describe('dungeon generation rules', () => {
    it('uses caller-provided branch probability', () => {
        const withoutBranches = generateDungeon({
            ...RULES,
            seed: 7,
            floorId: 'floor-1',
            roomCount: 7,
            branchChance: 0,
        });
        const forcedBranches = generateDungeon({
            ...RULES,
            seed: 7,
            floorId: 'floor-1',
            roomCount: 7,
            branchChance: 1,
        });

        expect(hasBranch(withoutBranches)).toBe(false);
        expect(hasBranch(forcedBranches)).toBe(true);
    });

    it('uses caller-provided minimum room count', () => {
        expect(() =>
            generateDungeon({
                ...RULES,
                seed: 1,
                floorId: 'floor-1',
                roomCount: 2,
                minRoomCount: 3,
            }),
        ).toThrow();
    });
});

function hasBranch(graph: ReturnType<typeof generateDungeon>): boolean {
    return graph.roomIds.some((id) => (graph.get(id)?.connections.length ?? 0) > 1);
}
