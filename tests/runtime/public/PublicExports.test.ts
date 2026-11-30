import { describe, expect, it } from 'vitest';

import {
    CancelSource,
    ConfigRepository,
    EventBus,
    FixedStepClock,
    ModuleRegistry,
    ObjectPool,
    RUNTIME_VERSION,
    SeededRandom,
} from '@framework/public';

describe('运行时公共入口', () => {
    it('导出稳定的基础能力', () => {
        expect(RUNTIME_VERSION).toBe('0.1.0');
        expect(CancelSource).toBeTypeOf('function');
        expect(ConfigRepository).toBeTypeOf('function');
        expect(EventBus).toBeTypeOf('function');
        expect(FixedStepClock).toBeTypeOf('function');
        expect(ModuleRegistry).toBeTypeOf('function');
        expect(ObjectPool).toBeTypeOf('function');
        expect(SeededRandom).toBeTypeOf('function');
    });
});
