import { _decorator, Component, director } from 'cc';

import { playSceneCue } from '../../../project/SceneAudio';
import { ArpgComposition } from '../composition/ArpgComposition';
import { ArpgContentLoader } from '../content/ArpgContent';
import type { ArpgEventMap } from '../domain/ArpgEventMap';

import { ArpgGameController } from './ArpgGameController';

import { ConfigRepository } from '@framework/kernel';
import type { EventBus } from '@framework/kernel';
import { RUNTIME_VERSION } from '@framework/public';

const { ccclass } = _decorator;

@ccclass('ArpgBootController')
export class ArpgBootController extends Component {
    private readonly config = new ConfigRepository();
    private composition: ArpgComposition | null = null;
    private pendingComposition: ArpgComposition | null = null;
    private game: ArpgGameController | null = null;

    protected override start(): void {
        console.info(`[Framework] runtime ${RUNTIME_VERSION}`);
        console.info(`[Framework] boot scene ${director.getScene()?.name ?? 'unknown'}`);
        void this.initializeComposition();
    }

    protected override update(deltaTime: number): void {
        this.composition?.advance(deltaTime);
    }

    protected override onDestroy(): void {
        this.game?.dispose();
        this.game = null;
        void this.composition?.dispose();
        this.composition = null;
        void this.pendingComposition?.dispose();
        this.pendingComposition = null;
    }

    public get context(): {
        readonly config: ConfigRepository;
        readonly events: EventBus<ArpgEventMap> | null;
        readonly composition: ArpgComposition | null;
    } {
        return {
            config: this.config,
            events: this.composition?.events ?? null,
            composition: this.composition,
        };
    }

    private async initializeComposition(): Promise<void> {
        const scene = director.getScene();
        if (scene === null) {
            console.error('[Framework] Cannot start without an active scene.');
            return;
        }

        const root = scene.getChildByName('Canvas') ?? scene;
        const composition = new ArpgComposition(root);
        this.pendingComposition = composition;
        try {
            // The content loader owns the configuration bundles until all tables are decoded.
            const content = await new ArpgContentLoader(composition.bundleLoader).load();
            if (this.pendingComposition !== composition) {
                return;
            }
            if (!content.ok) {
                throw content.error;
            }

            const runtime = composition.configureArpg(content.value);
            const result = await composition.start();
            if (this.pendingComposition !== composition) {
                return;
            }
            if (!result.ok) {
                throw result.error;
            }

            this.pendingComposition = null;
            this.composition = composition;
            this.game = new ArpgGameController(
                root,
                {
                    appLifecycle: composition.appLifecycle,
                    events: composition.events,
                    input: composition.input,
                    localization: composition.localization,
                    nodePool: composition.nodePool,
                    random: composition.random,
                    scheduler: composition.scheduler,
                    uiPresenter: composition.uiPresenter,
                    loadRunBundles: () => composition.loadBundles('run'),
                    playCue: (cueId) => playSceneCue(composition.audio, cueId),
                },
                content.value,
                runtime,
            );
            await this.game.start();
        } catch (error: unknown) {
            if (this.pendingComposition === composition || this.composition === composition) {
                this.pendingComposition = null;
                this.composition = null;
                this.game?.dispose();
                this.game = null;
                console.error('[Framework] Project startup failed', error);
                await composition.dispose();
            }
        }
    }
}
