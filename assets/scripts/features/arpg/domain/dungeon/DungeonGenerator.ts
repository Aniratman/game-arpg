import { RoomGraph } from './RoomGraph';
import type { RoomNode, RoomType } from './RoomGraph';

import { SeededRandom } from '@framework/kernel';

export interface DungeonGenerationInput {
    readonly seed: number;
    readonly floorId: string;
    readonly roomCount: number;
    readonly minRoomCount: number;
    readonly treasurePositionRatio: number;
    readonly eliteChance: number;
    readonly branchChance: number;
}

/**
 * 生成可复现的房间图。
 *
 * 调用示例：`generateDungeon({ seed: 42, floorId: 'floor-1', roomCount: 7 })`。
 * 注意事项：图使用线性主路径并附带短分支，保证 Boss 可达且不会产生孤岛。
 */
export function generateDungeon(input: DungeonGenerationInput): RoomGraph {
    if (!Number.isInteger(input.roomCount) || input.roomCount < input.minRoomCount) {
        throw new Error(`Dungeon requires at least ${input.minRoomCount} rooms`);
    }

    const random = new SeededRandom(input.seed);
    const nodes: RoomNode[] = [];
    for (let index = 0; index < input.roomCount; index += 1) {
        const type = roomTypeAt(index, input, random);
        const id = `${input.floorId}-room-${String(index + 1).padStart(2, '0')}`;
        const connections: string[] = [];
        if (index < input.roomCount - 1) {
            connections.push(`${input.floorId}-room-${String(index + 2).padStart(2, '0')}`);
        }
        if (index + 2 < input.roomCount && index > 0 && random.next() < input.branchChance) {
            connections.push(`${input.floorId}-room-${String(index + 3).padStart(2, '0')}`);
        }
        nodes.push({
            id,
            type,
            depth: index,
            connections,
        });
    }

    return new RoomGraph(input.floorId, input.seed, nodes);
}

function roomTypeAt(index: number, input: DungeonGenerationInput, random: SeededRandom): RoomType {
    if (index === 0) {
        return 'start';
    }
    if (index === input.roomCount - 1) {
        return 'boss';
    }
    if (index === Math.floor(input.roomCount * input.treasurePositionRatio)) {
        return 'treasure';
    }
    if (index >= 2 && random.next() < input.eliteChance) {
        return 'elite';
    }
    return 'combat';
}
