import { describe, expect, it } from 'vitest';

import {
    requireLocalizedText,
    requireSystemNumber,
    requireSystemText,
} from '../../../assets/scripts/features/arpg/content/ContentRequirements';

import { DomainError } from '@framework/kernel';

describe('required content lookups', () => {
    it('returns configured system and localization values', () => {
        const system = new Map([
            [
                'system.player-radius',
                {
                    id: 'system.player-radius',
                    kind: 'number',
                    value: '20',
                    description: '',
                },
            ],
        ]);
        const localization = new Map([['ui.title', '余烬地牢']]);

        expect(requireSystemNumber(system, 'system.player-radius')).toBe(20);
        expect(requireLocalizedText(localization, 'ui.title')).toBe('余烬地牢');
    });

    it('fails instead of returning runtime business defaults', () => {
        expect(() => requireSystemText(new Map(), 'system.starting-weapon')).toThrow(DomainError);
        expect(() => requireLocalizedText(new Map(), 'ui.title')).toThrow(DomainError);
    });
});
