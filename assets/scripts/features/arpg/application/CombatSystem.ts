import type { ArpgEventMap } from '../domain/ArpgEventMap';
import { CombatWorld } from '../domain/combat/CombatWorld';

import type { EventBus } from '@framework/kernel';

export class CombatSystem {
    public readonly world: CombatWorld;

    public constructor(events: EventBus<ArpgEventMap>) {
        this.world = new CombatWorld(events);
    }

    public tick(_deltaSeconds: number): void {
        // Combat motion and skills are advanced by their owning systems.
    }
}
