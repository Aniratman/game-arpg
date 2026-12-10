import { RunState } from './RunState';
import type { RunStateSnapshot } from './RunState';

export interface RunCoordinatorOptions {
    readonly runId: string;
    readonly seed: number;
    readonly startingFloorId: string;
    readonly startingRoomId: string;
}

export class RunCoordinator {
    private readonly state: RunState;

    public constructor(options: RunCoordinatorOptions) {
        this.state = new RunState(options.runId, options.seed, options.startingFloorId);
        this.state.start(options.startingRoomId);
    }

    public completeRoom(roomId: string): void {
        this.state.markCleared(roomId);
    }

    public enterRoom(roomId: string): void {
        this.state.enterRoom(roomId);
    }

    public enterFloor(floorId: string, roomId: string): void {
        this.state.changeFloor(floorId);
        this.state.enterRoom(roomId);
    }

    public complete(): RunStateSnapshot {
        this.state.end();
        return this.state.snapshot();
    }

    public dispose(): void {
        this.state.dispose();
    }

    public snapshot(): RunStateSnapshot {
        return this.state.snapshot();
    }
}
