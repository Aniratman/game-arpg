import { JsonAsset } from 'cc';
import type { Node } from 'cc';

import { AudioService } from '@framework/audio';
import type { AudioCueConfig } from '@framework/audio';
import { CocosAudioBackend } from '@framework/cocos';
import type { CocosAssetScope, CocosBundleLoader } from '@framework/cocos';
import { succeed } from '@framework/kernel';
import type { OperationResult } from '@framework/kernel';

interface AudioRoute extends AudioCueConfig {
    readonly cueId: string;
    readonly bundle: string;
    readonly path: string;
}

export async function loadSceneAudioRoutes(
    assets: CocosAssetScope,
    bundle: string,
    path: string,
): Promise<OperationResult<readonly AudioRoute[]>> {
    const result = await assets.acquire(bundle, path, JsonAsset);
    if (!result.ok) {
        return result;
    }
    try {
        const rows: unknown = result.value.asset.json;
        if (!Array.isArray(rows) || !rows.every(isAudioRoute)) {
            throw new Error(`Invalid audio routes: ${bundle}/${path}`);
        }
        return succeed(rows);
    } finally {
        result.value.dispose();
    }
}

export class SceneAudio {
    private readonly backend: CocosAudioBackend;
    private readonly service: AudioService;

    public constructor(root: Node, loader: CocosBundleLoader, routes: readonly AudioRoute[]) {
        this.backend = new CocosAudioBackend(
            root,
            loader,
            new Map(routes.map((route) => [route.cueId, route])),
        );
        this.service = new AudioService(this.backend);
        for (const route of routes) {
            this.service.configureCue(route.cueId, route);
        }
    }

    public play(cueId: string): void {
        playSceneCue(this.service, cueId);
    }

    public dispose(): void {
        this.service.dispose();
        this.backend.dispose();
    }
}

export function playSceneCue(audio: Pick<AudioService, 'play'>, cueId: string): void {
    void audio.play(cueId).then((result) => {
        if (
            !result.ok &&
            ![
                'audio-concurrency-exceeded',
                'audio-play-cancelled',
                'audio-backend-disposed',
            ].includes(result.error.code)
        ) {
            console.warn(`Could not play ${cueId}`, result.error);
        }
    });
}

function isAudioRoute(row: unknown): row is AudioRoute {
    return (
        typeof row === 'object' &&
        row !== null &&
        'cueId' in row &&
        typeof row.cueId === 'string' &&
        'bundle' in row &&
        typeof row.bundle === 'string' &&
        'path' in row &&
        typeof row.path === 'string' &&
        'volumeGroup' in row &&
        typeof row.volumeGroup === 'string' &&
        'maxConcurrent' in row &&
        typeof row.maxConcurrent === 'number' &&
        Number.isSafeInteger(row.maxConcurrent) &&
        row.maxConcurrent > 0
    );
}
