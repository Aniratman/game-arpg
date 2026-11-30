import { SeededRandom } from '../../../../framework/kernel';

export type RewardOptionKind = 'equipment' | 'relic' | 'gold';

export interface RewardOption {
    readonly id: string;
    readonly kind: RewardOptionKind;
    readonly amount: number;
    readonly rarity: string;
}

export interface LootTableDefinition {
    readonly id: string;
    readonly goldMin: number;
    readonly goldMax: number;
    readonly equipmentChance: number;
    readonly relicChance: number;
    readonly equipmentPool: readonly string[];
    readonly relicPool: readonly string[];
}

export class LootRoller {
    public roll(seed: number, table: LootTableDefinition): readonly RewardOption[] {
        const random = new SeededRandom(seed);
        const options: RewardOption[] = [
            {
                id: 'currency.gold',
                kind: 'gold',
                amount: random.nextInt(table.goldMin, table.goldMax),
                rarity: 'common',
            },
        ];

        if (random.next() < table.equipmentChance) {
            options.push({
                id: pick(table.equipmentPool, random),
                kind: 'equipment',
                amount: 1,
                rarity: 'rare',
            });
        }
        if (random.next() < table.relicChance) {
            options.push({
                id: pick(table.relicPool, random),
                kind: 'relic',
                amount: 1,
                rarity: 'epic',
            });
        }
        return options;
    }
}

function pick(pool: readonly string[], random: SeededRandom): string {
    const fallback = pool[0];
    if (fallback === undefined) {
        throw new Error('Loot pool cannot be empty');
    }
    return pool[random.nextInt(0, pool.length - 1)] ?? fallback;
}
