import { describe, expect, it } from 'vitest';

import { SkillSystem } from '../../../assets/scripts/features/arpg/application/SkillSystem';
import type { ArpgEventMap } from '../../../assets/scripts/features/arpg/domain/ArpgEventMap';

import { EventBus } from '@framework/kernel';

describe('技能系统', () => {
    it('冷却未结束前阻止再次释放', () => {
        const skills = new SkillSystem(new EventBus<ArpgEventMap>());
        skills.register({
            id: 'slash',
            name: 'Slash',
            damageRatio: 1.2,
            cooldown: 1.5,
            range: 96,
            shape: 'arc',
            projectileCount: 1,
            weaponId: 'weapon.sword.iron',
            tags: ['melee'],
        });

        expect(skills.cast('slash').ok).toBe(true);
        skills.advance(0.5);
        expect(skills.cast('slash').ok).toBe(false);
        skills.advance(1);
        expect(skills.cast('slash').ok).toBe(true);
    });

    it('释放时广播稳定的技能事件', () => {
        const skills = new SkillSystem(new EventBus<ArpgEventMap>());
        const events: string[] = [];
        skills.onCast((event) => {
            events.push(event.skillId);
        });
        skills.register({
            id: 'dash',
            name: 'Dash',
            damageRatio: 0,
            cooldown: 2,
            range: 0,
            shape: 'self',
            projectileCount: 0,
            weaponId: '',
            tags: ['movement'],
        });

        expect(skills.cast('dash', 'player', 'player').ok).toBe(true);
        expect(events).toEqual(['dash']);
    });
});
