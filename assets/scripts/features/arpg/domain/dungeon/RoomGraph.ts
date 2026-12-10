export type RoomType = 'start' | 'combat' | 'elite' | 'treasure' | 'boss';

export interface RoomNode {
    readonly id: string;
    readonly type: RoomType;
    readonly depth: number;
    readonly connections: readonly string[];
}

export class RoomGraph {
    private readonly rooms: ReadonlyMap<string, RoomNode>;

    public constructor(
        public readonly floorId: string,
        public readonly seed: number,
        nodes: readonly RoomNode[],
    ) {
        this.rooms = new Map(nodes.map((node) => [node.id, node]));
        if (this.rooms.size !== nodes.length) {
            throw new Error(`Duplicate room id in ${floorId}`);
        }
    }

    public get roomIds(): readonly string[] {
        return Array.from(this.rooms.keys());
    }

    public get roomTypes(): readonly RoomType[] {
        return Array.from(this.rooms.values()).map((room) => room.type);
    }

    public get(id: string): RoomNode | null {
        return this.rooms.get(id) ?? null;
    }

    public get startRoomId(): string {
        const room = Array.from(this.rooms.values()).find(
            (candidate) => candidate.type === 'start',
        );
        if (room === undefined) {
            throw new Error(`Floor ${this.floorId} has no start room`);
        }
        return room.id;
    }

    public get bossRoomId(): string {
        const room = Array.from(this.rooms.values()).find((candidate) => candidate.type === 'boss');
        if (room === undefined) {
            throw new Error(`Floor ${this.floorId} has no boss room`);
        }
        return room.id;
    }

    public canReachBoss(): boolean {
        const queue = [this.startRoomId];
        const visited = new Set<string>();
        while (queue.length > 0) {
            const id = queue.shift();
            if (id === undefined || visited.has(id)) {
                continue;
            }
            if (id === this.bossRoomId) {
                return true;
            }
            visited.add(id);
            queue.push(...(this.rooms.get(id)?.connections ?? []));
        }
        return false;
    }
}
