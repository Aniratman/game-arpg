import { DomainError } from '@framework/kernel';

export interface LocaleContentEntry {
    readonly id: string;
    readonly displayName: string;
    readonly fallback: string;
}

export interface LocalizedTextEntry {
    readonly id: string;
    readonly locale: string;
    readonly key: string;
    readonly text: string;
}

export interface LocalizationContent {
    readonly defaultLocale: string;
    readonly locales: Readonly<Record<string, Readonly<Record<string, string>>>>;
    readonly fallbacks: Readonly<Record<string, readonly string[]>>;
}

export function createLocalizationContent(
    localeEntries: readonly LocaleContentEntry[],
    textEntries: readonly LocalizedTextEntry[],
): LocalizationContent {
    const first = localeEntries[0];
    if (first === undefined) {
        throw new DomainError('Localization requires at least one locale', 'missing-locale');
    }

    const messages: Record<string, Record<string, string>> = {};
    const fallbacks: Record<string, readonly string[]> = {};
    for (const locale of localeEntries) {
        messages[locale.id] = {};
        fallbacks[locale.id] = locale.fallback.length === 0 ? [] : [locale.fallback];
    }

    for (const entry of textEntries) {
        const localeMessages = messages[entry.locale];
        if (localeMessages === undefined) {
            throw new DomainError(
                `Localization entry uses unknown locale: ${entry.locale}`,
                'unknown-localization-locale',
            );
        }
        localeMessages[entry.key] = entry.text;
    }

    return {
        defaultLocale: first.id,
        locales: messages,
        fallbacks,
    };
}
