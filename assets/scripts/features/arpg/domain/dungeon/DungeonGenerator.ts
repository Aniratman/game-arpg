import { SeededRandom } from '../../../../framework/kernel';

import { RoomGraph } from './RoomGraph';
import type { RoomNode, RoomType } from './RoomGraph';

export interface DungeonGenerationInput {
    readonly seed: number;
    readonly floorId: string;
    readonly roomCount: number;
}

/**
 * 生成可复现的房间图。
 *
 * 调用示例：`generateDungeon({ seed: 42, floorId: 'floor-1', roomCount: 7 })`。
 * 注意事项：图使用线性主路径并附带短分支，保证 Boss 可达且不会产生孤岛。
 */
export function generateDungeon(input: DungeonGenerationInput): RoomGraph {
    if (!Number.isInteger(input.roomCount) || input.roomCount < 3) {
        throw new Error('Dungeon requires at least three rooms');
    }

    const random = new SeededRandom(input.seed);
    const nodes: RoomNode[] = [];
    for (let index = 0; index < input.roomCount; index += 1) {
        const type = roomTypeAt(index, input.roomCount, random);
        const id = `${input.floorId}-room-${String(index + 1).padStart(2, '0')}`;
        const connections: string[] = [];
        if (index < input.roomCount - 1) {
            connections.push(`${input.floorId}-room-${String(index + 2).padStart(2, '0')}`);
        }
        if (index + 2 < input.roomCount && index > 0 && random.next() < 0.28) {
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

function roomTypeAt(index: number, roomCount: number, random: SeededRandom): RoomType {
    if (index === 0) {
        return 'start';
    }
    if (index === roomCount - 1) {
        return 'boss';
    }
    if (index === Math.floor(roomCount * 0.45)) {
        return 'treasure';
    }
    if (index >= 2 && random.next() < 0.2) {
        return 'elite';
    }
    return 'combat';
}
