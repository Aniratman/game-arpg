export type RunPhase = 'Created' | 'Running' | 'Ended' | 'Disposed';

export interface RunStateSnapshot {
    readonly runId: string;
    readonly seed: number;
    readonly floorId: string;
    readonly currentRoomId: string | null;
    readonly phase: RunPhase;
    readonly clearedRoomIds: readonly string[];
}

export class RunState {
    private phaseValue: RunPhase = 'Created';
    private floorIdValue: string;
    private currentRoomIdValue: string | null = null;
    private readonly cleared = new Set<string>();

    public constructor(
        public readonly runId: string,
        public readonly seed: number,
        startingFloorId: string,
    ) {
        this.floorIdValue = startingFloorId;
    }

    public get phase(): RunPhase {
        return this.phaseValue;
    }

    public get floorId(): string {
        return this.floorIdValue;
    }

    public get currentRoomId(): string | null {
        return this.currentRoomIdValue;
    }

    public start(roomId: string): void {
        this.requirePhase('Created');
        this.phaseValue = 'Running';
        this.currentRoomIdValue = roomId;
    }

    public enterRoom(roomId: string): void {
        this.requirePhase('Running');
        this.currentRoomIdValue = roomId;
    }

    public markCleared(roomId: string): void {
        this.requirePhase('Running');
        this.cleared.add(roomId);
    }

    public changeFloor(floorId: string): void {
        this.requirePhase('Running');
        this.floorIdValue = floorId;
        this.currentRoomIdValue = null;
    }

    public end(): void {
        this.requirePhase('Running');
        this.phaseValue = 'Ended';
    }

    public dispose(): void {
        if (this.phaseValue === 'Disposed') {
            return;
        }
        this.phaseValue = 'Disposed';
        this.cleared.clear();
    }

    public snapshot(): RunStateSnapshot {
        return {
            runId: this.runId,
            seed: this.seed,
            floorId: this.floorIdValue,
            currentRoomId: this.currentRoomIdValue,
            phase: this.phaseValue,
            clearedRoomIds: Array.from(this.cleared),
        };
    }

    private requirePhase(expected: RunPhase): void {
        if (this.phaseValue !== expected) {
            throw new Error(`Run must be ${expected}, received ${this.phaseValue}`);
        }
    }
}
