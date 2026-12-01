import { DomainError } from '@framework/kernel';

interface SystemValue {
    readonly value: string;
}

export function requireSystemText(system: ReadonlyMap<string, SystemValue>, id: string): string {
    const entry = system.get(id);
    if (entry === undefined || entry.value.length === 0) {
        throw new DomainError(`Missing system config: ${id}`, 'missing-system-config');
    }
    return entry.value;
}

export function requireSystemNumber(system: ReadonlyMap<string, SystemValue>, id: string): number {
    const value = Number(requireSystemText(system, id));
    if (!Number.isFinite(value)) {
        throw new DomainError(`Invalid numeric system config: ${id}`, 'invalid-system-number');
    }
    return value;
}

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
