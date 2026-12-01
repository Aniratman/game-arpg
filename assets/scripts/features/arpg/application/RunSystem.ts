import type { ArpgEventMap } from '../domain/ArpgEventMap';
import { RunCoordinator } from '../domain/run/RunCoordinator';
import type { RunStateSnapshot } from '../domain/run/RunState';

import { EventBus } from '@framework/kernel';
import type { Disposable } from '@framework/kernel';

export class RunSystem {
    private coordinator: RunCoordinator | null = null;

    public constructor(private readonly events: EventBus<ArpgEventMap>) {}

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

    public onStarted(listener: (payload: ArpgEventMap['run:started']) => void): Disposable {
        return this.events.on('run:started', listener);
    }

    private requireCoordinator(): RunCoordinator {
        if (this.coordinator === null) {
            throw new Error('Run has not started');
        }
        return this.coordinator;
    }
}
