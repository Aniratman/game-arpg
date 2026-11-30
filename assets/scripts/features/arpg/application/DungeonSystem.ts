import { EventBus } from '../../../framework/kernel';
import { generateDungeon } from '../domain/dungeon/DungeonGenerator';
import type { RoomGraph, RoomNode } from '../domain/dungeon/RoomGraph';

interface DungeonEvents extends Record<string, object> {
    'dungeon:room-entered': {
        readonly floorId: string;
        readonly roomId: string;
    };
    'dungeon:room-cleared': {
        readonly floorId: string;
        readonly roomId: string;
    };
}

export class DungeonSystem {
    private graph: RoomGraph | null = null;
    private readonly cleared = new Set<string>();
    private readonly events = new EventBus<DungeonEvents>();

    public generate(seed: number, floorId: string, roomCount: number): RoomGraph {
        this.graph = generateDungeon({
            seed,
            floorId,
            roomCount,
        });
        this.cleared.clear();
        return this.graph;
    }

    public enterRoom(roomId: string): RoomNode {
        const room = this.requireGraph().get(roomId);
        if (room === null) {
            throw new Error(`Unknown room: ${roomId}`);
        }
        this.events.emit('dungeon:room-entered', {
            floorId: this.requireGraph().floorId,
            roomId,
        });
        return room;
    }

    public markCleared(roomId: string): void {
        const graph = this.requireGraph();
        if (graph.get(roomId) === null) {
            throw new Error(`Unknown room: ${roomId}`);
        }
        this.cleared.add(roomId);
        this.events.emit('dungeon:room-cleared', {
            floorId: graph.floorId,
            roomId,
        });
    }

    public isCleared(roomId: string): boolean {
        return this.cleared.has(roomId);
    }

    public get graphSnapshot(): RoomGraph {
        return this.requireGraph();
    }

    private requireGraph(): RoomGraph {
        if (this.graph === null) {
            throw new Error('Dungeon has not been generated');
        }
        return this.graph;
    }
}
