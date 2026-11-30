import { describe, expect, it } from 'vitest';

import { RunCoordinator } from '../../../assets/scripts/features/arpg/domain/run/RunCoordinator';

describe('局内流程', () => {
    it('记录清理房间并结束局内状态', () => {
        const run = new RunCoordinator({
            runId: 'run-1',
            seed: 42,
            startingFloorId: 'floor-1',
            startingRoomId: 'floor-1-room-01',
        });
        run.completeRoom('floor-1-room-01');
        run.enterRoom('floor-1-room-02');

        expect(run.snapshot()).toMatchObject({
            runId: 'run-1',
            currentRoomId: 'floor-1-room-02',
            phase: 'Running',
            clearedRoomIds: ['floor-1-room-01'],
        });
        expect(run.complete().phase).toBe('Ended');
    });
});
