import { describe, expect, it } from 'vitest';

import { AssetCodeCodec, AssetCodeLayout } from '@framework/modules/user-asset';

describe('AssetCode 编解码', () => {
    it('版本 1 位域可往返转换', () => {
        const codec = new AssetCodeCodec(AssetCodeLayout.Version1);
        const code = codec.pack({
            layoutVersion: 1,
            domain: 2,
            kind: 10,
            serial: 0x0123,
        });

        expect(code).toBe(0x12280123);
        expect(codec.unpack(code)).toEqual({
            layoutVersion: 1,
            domain: 2,
            kind: 10,
            serial: 0x0123,
        });
    });

    it('拒绝越界字段', () => {
        const codec = new AssetCodeCodec(AssetCodeLayout.Version1);

        expect(() =>
            codec.pack({
                layoutVersion: 1,
                domain: 16,
                kind: 10,
                serial: 1,
            }),
        ).toThrow();
    });
});
