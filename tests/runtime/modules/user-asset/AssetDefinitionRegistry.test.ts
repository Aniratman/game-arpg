import { describe, expect, it } from 'vitest';

import {
    AssetCodeCodec,
    AssetCodeLayout,
    AssetDefinitionRegistry,
} from '@framework/modules/user-asset';

const codec = new AssetCodeCodec(AssetCodeLayout.Version1);

describe('资产定义注册表', () => {
    it('支持按编号、键和大类查询', () => {
        const code = codec.pack({
            layoutVersion: 1,
            domain: 2,
            kind: 10,
            serial: 1,
        });
        const registry = new AssetDefinitionRegistry(
            [
                {
                    key: 'currency.gold',
                    code,
                    domain: 2,
                    kind: 10,
                    stackable: true,
                },
            ],
            codec,
        );

        expect(registry.getByCode(code)?.key).toBe('currency.gold');
        expect(registry.getByKey('currency.gold')?.code).toBe(code);
        expect(registry.getByKind(10)).toHaveLength(1);
    });

    it('拒绝重复编号和位域分类不一致', () => {
        const code = codec.pack({
            layoutVersion: 1,
            domain: 2,
            kind: 10,
            serial: 1,
        });

        expect(
            () =>
                new AssetDefinitionRegistry(
                    [
                        {
                            key: 'currency.gold',
                            code,
                            domain: 3,
                            kind: 10,
                            stackable: true,
                        },
                    ],
                    codec,
                ),
        ).toThrow();
    });
});
