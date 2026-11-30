import { Node } from 'cc';

import { CocosAudioBackend } from '../cocos/CocosAudioBackend';
import { CocosBundleLoader } from '../cocos/CocosBundleLoader';
import { CocosInputSource } from '../cocos/CocosInputSource';
import { CocosNodePool } from '../cocos/CocosNodePool';
import { CocosSaveStorage } from '../cocos/CocosSaveStorage';
import { CocosSettingsPersistence } from '../cocos/CocosSettingsPersistence';
import { CocosUiPresenter } from '../cocos/CocosUiPresenter';
import { ArpgGameRuntime } from '../features/arpg/application/ArpgGameRuntime';
import type { ArpgContent } from '../features/arpg/content/ArpgContent';
import { ArpgGuidePresenter } from '../features/arpg/ui/ArpgGuidePresenter';
import { ArpgUiRoutes } from '../features/arpg/ui/UiKeys';
import { ModuleRegistry, RandomStreams } from '../framework/kernel';
import type { Disposable, GameModule, OperationResult } from '../framework/kernel';
import { AppLifecycleModule, AppLifecycleService } from '../framework/modules/app-lifecycle';
import { AudioModule, AudioService } from '../framework/modules/audio';
import { GuideModule } from '../framework/modules/guide';
import { InputModule, InputService } from '../framework/modules/input';
import { LocalizationModule, LocalizationService } from '../framework/modules/localization';
import { QuestModule } from '../framework/modules/quest';
import { RedDotModule } from '../framework/modules/reddot';
import { RewardModule } from '../framework/modules/reward';
import { RulesModule } from '../framework/modules/rules';
import { SettingsModule, SettingsRegistry, SettingsService } from '../framework/modules/settings';
import { NavigationService, NotificationService, UIFlowModule } from '../framework/modules/ui-flow';
import { UserAssetModule } from '../framework/modules/user-asset';
import { RUNTIME_VERSION } from '../framework/public';
import { WechatPlatformModule } from '../platform/WechatPlatformModule';
import { WechatPlatformService } from '../platform/WechatPlatformService';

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
    public readonly storage = new CocosSaveStorage();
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
        this.nodePool = new CocosNodePool(root, 256);
        this.wechatPlatform = WechatPlatformService.create(this.appLifecycle);

        this.registerModules();
    }

    public configureArpg(content: ArpgContent): ArpgGameRuntime {
        if (this.started || this.arpgRuntime !== null) {
            throw new Error('ARPG runtime must be configured once before startup');
        }

        const runtime = new ArpgGameRuntime({
            content,
            input: this.input,
            guidePresenter: new ArpgGuidePresenter(),
        });
        this.arpgRuntime = runtime;
        this.register('user-asset', ['app-lifecycle'], () => new UserAssetModule(runtime.assets));
        this.register('reddot', [], () => new RedDotModule(runtime.redDots));
        this.register('reward', ['user-asset'], () => new RewardModule(runtime.rewards));
        this.register('quest', ['reward'], () => new QuestModule(runtime.quests));
        this.register('guide', ['input'], () => new GuideModule(runtime.guide));
        this.register('rules', [], () => new RulesModule(runtime.rules));
        return runtime;
    }

    public async start(): Promise<OperationResult<void>> {
        if (this.started) {
            return {
                ok: true,
                value: undefined,
            };
        }

        const result = await this.registry.startAll({
            runtimeVersion: RUNTIME_VERSION,
        });
        if (result.ok) {
            this.inputListener = this.inputSource.start();
            this.started = true;
        }
        return result;
    }

    public async dispose(): Promise<OperationResult<void>> {
        this.inputListener?.dispose();
        this.inputListener = null;
        this.uiPresenter.dispose();
        this.nodePool.clear();
        this.started = false;
        const result = await this.registry.disposeAll();
        this.arpgRuntime = null;
        return result;
    }

    private registerModules(): void {
        this.register('app-lifecycle', [], () => new AppLifecycleModule(this.appLifecycle));
        this.register('settings', ['app-lifecycle'], () => new SettingsModule(this.settings));
        this.register('localization', [], () => new LocalizationModule(this.localization));
        this.register('input', [], () => new InputModule(this.input));
        this.register('audio', ['app-lifecycle'], () => new AudioModule(this.audio));
        this.register(
            'wechat-platform',
            ['app-lifecycle'],
            () => new WechatPlatformModule(this.wechatPlatform),
        );
        this.register(
            'ui-flow',
            ['app-lifecycle', 'wechat-platform'],
            () => new UIFlowModule(this.navigation, this.notifications),
        );
    }

    private register(id: string, dependencies: readonly string[], create: () => GameModule): void {
        const result = this.registry.register({
            manifest: {
                id,
                version: '0.1.0',
                dependencies,
            },
            create,
        });
        if (!result.ok) {
            throw result.error;
        }
    }
}
