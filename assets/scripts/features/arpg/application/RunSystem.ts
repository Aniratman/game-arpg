import { EventBus } from '../../../framework/kernel';
import { RunCoordinator } from '../domain/run/RunCoordinator';
import type { RunStateSnapshot } from '../domain/run/RunState';

interface RunEvents extends Record<string, object> {
    'run:started': {
        readonly runId: string;
        readonly seed: number;
        readonly floorId: string;
    };
    'run:ended': {
        readonly runId: string;
        readonly clearedRoomCount: number;
    };
}

export class RunSystem {
    private coordinator: RunCoordinator | null = null;
    private readonly events = new EventBus<RunEvents>();

    public start(runId: string, seed: number, floorId: string, roomId: string): RunStateSnapshot {
        this.coordinator = new RunCoordinator({
            runId,
            seed,
            startingFloorId: floorId,
            startingRoomId: roomId,
        });
        this.events.emit('run:started', {
            runId,
            seed,
            floorId,
        });
        return this.coordinator.snapshot();
    }

    public enterRoom(roomId: string): RunStateSnapshot {
        this.requireCoordinator().enterRoom(roomId);
        return this.requireCoordinator().snapshot();
    }

    public completeRoom(roomId: string): void {
        this.requireCoordinator().completeRoom(roomId);
    }

    public complete(): RunStateSnapshot {
        const snapshot = this.requireCoordinator().complete();
        this.events.emit('run:ended', {
            runId: snapshot.runId,
            clearedRoomCount: snapshot.clearedRoomIds.length,
        });
        return snapshot;
    }

    public onStarted(listener: (payload: RunEvents['run:started']) => void): void {
        this.events.on('run:started', listener);
    }

    private requireCoordinator(): RunCoordinator {
        if (this.coordinator === null) {
            throw new Error('Run has not started');
        }
        return this.coordinator;
    }
}
