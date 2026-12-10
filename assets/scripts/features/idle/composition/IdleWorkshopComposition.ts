import { JsonAsset, sys } from 'cc';
import type { Node } from 'cc';

import type { AudioCueKeyByTable } from '../../../generated/config/AudioRoutes';
import { loadSceneAudioRoutes, SceneAudio } from '../../../project/SceneAudio';
import { IdleWorkshop, isIdleRules, isIdleSnapshot } from '../domain/IdleWorkshop';
import type { IdleRules, IdleSnapshot } from '../domain/IdleWorkshop';

import { AppLifecycleService } from '@framework/app-lifecycle';
import { CocosAssetScope, CocosBundleLoader, CocosSaveStorage } from '@framework/cocos';
import { JsonSaveCodec, SaveService } from '@framework/kernel';
import type { OperationResult } from '@framework/kernel';
import { createRuntimePlatformService } from '@framework/platform';

export class IdleWorkshopComposition {
    private readonly loader = new CocosBundleLoader();
    private readonly resources = new CocosAssetScope(this.loader);
    private readonly lifecycle = new AppLifecycleService();
    private readonly platform = createRuntimePlatformService(this.lifecycle, sys.platform);
    private readonly saves = new SaveService<unknown>({
        key: 'idle:workshop',
        storage: new CocosSaveStorage(),
        codec: new JsonSaveCodec<unknown>(),
    });
    private audio?: SceneAudio;
    private disposed = false;

    public async start(root: Node): Promise<IdleWorkshop | undefined> {
        const rules = await this.loadRules();
        if (this.disposed || rules === undefined) {
            return undefined;
        }

        const [saved, audioRoutes] = await Promise.all([
            this.saves.load(),
            loadSceneAudioRoutes(this.resources, 'config-idle', 'tables/idle/audio/AudioRoute'),
        ]);
        if (this.disposed) {
            return undefined;
        }
        if (!saved.ok && saved.error.code !== 'save-not-found') {
            throw saved.error;
        }
        if (!audioRoutes.ok) {
            throw audioRoutes.error;
        }

        const progress = saved.ok ? saved.value : undefined;
        if (progress !== undefined && !isIdleSnapshot(progress)) {
            throw new Error('Invalid workshop save data');
        }
        const workshop = new IdleWorkshop(rules, Date.now(), progress);
        this.audio = new SceneAudio(root, this.loader, audioRoutes.value);
        this.lifecycle.start();
        this.platform?.start();
        return workshop;
    }

    public isPaused(): boolean {
        return this.lifecycle.isPaused();
    }

    public save(snapshot: IdleSnapshot): Promise<OperationResult<void>> {
        return this.saves.save(snapshot);
    }

    public playCue(cueId: AudioCueKeyByTable['idle.audio.AudioRoute']): void {
        this.audio?.play(cueId);
    }

    public dispose(): void {
        this.disposed = true;
        try {
            this.platform?.stop();
        } finally {
            this.lifecycle.shutdown();
            this.audio?.dispose();
            this.resources.dispose();
        }
    }

    private async loadRules(): Promise<IdleRules | undefined> {
        const result = await this.resources.acquire(
            'config-idle',
            'tables/idle/gameplay/IdleRules',
            JsonAsset,
        );
        if (!result.ok) {
            if (this.disposed) {
                return undefined;
            }
            throw result.error;
        }
        try {
            if (this.disposed) {
                return undefined;
            }
            const rows: unknown = result.value.asset.json;
            if (!Array.isArray(rows) || rows.length !== 1 || !isIdleRules(rows[0])) {
                throw new Error('IdleRules must contain one valid row');
            }
            return rows[0];
        } finally {
            result.value.dispose();
        }
    }
}
