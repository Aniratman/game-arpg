import { describe, expect, it } from 'vitest';

import { SpawnSystem } from '../../../assets/scripts/features/arpg/application/SpawnSystem';
import type { ArpgEventMap } from '../../../assets/scripts/features/arpg/domain/ArpgEventMap';
import { AttributeSet } from '../../../assets/scripts/features/arpg/domain/combat/AttributeSet';
import { CombatWorld } from '../../../assets/scripts/features/arpg/domain/combat/CombatWorld';

import { EventBus } from '@framework/kernel';

describe('ARPG unified event bus', () => {
    it('delivers combat and spawn events through the injected bus', () => {
        const events = new EventBus<ArpgEventMap>();
        const received: string[] = [];
        events.on('spawn:room-populated', () => received.push('spawn'));
        events.on('entity:damaged', () => received.push('damage'));
        const spawn = new SpawnSystem(events);
        const combat = new CombatWorld(events);

        spawn.spawnRoom(
            'room-1',
            1,
            [
                {
                    enemyId: 'enemy.slime',
                    weight: 1,
                },
            ],
            1,
            1,
        );
        combat.addActor({
            id: 'player',
            team: 'player',
            attributes: createAttributes(),
            health: 10,
            x: 0,
            y: 0,
            radius: 10,
        });
        combat.addActor({
            id: 'enemy',
            team: 'enemy',
            attributes: createAttributes(),
            health: 10,
            x: 1,
            y: 0,
            radius: 10,
        });
        combat.applyDamage({
            sourceId: 'player',
            targetId: 'enemy',
            base: 1,
            ratio: 1,
            flat: 0,
            isCritical: false,
        });

        expect(received).toEqual(['spawn', 'damage']);
    });
});

function createAttributes() {
    return new AttributeSet({
        attack: 1,
        defense: 0,
        maxHealth: 10,
        moveSpeed: 0,
        criticalChance: 0,
        criticalMultiplier: 1,
        cooldownReduction: 0,
    });
}
