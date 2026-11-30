import { describe, expect, it, vi } from 'vitest';

import { CancelSource, DomainError } from '@framework/kernel/contracts';

describe('取消令牌', () => {
    it('只通知一次并阻止取消后的工作', () => {
        const source = new CancelSource();
        const listener = vi.fn();
        source.token.onCancel(listener);

        source.cancel('页面关闭');
        source.cancel('重复取消');

        expect(source.token.isCancelled).toBe(true);
        expect(listener).toHaveBeenCalledTimes(1);
        expect(() => source.token.throwIfCancelled()).toThrow(DomainError);
    });

    it('允许在已取消后注册监听器并正常释放', () => {
        const source = new CancelSource();
        source.cancel('提前取消');
        const listener = vi.fn();

        const subscription = source.token.onCancel(listener);

        expect(listener).toHaveBeenCalledTimes(1);
        expect(() => subscription.dispose()).not.toThrow();
    });
});
