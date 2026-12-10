import { JsonAsset } from 'cc';
import type { Node } from 'cc';

import type { AudioCueKeyByTable } from '../../../generated/config/AudioRoutes';
import { loadSceneAudioRoutes, SceneAudio } from '../../../project/SceneAudio';
import { isMatch3Rules, Match3Board } from '../domain/Match3Board';
import type { Match3Rules } from '../domain/Match3Board';

import { CocosAssetScope, CocosBundleLoader, CocosSaveStorage } from '@framework/cocos';
import { JsonSaveCodec, RandomStreams, SaveService } from '@framework/kernel';
import type { OperationResult } from '@framework/kernel';

export class Match3Composition {
    private readonly loader = new CocosBundleLoader();
    private readonly assets = new CocosAssetScope(this.loader);
    private readonly saves = new SaveService({
        key: 'match3:best',
        storage: new CocosSaveStorage(),
        codec: new JsonSaveCodec<{ best: number }>(),
    });
    private readonly random = new RandomStreams(Date.now()).fork('match3');
    private audio?: SceneAudio;
    private disposed = false;

    public async start(
        root: Node,
    ): Promise<{ readonly rules: Match3Rules; readonly best: number } | undefined> {
        const loaded = await this.assets.acquire(
            'config-match3',
            'tables/match3/gameplay/Match3Rules',
            JsonAsset,
        );
        if (!loaded.ok) {
            if (this.disposed) {
                return undefined;
            }
            throw loaded.error;
        }
        let rules: Match3Rules;
        try {
            if (this.disposed) {
                return undefined;
            }
            const rows: unknown = loaded.value.asset.json;
            if (!Array.isArray(rows) || rows.length !== 1 || !isMatch3Rules(rows[0])) {
                throw new Error('Match3Rules must contain one valid row');
            }
            rules = rows[0];
        } finally {
            loaded.value.dispose();
        }

        const [saved, audioRoutes] = await Promise.all([
            this.saves.load(),
            loadSceneAudioRoutes(this.assets, 'config-match3', 'tables/match3/audio/AudioRoute'),
        ]);
        if (this.disposed) {
            return undefined;
        }
        if (!audioRoutes.ok) {
            throw audioRoutes.error;
        }
        this.audio = new SceneAudio(root, this.loader, audioRoutes.value);
        const best =
            saved.ok && Number.isSafeInteger(saved.value.best) && saved.value.best >= 0
                ? saved.value.best
                : 0;
        return { rules, best };
    }

    public createBoard(rules: Match3Rules): Match3Board {
        return new Match3Board(rules, this.random);
    }

    public saveBest(best: number): Promise<OperationResult<void>> {
        return this.saves.save({ best });
    }

    public playCue(cueId: AudioCueKeyByTable['match3.audio.AudioRoute']): void {
        this.audio?.play(cueId);
    }

    public dispose(): void {
        this.disposed = true;
        this.audio?.dispose();
        this.assets.dispose();
    }
}
