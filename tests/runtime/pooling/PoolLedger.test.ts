import { describe, expect, it } from 'vitest';

import { PoolLedger } from '@framework/kernel';

describe('pool ledger', () => {
    it('enforces capacity and tracks active and reused entries', () => {
        const ledger = new PoolLedger<string>(2);

        ledger.recordCreated('one');
        ledger.recordCreated('two');
        expect(() => ledger.recordCreated('three')).toThrow();

        ledger.release('one');
        ledger.recordReused('one');

        expect(ledger.getStats(0)).toEqual({
            active: 2,
            inactive: 0,
            created: 2,
            reused: 1,
            capacity: 2,
        });
    });

    it('rejects releasing an entry that is not active', () => {
        const ledger = new PoolLedger<string>(1);

        expect(() => ledger.release('missing')).toThrow();
    });
});
