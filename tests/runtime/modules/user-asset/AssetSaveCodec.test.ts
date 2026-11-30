import { describe, expect, it } from 'vitest';

import { AssetSaveCodec } from '@framework/modules/user-asset';

describe('资产紧凑存档', () => {
    it('使用数字编号而不是可读资产 Key', () => {
        const codec = new AssetSaveCodec();
        const snapshot = {
            containers: [
                {
                    key: 'bag',
                    balances: [
                        {
                            code: 0x12280001,
                            amount: 10,
                        },
                    ],
                },
            ],
            instances: [],
        };

        const encoded = codec.encode(snapshot);

        expect(encoded).not.toContain('currency.gold');
        expect(codec.decode(encoded)).toEqual({
            ok: true,
            value: snapshot,
        });
    });
});
