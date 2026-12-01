import { describe, expect, it } from 'vitest';

import { DungeonSystem } from '../../../assets/scripts/features/arpg/application/DungeonSystem';
import type { ArpgEventMap } from '../../../assets/scripts/features/arpg/domain/ArpgEventMap';
import { generateDungeon } from '../../../assets/scripts/features/arpg/domain/dungeon/DungeonGenerator';

import { EventBus } from '@framework/kernel';

const RULES = {
    minRoomCount: 3,
    treasurePositionRatio: 0.45,
    eliteChance: 0.2,
    branchChance: 0.28,
} as const;
const SYSTEM = new Map([
    ['system.dungeon-min-rooms', { value: String(RULES.minRoomCount) }],
    ['system.dungeon-treasure-position-ratio', { value: String(RULES.treasurePositionRatio) }],
    ['system.dungeon-elite-chance', { value: String(RULES.eliteChance) }],
    ['system.dungeon-branch-chance', { value: String(RULES.branchChance) }],
]);

describe('地牢生成', () => {
    it('同一种子生成相同房间图和类型', () => {
        const first = generateDungeon({
            ...RULES,
            seed: 42,
            floorId: 'floor-1',
            roomCount: 7,
        });
        const second = generateDungeon({
            ...RULES,
            seed: 42,
            floorId: 'floor-1',
            roomCount: 7,
        });

        expect(first.roomIds).toEqual(second.roomIds);
        expect(first.roomTypes).toEqual(second.roomTypes);
    });

    it('Boss 房间始终可从起点到达', () => {
        for (let seed = 1; seed <= 40; seed += 1) {
            const dungeon = generateDungeon({
                ...RULES,
                seed,
                floorId: 'floor-2',
                roomCount: 9,
            });
            expect(dungeon.canReachBoss()).toBe(true);
        }
    });

    it('房间清除状态由系统维护', () => {
        const system = new DungeonSystem(new EventBus<ArpgEventMap>());
        const graph = system.generate(7, 'floor-1', 7, SYSTEM);
        const room = system.enterRoom(graph.startRoomId);

        expect(room.type).toBe('start');
        expect(system.isCleared(room.id)).toBe(false);
        system.markCleared(room.id);
        expect(system.isCleared(room.id)).toBe(true);
    });
});
