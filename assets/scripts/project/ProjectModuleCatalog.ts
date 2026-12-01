import { DomainError } from '@framework/kernel';
import type { GameModule, ModuleDefinition } from '@framework/kernel';

export interface ProjectModuleManifest {
    readonly id: string;
    readonly version: string;
    readonly dependencies: readonly string[];
}

export type ProjectModuleFactory<Context> = (context: Context) => GameModule;

export function createProjectModuleDefinitions<Context>(
    manifests: readonly ProjectModuleManifest[],
    factories: Readonly<Record<string, ProjectModuleFactory<Context>>>,
    context: Context,
): readonly ModuleDefinition[] {
    return manifests.map((manifest) => {
        const factory = factories[manifest.id];
        if (factory === undefined) {
            throw new DomainError(
                `Missing project module factory: ${manifest.id}`,
                'missing-project-module-factory',
            );
        }

        return {
            manifest,
            create: () => factory(context),
        };
    });
}
