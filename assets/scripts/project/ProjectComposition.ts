import { Node, sys } from 'cc';

import { ArpgGameRuntime } from '../features/arpg/application/ArpgGameRuntime';
import type { ArpgContent, SettingDefinitionConfig } from '../features/arpg/content/ArpgContent';
import type { ArpgEventMap } from '../features/arpg/domain/ArpgEventMap';
import { ARPG_INPUT_BINDINGS } from '../features/arpg/runtime/ArpgInputBindings';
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
    CocosAssetScope,
    CocosAudioBackend,
    CocosBundleLoader,
    CocosInputSource,
    CocosNodePool,
    CocosSaveStorage,
    CocosSettingsPersistence,
    CocosUiPresenter,
} from '@framework/cocos';
import type { CocosBundleLease } from '@framework/cocos';
import { InputService } from '@framework/input';
import type { Disposable, OperationResult } from '@framework/kernel';
import {
    AsyncTaskManager,
    DomainError,
    EventBus,
    FixedStepScheduler,
    JsonSaveCodec,
    ModuleRegistry,
    RandomStreams,
    SaveService,
    fail,
    succeed,
} from '@framework/kernel';
import { LocalizationService } from '@framework/localization';
import type { RuntimePlatformService } from '@framework/platform';
import { createRuntimePlatformService } from '@framework/platform';
import { RUNTIME_VERSION } from '@framework/public';
import type { QuestSnapshot } from '@framework/quest';
import type { RedDotSnapshot } from '@framework/reddot';
import { SettingToken, SettingsRegistry, SettingsService } from '@framework/settings';
import { LoadingService, NavigationService, NotificationService } from '@framework/ui-flow';
import { AssetSaveCodec } from '@framework/user-asset';
import type { UserAssetSnapshot } from '@framework/user-asset';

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
    private disposed = false;
    private readonly bundleLeases = new Set<CocosBundleLease>();
    private readonly bundlePhases = new Map<BundleLoadPhase, Promise<OperationResult<void>>>();

    public readonly random: RandomStreams;
    public readonly events = new EventBus<ArpgEventMap>();
    public readonly asyncTasks = new AsyncTaskManager();
    public readonly scheduler = new FixedStepScheduler({
        stepSeconds: 1 / 60,
        maxCatchUpSteps: 3,
        afterStep: () => this.events.flush(),
    });
    public readonly storage = new CocosSaveStorage();
    public readonly questPersistence = new SaveService<QuestSnapshot>({
        key: 'arpg:quests',
        storage: this.storage,
        codec: new JsonSaveCodec<QuestSnapshot>(),
        migrate: (value) => value,
    });
    public readonly redDotPersistence = new SaveService<RedDotSnapshot>({
        key: 'arpg:red-dots',
        storage: this.storage,
        codec: new JsonSaveCodec<RedDotSnapshot>(),
        migrate: (value) => value,
    });
    public readonly userAssetPersistence = new SaveService<UserAssetSnapshot>({
        key: 'arpg:user-assets',
        storage: this.storage,
        codec: new AssetSaveCodec(),
        migrate: (value) => value,
    });
    public readonly bundleLoader = new CocosBundleLoader();
    public readonly assetScope: CocosAssetScope;
    public readonly input = new InputService();
    public readonly appLifecycle = new AppLifecycleService();
    public readonly settings: SettingsService;
    private readonly settingsRegistry: SettingsRegistry;
    private readonly settingsTokens = new Map<string, SettingToken<unknown>>();
    public readonly localization = new LocalizationService({
        defaultLocale: 'zh-CN',
        locales: {
            'zh-CN': {},
        },
    });
    public readonly audio: AudioService;
    private readonly audioBackend: CocosAudioBackend;
    public readonly navigation: NavigationService;
    public readonly notifications = new NotificationService();
    public readonly loading = new LoadingService();
    public readonly inputSource: CocosInputSource;
    public readonly uiPresenter: CocosUiPresenter;
    public readonly nodePool: CocosNodePool;
    public readonly platform: RuntimePlatformService | null;
    public arpgRuntime: ArpgGameRuntime | null = null;

    public constructor(root: Node) {
        this.random = new RandomStreams(Date.now());

        this.settingsRegistry = new SettingsRegistry();
        this.settings = new SettingsService(
            this.settingsRegistry,
            new CocosSettingsPersistence(this.storage, 'arpg:settings'),
        );
        this.audioBackend = new CocosAudioBackend(root, this.bundleLoader, 'arpg-common', 'audios');
        this.assetScope = new CocosAssetScope(this.bundleLoader);
        this.audio = new AudioService(this.audioBackend);
        this.uiPresenter = new CocosUiPresenter(root, this.bundleLoader);
        this.navigation = new NavigationService(new Map(ArpgUiRoutes), this.uiPresenter);
        this.inputSource = new CocosInputSource(this.input, ARPG_INPUT_BINDINGS);
        this.nodePool = new CocosNodePool(root, 512);
        this.platform = createRuntimePlatformService(this.appLifecycle, sys.platform);
    }

    public configureArpg(content: ArpgContent): ArpgGameRuntime {
        if (this.disposed || this.started || this.arpgRuntime !== null) {
            throw new Error('ARPG runtime must be configured once before startup');
        }

        this.localization.configure(content.localization);
        this.configureSettings(content.settings);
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
        if (this.disposed) {
            return fail(new DomainError('Project is disposed', 'project-disposed'));
        }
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
            events: asDynamicEventBus(this.events),
            scheduler: this.scheduler,
            asyncTasks: this.asyncTasks,
        });
        if (this.disposed) {
            return fail(new DomainError('Project is disposed', 'project-disposed'));
        }
        if (result.ok) {
            this.inputListener = this.inputSource.start();
            this.started = true;
        }
        return result;
    }

    public async loadBundles(phase: BundleLoadPhase): Promise<OperationResult<void>> {
        if (this.disposed) {
            return fail(new DomainError('Project is disposed', 'project-disposed'));
        }
        const pending = this.bundlePhases.get(phase);
        if (pending !== undefined) {
            return pending;
        }

        const loading = this.acquireBundlePhase(phase);
        this.bundlePhases.set(phase, loading);
        try {
            const result = await loading;
            if (!result.ok) {
                this.bundlePhases.delete(phase);
            }
            return result;
        } catch (error: unknown) {
            this.bundlePhases.delete(phase);
            throw error;
        }
    }

    private async acquireBundlePhase(phase: BundleLoadPhase): Promise<OperationResult<void>> {
        const acquired: CocosBundleLease[] = [];
        let completed = false;
        try {
            for (const entry of createBundleLoadPlan()) {
                if (entry.phase !== phase) {
                    continue;
                }
                const result = await this.bundleLoader.acquire(entry.name);
                if (!result.ok) {
                    return result;
                }
                if (this.disposed) {
                    result.value.dispose();
                    return fail(new DomainError('Project is disposed', 'project-disposed'));
                }
                acquired.push(result.value);
                this.bundleLeases.add(result.value);
            }
            completed = true;
            return succeed(undefined);
        } finally {
            if (!completed) {
                for (const lease of acquired.reverse()) {
                    if (this.bundleLeases.delete(lease)) {
                        lease.dispose();
                    }
                }
            }
        }
    }

    public advance(deltaSeconds: number): number {
        return this.scheduler.advance(deltaSeconds);
    }

    public async dispose(): Promise<OperationResult<void>> {
        this.disposed = true;
        this.bundlePhases.clear();
        const failures: unknown[] = [];

        try {
            this.asyncTasks.cancelAll('project-disposed');
        } catch (error: unknown) {
            const message =
                error instanceof Error ? error.message : 'Async task cancellation failed';
            failures.push(new DomainError(message, 'project-async-cancellation-error'));
        }

        runCleanup(failures, () => {
            const listener = this.inputListener;
            this.inputListener = null;
            listener?.dispose();
        });

        // Registered modules stop and dispose while the ports they use are still open.
        try {
            const result = await this.registry.disposeAll();
            if (!result.ok) {
                failures.push(result.error);
            }
        } catch (error: unknown) {
            failures.push(error);
        }

        this.arpgRuntime = null;
        runCleanup(failures, () => this.uiPresenter.dispose());
        runCleanup(failures, () => this.assetScope.dispose());
        runCleanup(failures, () => this.nodePool.clear());
        runCleanup(failures, () => this.scheduler.clear());
        this.started = false;
        runCleanup(failures, () => this.audioBackend.dispose());
        for (const lease of Array.from(this.bundleLeases).reverse()) {
            this.bundleLeases.delete(lease);
            runCleanup(failures, () => lease.dispose());
        }

        return disposalResult(failures);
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
            platform: this.platform,
            userAssetPersistence: this.userAssetPersistence,
            questPersistence: this.questPersistence,
            redDotPersistence: this.redDotPersistence,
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

    private configureSettings(definitions: ReadonlyMap<string, SettingDefinitionConfig>): void {
        for (const definition of definitions.values()) {
            const token = createSettingToken(definition);
            this.settingsRegistry.register(token);
            this.settingsTokens.set(definition.id, token);
        }

        const master = this.settingsTokens.get('setting.audio.master');
        if (master !== undefined) {
            this.audio.setMasterVolume(Number(this.settings.get(master)));
            this.settings.observe(master, () => {
                this.audio.setMasterVolume(Number(this.settings.get(master)));
            });
        }

        const locale = this.settingsTokens.get('setting.localization.locale');
        if (locale !== undefined) {
            this.settings.observe(locale, () => {
                this.applyLocaleSetting(locale);
            });
            this.applyLocaleSetting(locale);
        }
    }

    private applyLocaleSetting(locale: SettingToken<unknown>): void {
        const result = this.localization.setLocale(String(this.settings.get(locale)));
        if (!result.ok) {
            throw result.error;
        }
    }
}

