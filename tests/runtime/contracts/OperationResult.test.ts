import { describe, expect, it } from 'vitest';

import { DomainError, fail, succeed } from '@framework/kernel/contracts';

describe('操作结果', () => {
    it('保留成功和失败的具体类型', () => {
        expect(succeed(3)).toEqual({ ok: true, value: 3 });
        expect(fail(new DomainError('数量非法'))).toMatchObject({
            ok: false,
            error: { message: '数量非法' },
        });
    });
});
