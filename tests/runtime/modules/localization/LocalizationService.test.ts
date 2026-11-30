import { describe, expect, it, vi } from 'vitest';

import { LocalizationService } from '@framework/modules/localization';

function createService() {
    return new LocalizationService({
        defaultLocale: 'zh-CN',
        locales: {
            'zh-CN': {
                'battle.score': '得分 {score}',
                'common.yes': '是',
            },
            'en-US': {},
        },
        fallbacks: {
            'en-US': ['zh-CN'],
            'zh-CN': [],
        },
    });
}

describe('本地化模块', () => {
    it('从英语回退到中文并替换参数', () => {
        const service = createService();
        service.setLocale('en-US');

        expect(service.translate('battle.score', { score: 12 })).toBe('得分 12');
        expect(service.translate('common.yes')).toBe('是');
    });

    it('语言切换后通知观察者，缺失键返回诊断标记', () => {
        const service = createService();
        const listener = vi.fn();
        service.observe(listener);

        service.setLocale('en-US');

        expect(listener).toHaveBeenCalledWith('en-US');
        expect(service.translate('missing.key')).toBe('[[missing.key]]');
    });
});
