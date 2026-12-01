import type { ArpgGameRuntime } from '../features/arpg/application/ArpgGameRuntime';
import type { ProjectModuleId } from '../generated/project/ProjectManifest';

import type { ProjectModuleFactory } from './ProjectModuleCatalog';

import { AppLifecycleModule } from '@framework/app-lifecycle';
import type { AppLifecycleService } from '@framework/app-lifecycle';
import { AudioModule } from '@framework/audio';
import type { AudioService } from '@framework/audio';
import { GuideModule } from '@framework/guide';
import { InputModule } from '@framework/input';
import type { InputService } from '@framework/input';
import { LocalizationModule } from '@framework/localization';
import type { LocalizationService } from '@framework/localization';
import { QuestModule } from '@framework/quest';
import type { QuestPersistence } from '@framework/quest';
import { RedDotModule } from '@framework/reddot';
import type { RedDotPersistence } from '@framework/reddot';
import { RewardModule } from '@framework/reward';
import { RulesModule } from '@framework/rules';
import { SettingsModule } from '@framework/settings';
import type { SettingsService } from '@framework/settings';
import {
    LoadingService,
    NavigationService,
    NotificationService,
    UIFlowModule,
} from '@framework/ui-flow';
import { UserAssetModule } from '@framework/user-asset';
import type { UserAssetPersistence } from '@framework/user-asset';
import { WechatPlatformModule } from '@framework/wechat';
import type { WechatPlatformService } from '@framework/wechat';

export interface ProjectModuleFactoryContext {
    readonly appLifecycle: AppLifecycleService;
    readonly settings: SettingsService;
    readonly localization: LocalizationService;
    readonly input: InputService;
    readonly audio: AudioService;
    readonly navigation: NavigationService;
    readonly notifications: NotificationService;
    readonly loading: LoadingService;
    readonly wechatPlatform: WechatPlatformService | null;
    readonly userAssetPersistence: UserAssetPersistence;
    readonly questPersistence: QuestPersistence;
    readonly redDotPersistence: RedDotPersistence;
    readonly arpgRuntime: ArpgGameRuntime;
}

export const PROJECT_MODULE_FACTORIES = {
    'app-lifecycle': (context) => new AppLifecycleModule(context.appLifecycle),
    settings: (context) =>
        new SettingsModule(context.settings, {
            migrations: {
                0: (values) => values,
            },
        }),
    localization: (context) => new LocalizationModule(context.localization),
    input: (context) => new InputModule(context.input),
    audio: (context) => new AudioModule(context.audio),
    'wechat-platform': (context) => new WechatPlatformModule(context.wechatPlatform),
    'ui-flow': (context) =>
        new UIFlowModule(context.navigation, context.notifications, context.loading),
    'user-asset': (context) =>
        new UserAssetModule(context.arpgRuntime.assets, context.userAssetPersistence),
    reddot: (context) =>
        new RedDotModule(
            context.arpgRuntime.redDots,
            context.redDotPersistence,
            context.arpgRuntime.rules,
        ),
    reward: (context) => new RewardModule(context.arpgRuntime.rewards),
    quest: (context) => new QuestModule(context.arpgRuntime.quests, context.questPersistence),
    guide: (context) => new GuideModule(context.arpgRuntime.guide),
    rules: (context) => new RulesModule(context.arpgRuntime.rules),
} satisfies Readonly<Record<ProjectModuleId, ProjectModuleFactory<ProjectModuleFactoryContext>>>;
