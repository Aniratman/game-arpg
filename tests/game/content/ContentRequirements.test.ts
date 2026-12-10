import { describe, expect, it } from 'vitest';

import { requireLocalizedText } from '../../../assets/scripts/features/arpg/content/ContentRequirements';

import { DomainError } from '@framework/kernel';

describe('required content lookups', () => {
    it('returns a configured localization value', () => {
        const localization = new Map([['ui.title', '余烬地牢']]);

        expect(requireLocalizedText(localization, 'ui.title')).toBe('余烬地牢');
    });

    it('fails instead of returning runtime business defaults', () => {
        expect(() => requireLocalizedText(new Map(), 'ui.title')).toThrow(DomainError);
    });
});
