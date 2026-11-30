import { describe, expect, it } from 'vitest';

import { EnemyBrain } from '../../../assets/scripts/features/arpg/domain/enemy/EnemyBrain';

describe('敌人 AI', () => {
    it('进入攻击范围后从追击切换为攻击', () => {
        const brain = new EnemyBrain({
            chaseRange: 5,
            attackRange: 1.5,
            attackInterval: 1,
        });
        brain.setDistance(4);
        expect(brain.tick(1 / 60)).toBe('chase');

        brain.setDistance(1);
        expect(brain.tick(1 / 60)).toBe('attack');
        expect(brain.tick(0.1)).toBe('wait');
    });

    it('死亡后不再产生行动意图', () => {
        const brain = new EnemyBrain({
            chaseRange: 5,
            attackRange: 1,
            attackInterval: 1,
        });
        brain.die();
        expect(brain.tick(1)).toBe('dead');
    });
});
