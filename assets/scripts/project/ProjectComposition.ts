import { Node } from 'cc';

import { ArpgGameRuntime } from '../features/arpg/application/ArpgGameRuntime';
import type { ArpgContent } from '../features/arpg/content/ArpgContent';
import type { ArpgEventMap } from '../features/arpg/domain/ArpgEventMap';
import { ArpgGuidePresenter } from '../features/arpg/ui/ArpgGuidePresenter';
import { ArpgUiRoutes } from '../features/arpg/ui/UiKeys';
import { PROJECT_MODULE_MANIFESTS } from '../generated/project/ProjectManifest';

import { createBundleLoadPlan } from './BundleLoadPlan';
import type { BundleLoadPhase } from './BundleLoadPlan';
import { createProjectModuleDefinitions } from './ProjectModuleCatalog';
import {
    PROJECT_MODULE_FACTORIES,
    type ProjectModuleFactoryContext,
} from './ProjectModuleFactories';

import { AppLifecycleService } from '@framework/app-lifecycle';
import { AudioService } from '@framework/audio';
import {
    CocosAudioBackend,
    CocosBundleLoader,
    CocosInputSource,
    CocosNodePool,
    CocosSaveStorage,
    CocosSettingsPersistence,
    CocosUiPresenter,
} from '@framework/cocos';
import { InputService } from '@framework/input';
import type { Disposable, OperationResult } from '@framework/kernel';
import {
    DomainError,
    EventBus,
    FixedStepScheduler,
    ModuleRegistry,
    RandomStreams,
    SaveService,
    fail,
    succeed,
} from '@framework/kernel';
import { LocalizationService } from '@framework/localization';
import { RUNTIME_VERSION } from '@framework/public';
import { SettingsRegistry, SettingsService } from '@framework/settings';
import { LoadingService, NavigationService, NotificationService } from '@framework/ui-flow';
import { AssetSaveCodec } from '@framework/user-asset';
import type { UserAssetSnapshot } from '@framework/user-asset';
import { WechatPlatformService } from '@framework/wechat';

/**
 * 游戏项目的组合根：唯一允许同时了解 Creator 适配器和运行时模块的位置。
 *
 * 调用示例：`const composition = new ProjectComposition(canvas); await composition.start();`
 * 注意事项：业务模块只能看到服务接口，不应反向导入本类。
 */
export class ProjectComposition {
    private readonly registry = new ModuleRegistry();
    private inputListener: Disposable | null = null;
    private started = false;

    public readonly random: RandomStreams;
    public readonly events = new EventBus<ArpgEventMap>();
    public readonly scheduler = new FixedStepScheduler({
        stepSeconds: 1 / 60,
        maxCatchUpSteps: 3,
        afterStep: () => this.events.flush(),
    });
    public readonly storage = new CocosSaveStorage();
    public readonly userAssetPersistence = new SaveService<UserAssetSnapshot>({
        key: 'arpg:user-assets',
        storage: this.storage,
        codec: new AssetSaveCodec(),
        migrate: (value) => value,
    });
    public readonly bundles = new CocosBundleLoader();
    public readonly input = new InputService();
    public readonly appLifecycle = new AppLifecycleService();
    public readonly settings: SettingsService;
    public readonly localization = new LocalizationService({
        defaultLocale: 'zh-CN',
        locales: {
            'zh-CN': {},
        },
    });
    public readonly audio: AudioService;
    public readonly navigation: NavigationService;
    public readonly notifications = new NotificationService();
    public readonly loading = new LoadingService();
    public readonly inputSource: CocosInputSource;
    public readonly uiPresenter: CocosUiPresenter;
    public readonly nodePool: CocosNodePool;
    public readonly wechatPlatform: WechatPlatformService | null;
    public arpgRuntime: ArpgGameRuntime | null = null;

    public constructor(root: Node) {
        this.random = new RandomStreams(Date.now());

        const settingsRegistry = new SettingsRegistry();
        this.settings = new SettingsService(
            settingsRegistry,
            new CocosSettingsPersistence(this.storage, 'arpg:settings'),
        );
        this.audio = new AudioService(new CocosAudioBackend(root, 'audio'));
        this.uiPresenter = new CocosUiPresenter(root, this.bundles);
        this.navigation = new NavigationService(new Map(ArpgUiRoutes), this.uiPresenter);
        this.inputSource = new CocosInputSource(this.input);
        this.nodePool = new CocosNodePool(root, 512);
        this.wechatPlatform = WechatPlatformService.create(this.appLifecycle);
    }

    public configureArpg(content: ArpgContent): ArpgGameRuntime {
        if (this.started || this.arpgRuntime !== null) {
            throw new Error('ARPG runtime must be configured once before startup');
        }

        this.localization.configure(content.localization);
        const runtime = new ArpgGameRuntime({
            content,
            input: this.input,
            events: this.events,
            guidePresenter: new ArpgGuidePresenter(),
        });
        this.arpgRuntime = runtime;
        this.registerModules(runtime);
        return runtime;
    }

    public async start(): Promise<OperationResult<void>> {
        if (this.arpgRuntime === null) {
            return fail(
                new DomainError(
                    'ARPG runtime must be configured before startup',
                    'project-not-configured',
                ),
            );
        }

        if (this.started) {
            return {
                ok: true,
                value: undefined,
            };
        }

        const result = await this.registry.startAll({
            runtimeVersion: RUNTIME_VERSION,
            events: this.events,
            scheduler: this.scheduler,
        });
        if (result.ok) {
            this.inputListener = this.inputSource.start();
            this.started = true;
        }
        return result;
    }

    public async loadBundles(phase: BundleLoadPhase): Promise<OperationResult<void>> {
        for (const entry of createBundleLoadPlan()) {
            if (entry.phase !== phase) {
                continue;
            }

            const result = await this.bundles.load(entry.name);
            if (!result.ok) {
                return fail(result.error);
            }
        }

        return succeed(undefined);
    }

    public advance(deltaSeconds: number): number {
        return this.scheduler.advance(deltaSeconds);
    }

    public async dispose(): Promise<OperationResult<void>> {
        this.inputListener?.dispose();
        this.inputListener = null;
        this.uiPresenter.dispose();
        this.nodePool.clear();
        this.scheduler.clear();
        this.started = false;
        const result = await this.registry.disposeAll();
        this.arpgRuntime = null;
        return result;
    }

    private registerModules(arpgRuntime: ArpgGameRuntime): void {
        const context: ProjectModuleFactoryContext = {
            appLifecycle: this.appLifecycle,
            settings: this.settings,
            localization: this.localization,
            input: this.input,
            audio: this.audio,
            navigation: this.navigation,
            notifications: this.notifications,
            loading: this.loading,
            wechatPlatform: this.wechatPlatform,
            userAssetPersistence: this.userAssetPersistence,
            arpgRuntime,
        };
        for (const definition of createProjectModuleDefinitions(
            PROJECT_MODULE_MANIFESTS,
            PROJECT_MODULE_FACTORIES,
            context,
        )) {
            const result = this.registry.register(definition);
            if (!result.ok) {
                throw result.error;
            }
        }
    }
}
