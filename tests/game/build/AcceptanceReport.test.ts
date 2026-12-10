import { describe, expect, it } from 'vitest';
import { createAcceptanceReport } from '../../../tools/project/AcceptanceReport';

describe('微信验收报告', () => {
    it('缺失构建证据时失败', () => {
        const report = createAcceptanceReport({
            build: false,
            bundleBudget: true,
            gameplaySmoke: true,
            wechatDeveloperTools: true,
            deviceChecks: true,
        });

        expect(report.ok).toBe(false);
        expect(report.missing).toEqual(['build']);
    });

    it('真机与开发者工具证据缺失时不可通过', () => {
        const report = createAcceptanceReport({
            build: true,
            bundleBudget: true,
            gameplaySmoke: true,
            wechatDeveloperTools: false,
            deviceChecks: false,
        });

        expect(report.missing).toEqual(['wechatDeveloperTools', 'deviceChecks']);
    });
});
