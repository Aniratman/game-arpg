import { describe, expect, it } from 'vitest';

import { SpawnSystem } from '../../../assets/scripts/features/arpg/application/SpawnSystem';
import type { ArpgEventMap } from '../../../assets/scripts/features/arpg/domain/ArpgEventMap';

import { EventBus } from '@framework/kernel';

describe('刷怪系统', () => {
    it('相同种子产生相同刷新请求，清空后广播房间完成', () => {
        const pool = [
            {
                enemyId: 'enemy.slime',
                weight: 2,
            },
            {
                enemyId: 'enemy.bat',
                weight: 1,
            },
        ];
        const first = new SpawnSystem(new EventBus<ArpgEventMap>());
        const second = new SpawnSystem(new EventBus<ArpgEventMap>());
        const requests = first.spawnRoom('room-1', 42, pool, 3, 6);
        expect(second.spawnRoom('room-1', 42, pool, 3, 6)).toEqual(requests);

        let cleared = false;
        first.onRoomCleared(() => {
            cleared = true;
        });
        for (let index = 0; index < requests.length; index += 1) {
            first.markEnemyDefeated('room-1');
        }
        expect(cleared).toBe(true);
        expect(first.getRemaining('room-1')).toBe(0);
    });
});
