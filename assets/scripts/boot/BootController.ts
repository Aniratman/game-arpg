import { _decorator, Component, director } from 'cc';

import { ArpgContentLoader } from '../features/arpg/content/ArpgContent';
import type { ArpgEventMap } from '../features/arpg/domain/ArpgEventMap';
import { ArpgGameController } from '../features/arpg/runtime/ArpgGameController';
import { ProjectComposition } from '../project/ProjectComposition';

import { ConfigRepository } from '@framework/kernel';
import type { EventBus } from '@framework/kernel';
import { RUNTIME_VERSION } from '@framework/public';

const { ccclass } = _decorator;

@ccclass('BootController')
export class BootController extends Component {
    private readonly config = new ConfigRepository();
    private composition: ProjectComposition | null = null;
    private pendingComposition: ProjectComposition | null = null;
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
        readonly composition: ProjectComposition | null;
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
        const composition = new ProjectComposition(root);
        this.pendingComposition = composition;
        try {
            const bootBundles = await composition.loadBundles('boot');
            if (this.pendingComposition !== composition) {
                return;
            }
            if (!bootBundles.ok) {
                throw bootBundles.error;
            }

            const content = await new ArpgContentLoader(composition.bundles).load();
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
            this.game = new ArpgGameController(root, composition, content.value, runtime);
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
