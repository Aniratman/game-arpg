import { describe, expect, it } from 'vitest';

import { LootRoller } from '../../../assets/scripts/features/arpg/domain/loot/LootRoller';

describe('掉落抽取', () => {
    it('相同种子和掉落表得到相同奖励', () => {
        const table = {
            id: 'loot.test',
            goldMin: 3,
            goldMax: 14,
            equipmentChance: 0.5,
            relicChance: 0.5,
            equipmentPool: ['equipment.iron-helm', 'equipment.leather-armor'],
            relicPool: ['relic.iron-heart', 'relic.quick-cast'],
        };
        const roller = new LootRoller();

        expect(roller.roll(42, table)).toEqual(roller.roll(42, table));
    });
});
