import { DomainError } from '@framework/kernel';

export function requireLocalizedText(
    localization: ReadonlyMap<string, string>,
    key: string,
): string {
    const value = localization.get(key);
    if (value === undefined || value.length === 0) {
        throw new DomainError(`Missing localization: ${key}`, 'missing-localization');
    }
    return value;
}
