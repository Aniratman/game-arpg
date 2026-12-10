import { describe, expect, it } from 'vitest';

import { installReward } from '@framework/reward';
import { installSettings } from '@framework/settings';
import { installUiFlow } from '@framework/ui-flow';
import { installUserAsset } from '@framework/user-asset';

describe('通用模块公共入口', () => {
    it('只导出稳定的安装工厂', () => {
        expect(installSettings).toBeTypeOf('function');
        expect(installUiFlow).toBeTypeOf('function');
        expect(installUserAsset).toBeTypeOf('function');
        expect(installReward).toBeTypeOf('function');
    });
});
