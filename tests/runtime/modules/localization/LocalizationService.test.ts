import { describe, expect, it, vi } from 'vitest';

import { DomainError } from '@framework/kernel';
import { LocalizationService } from '@framework/localization';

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

    it('reconfigures from content data and requires configured keys', () => {
        const service = createService();
        service.configure({
            defaultLocale: 'zh-CN',
            locales: {
                'zh-CN': {
                    'ui.title': '余烬地牢',
                },
                'en-US': {},
            },
            fallbacks: {
                'en-US': ['zh-CN'],
                'zh-CN': [],
            },
        });

        expect(service.translateRequired('ui.title')).toBe('余烬地牢');
        expect(service.setLocale('en-US').ok).toBe(true);
        expect(service.translateRequired('ui.title')).toBe('余烬地牢');
        expect(() => service.translateRequired('missing.key')).toThrow(DomainError);
    });
});
