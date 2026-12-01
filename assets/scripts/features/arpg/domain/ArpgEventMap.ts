export interface ArpgEventMap extends Record<string, object> {
    'spawn:room-populated': {
        readonly roomId: string;
        readonly count: number;
    };
    'spawn:room-cleared': {
        readonly roomId: string;
    };
    'skill:cast': {
        readonly skillId: string;
        readonly casterId: string;
        readonly targetId: string;
        readonly at: number;
    };
    'run:started': {
        readonly runId: string;
        readonly seed: number;
        readonly floorId: string;
    };
    'run:ended': {
        readonly runId: string;
        readonly clearedRoomCount: number;
    };
    'dungeon:room-entered': {
        readonly floorId: string;
        readonly roomId: string;
    };
    'dungeon:room-cleared': {
        readonly floorId: string;
        readonly roomId: string;
    };
    'dungeon:floor-cleared': {
        readonly floorId: string;
    };
    'equipment:equipped': {
        readonly equipmentId: string;
    };
    'entity:damaged': {
        readonly sourceId: string;
        readonly targetId: string;
        readonly amount: number;
        readonly remainingHealth: number;
    };
    'entity:died': {
        readonly entityId: string;
        readonly sourceId: string;
    };
    'enemy:defeated': {
        readonly enemyId: string;
    };
}
