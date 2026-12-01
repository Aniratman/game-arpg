import { requireSystemNumber } from '../content/ContentRequirements';
import type { ArpgEventMap } from '../domain/ArpgEventMap';
import { generateDungeon } from '../domain/dungeon/DungeonGenerator';
import type { RoomGraph, RoomNode } from '../domain/dungeon/RoomGraph';

import { EventBus } from '@framework/kernel';

export class DungeonSystem {
    private graph: RoomGraph | null = null;
    private readonly cleared = new Set<string>();

    public constructor(private readonly events: EventBus<ArpgEventMap>) {}

    public generate(
        seed: number,
        floorId: string,
        roomCount: number,
        system: ReadonlyMap<string, { readonly value: string }>,
    ): RoomGraph {
        this.graph = generateDungeon({
            seed,
            floorId,
            roomCount,
            minRoomCount: requireSystemNumber(system, 'system.dungeon-min-rooms'),
            treasurePositionRatio: requireSystemNumber(
                system,
                'system.dungeon-treasure-position-ratio',
            ),
            eliteChance: requireSystemNumber(system, 'system.dungeon-elite-chance'),
            branchChance: requireSystemNumber(system, 'system.dungeon-branch-chance'),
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
