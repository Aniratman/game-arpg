import { describe, expect, it } from 'vitest';

import { createLocalizationContent } from '../../../assets/scripts/features/arpg/content/LocalizationContent';

describe('localization content', () => {
    it('groups all configured locales and fallbacks from Excel rows', () => {
        const localization = createLocalizationContent(
            [
                {
                    id: 'en-US',
                    displayName: 'English',
                    fallback: 'zh-CN',
                },
                {
                    id: 'zh-CN',
                    displayName: '简体中文',
                    fallback: '',
                },
            ],
            [
                {
                    id: 'loc.zh.1',
                    locale: 'zh-CN',
                    key: 'ui.title',
                    text: '余烬地牢',
                },
                {
                    id: 'loc.en.1',
                    locale: 'en-US',
                    key: 'ui.title',
                    text: 'Ember Crypt',
                },
            ],
        );

        expect(localization.defaultLocale).toBe('zh-CN');
        expect(localization.locales['zh-CN']?.['ui.title']).toBe('余烬地牢');
        expect(localization.locales['en-US']?.['ui.title']).toBe('Ember Crypt');
        expect(localization.fallbacks['en-US']).toEqual(['zh-CN']);
    });

    it('uses the configured locale setting even when it is not listed first', () => {
        const localization = createLocalizationContent(
            [
                {
                    id: 'en-US',
                    displayName: 'English',
                    fallback: '',
                },
                {
                    id: 'zh-CN',
                    displayName: '简体中文',
                    fallback: '',
                },
            ],
            [],
            'zh-CN',
        );

        expect(localization.defaultLocale).toBe('zh-CN');
    });
});