function runCleanup(failures: unknown[], operation: () => void): void {
    try {
        operation();
    } catch (error: unknown) {
        failures.push(error);
    }
}

function disposalResult(failures: readonly unknown[]): OperationResult<void> {
    if (failures.length === 0) {
        return succeed(undefined);
    }
    const [only] = failures;
    if (failures.length === 1 && only instanceof DomainError) {
        return fail(only);
    }
    const cause = new AggregateError(failures, 'Project disposal failed');
    return fail(new DomainError(cause.message, 'project-dispose-error', { cause }));
}

function createSettingToken(definition: SettingDefinitionConfig): SettingToken<unknown> {
    switch (definition.type) {
        case 'number': {
            const defaultValue = Number(definition.defaultValue);
            return new SettingToken<unknown>(definition.id, defaultValue, {
                validate: (value) =>
                    typeof value === 'number' &&
                    Number.isFinite(value) &&
                    value >= definition.minValue &&
                    value <= definition.maxValue,
            });
        }
        case 'bool':
            return new SettingToken<unknown>(definition.id, definition.defaultValue === 'TRUE', {
                validate: (value) => typeof value === 'boolean',
            });
        case 'string':
            return new SettingToken<unknown>(definition.id, definition.defaultValue, {
                validate: (value) =>
                    typeof value === 'string' &&
                    (definition.options.length === 0 || definition.options.includes(value)),
            });
        default:
            throw new DomainError(
                `Invalid setting type: ${definition.type}`,
                'invalid-setting-type',
            );
    }
}

function asDynamicEventBus(events: EventBus<ArpgEventMap>): EventBus<Record<string, object>> {
    // Module installers subscribe with Excel-driven event names, so widen the closed event map here.
    return events as unknown as EventBus<Record<string, object>>;
}
