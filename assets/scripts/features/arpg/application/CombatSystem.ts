import { CombatWorld } from '../domain/combat/CombatWorld';

export class CombatSystem {
    public readonly world = new CombatWorld();

    public tick(_deltaSeconds: number): void {
        // Combat motion and skills are advanced by their owning systems.
    }
}
