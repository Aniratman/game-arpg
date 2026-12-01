import { _decorator, Component, director } from 'cc';

import { ArpgContentLoader } from '../features/arpg/content/ArpgContent';
import { ArpgGameController } from '../features/arpg/runtime/ArpgGameController';
import { ProjectComposition } from '../project/ProjectComposition';

import { ConfigRepository, EventBus, FixedStepClock } from '@framework/kernel';
import { RUNTIME_VERSION } from '@framework/public';

const { ccclass } = _decorator;

@ccclass('BootController')
export class BootController extends Component {
    private readonly config = new ConfigRepository();
    private readonly events = new EventBus<Record<string, object>>();
    private readonly clock = new FixedStepClock({
        stepSeconds: 1 / 60,
        maxCatchUpSteps: 3,
    });
    private composition: ProjectComposition | null = null;
    private game: ArpgGameController | null = null;

    protected override start(): void {
        console.info(`[Framework] runtime ${RUNTIME_VERSION}`);
        console.info(`[Framework] boot scene ${director.getScene()?.name ?? 'unknown'}`);
        void this.initializeComposition();
    }

    protected override update(deltaTime: number): void {
        this.clock.advance(deltaTime);
    }

    protected override onDestroy(): void {
        this.game?.dispose();
        this.game = null;
        void this.composition?.dispose();
        this.composition = null;
    }

    public get context(): {
        readonly config: ConfigRepository;
        readonly events: EventBus<Record<string, object>>;
        readonly composition: ProjectComposition | null;
    } {
        return {
            config: this.config,
            events: this.events,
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
        const bootBundles = await composition.loadBundles('boot');
        if (!bootBundles.ok) {
            console.error(
                `[Framework] Bundle startup failed: ${bootBundles.error.code}; ${bootBundles.error.message}`,
            );
            await composition.dispose();
            return;
        }

        const content = await new ArpgContentLoader(composition.bundles).load();
        if (!content.ok) {
            console.error(
                `[Framework] Content startup failed: ${content.error.code}; ${content.error.message}`,
            );
            await composition.dispose();
            return;
        }

        const runtime = composition.configureArpg(content.value);
        const result = await composition.start();
        if (!result.ok) {
            console.error(`[Framework] Module startup failed: ${result.error.code}`);
            await composition.dispose();
            return;
        }

        this.composition = composition;
        this.game = new ArpgGameController(root, composition, content.value, runtime);
        await this.game.start();
    }
}
