import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vitest/config';

const frameworkModule = (name: string): string =>
    fileURLToPath(new URL(`./assets/scripts/framework/modules/${name}`, import.meta.url));
const frameworkAdapter = (name: string): string =>
    fileURLToPath(new URL(`./assets/scripts/framework/adapters/${name}`, import.meta.url));

export default defineConfig({
    resolve: {
        alias: {
            '@framework/kernel': fileURLToPath(
                new URL('./assets/scripts/framework/kernel', import.meta.url),
            ),
            '@framework/public': fileURLToPath(
                new URL('./assets/scripts/framework/public', import.meta.url),
            ),
            '@framework/cocos': frameworkAdapter('cocos'),
            '@framework/platform': frameworkAdapter('platform'),
            '@framework/web': frameworkAdapter('platform/web'),
            '@framework/bytedance': frameworkAdapter('platform/bytedance'),
            '@framework/wechat': frameworkAdapter('platform/wechat'),
            '@framework/app-lifecycle': frameworkModule('app-lifecycle'),
            '@framework/audio': frameworkModule('audio'),
            '@framework/guide': frameworkModule('guide'),
            '@framework/input': frameworkModule('input'),
            '@framework/localization': frameworkModule('localization'),
            '@framework/quest': frameworkModule('quest'),
            '@framework/reddot': frameworkModule('reddot'),
            '@framework/reward': frameworkModule('reward'),
            '@framework/rules': frameworkModule('rules'),
            '@framework/settings': frameworkModule('settings'),
            '@framework/ui-flow': frameworkModule('ui-flow'),
            '@framework/user-asset': frameworkModule('user-asset'),
        },
    },
    test: {
        include: ['tests/**/*.test.ts'],
        environment: 'node',
    },
});
