import { describe, expect, it } from 'vitest';

import {
    createProjectModuleDefinitions,
    type ProjectModuleFactory,
} from '../../../assets/scripts/project/ProjectModuleCatalog';

import type { GameModule } from '@framework/kernel';

describe('Project module catalog', () => {
    it('creates module definitions from generated metadata and factories', () => {
        const created: GameModule = {
            install: async () => {},
            start: async () => {},
            stop: async () => {},
            dispose: async () => {},
        };
        const factories: Readonly<Record<string, ProjectModuleFactory<object>>> = {
            input: () => created,
        };

        const definitions = createProjectModuleDefinitions(
            [
                {
                    id: 'input',
                    version: '0.1.0',
                    dependencies: ['app-lifecycle'],
                },
            ],
            factories,
            {},
        );

        expect(definitions[0]?.manifest).toEqual({
            id: 'input',
            version: '0.1.0',
            dependencies: ['app-lifecycle'],
        });
        expect(definitions[0]?.create()).toBe(created);
    });

    it('rejects metadata without a matching factory', () => {
        expect(() =>
            createProjectModuleDefinitions(
                [
                    {
                        id: 'missing',
                        version: '0.1.0',
                        dependencies: [],
                    },
                ],
                {},
                {},
            ),
        ).toThrow('Missing project module factory: missing');
    });
});
