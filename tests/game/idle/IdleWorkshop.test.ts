import { describe, expect, it } from 'vitest';

import { IdleWorkshop } from '../../../assets/scripts/features/idle/domain/IdleWorkshop';

const rules = {
    cycleSeconds: 2,
    unitsPerCycle: 3,
    baseUpgradeCost: 6,
    maxLevel: 3,
    maxOfflineSeconds: 10,
};

describe('IdleWorkshop', () => {
    it('caps offline income and consumes elapsed time once across saves', () => {
        const initial = new IdleWorkshop(rules, 10_000);
        const restored = new IdleWorkshop(rules, 70_000, initial.snapshot);
        expect(restored.snapshot).toMatchObject({ pending: 15, accountedAt: 70_000 });
        expect(restored.claim(70_000)).toBe(true);
        expect(restored.claim(70_000)).toBe(false);
        const reloaded = new IdleWorkshop(rules, 70_000, restored.snapshot);
        expect(reloaded.snapshot).toMatchObject({ pending: 0, credits: 15 });
    });

    it('preserves partial cycles, accounts for the old level before upgrading and handles a backwards clock', () => {
        const workshop = new IdleWorkshop(rules, 10_000);
        workshop.advance(13_000);
        expect(workshop.snapshot).toMatchObject({ pending: 3, accountedAt: 12_000 });
        expect(workshop.claim(14_000)).toBe(true);
        workshop.advance(13_000);
        expect(workshop.snapshot.accountedAt).toBe(14_000);
        expect(workshop.upgrade(16_000)).toBe(true);
        expect(workshop.snapshot).toMatchObject({ credits: 0, level: 2, pending: 3 });
        workshop.advance(18_000);
        expect(workshop.snapshot.pending).toBe(9);
    });

    it('does not price a partial cycle at the new rate after an upgrade', () => {
        const workshop = new IdleWorkshop(rules, 10_000);
        workshop.claim(14_000);
        expect(workshop.upgrade(15_999)).toBe(true);
        workshop.advance(16_000);
        expect(workshop.snapshot.pending).toBe(0);
        workshop.advance(17_999);
        expect(workshop.snapshot.pending).toBe(6);
    });
});
