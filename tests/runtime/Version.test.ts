import { describe, expect, it } from 'vitest';

import { RUNTIME_VERSION } from '@framework/public/version';

describe('运行时版本', () => {
    it('导出初始语义化版本', () => {
        expect(RUNTIME_VERSION).toBe('0.1.0');
    });
});
