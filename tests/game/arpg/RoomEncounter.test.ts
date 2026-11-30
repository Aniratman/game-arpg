import { describe, expect, it } from 'vitest';

import { RoomEncounter } from '../../../assets/scripts/features/arpg/domain/dungeon/RoomEncounter';

describe('room encounter', () => {
    it('spawns the boss only after every normal enemy is defeated', () => {
        const encounter = new RoomEncounter('enemy.dungeon-warden');
        encounter.registerEnemy('enemy-1-slime');
        encounter.registerEnemy('enemy-2-bat');

        encounter.recordDefeated('enemy-1-slime');
        expect(encounter.shouldSpawnBoss).toBe(false);

        encounter.recordDefeated('enemy-2-bat');
        expect(encounter.shouldSpawnBoss).toBe(true);

        encounter.markBossSpawned('enemy-boss');
        encounter.recordDefeated('enemy-boss');
        expect(encounter.isCleared).toBe(true);
    });
});
