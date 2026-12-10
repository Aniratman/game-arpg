import { describe, expect, it } from 'vitest';

import system from '../../../assets/bundles/config-common/tables/shared/config/System.json';
import settings from '../../../assets/bundles/config-common/tables/shared/settings/SettingDefinition.json';
import { ArpgGameRuntime } from '../../../assets/scripts/features/arpg/application/ArpgGameRuntime';
import type { ArpgContent } from '../../../assets/scripts/features/arpg/content/ArpgContent';
import type { ArpgEventMap } from '../../../assets/scripts/features/arpg/domain/ArpgEventMap';

import type { GuidePresenter } from '@framework/guide';
import { InputService } from '@framework/input';
import { EventBus, FixedStepScheduler } from '@framework/kernel';
import { QuestModule, QuestState } from '@framework/quest';

describe('ARPG game runtime', () => {
    it('keeps movement available during the attack tutorial so the player can reach a target', async () => {
        const content = createContent();
        const input = new InputService();
        const runtime = new ArpgGameRuntime({
            content: {
                ...content,
                guides: new Map(
                    Array.from(content.guides, ([key, row]) => [
                        key,
                        row.stepId === 'attack' ? { ...row, blockGameplay: true } : row,
                    ]),
                ),
            },
            input,
            events: new EventBus<ArpgEventMap>(),
        });
        await runtime.start();
        await runtime.recordMoved();
        expect(runtime.guide.currentStep).toBe('attack');
        input.setActionValue('move.x', 1);
        input.setActionValue('attack', true);
        input.setActionValue('skill.primary', true);

        expect(input.getSnapshot().get('move', { x: 0, y: 0 })).toEqual({ x: 1, y: 0 });
        expect(input.getSnapshot().actions.get('attack')).toBe(true);
        expect(input.getSnapshot().actions.get('skill.primary')).toBe(false);
    });
    it('completes a boss quest and grants a selected reward', async () => {
        let currentStep: string | null = null;
        const presenter: GuidePresenter = {
            showStep: async (stepId) => {
                currentStep = stepId;
            },
            hideStep: async () => {
                currentStep = null;
            },
        };
        const events = new EventBus<ArpgEventMap>();
        const runtime = new ArpgGameRuntime({
            content: createContent(),
            input: new InputService(),
            events,
            guidePresenter: presenter,
        });
        const questModule = new QuestModule(runtime.quests);
        await questModule.install({
            runtimeVersion: 'test',
            events: events as unknown as EventBus<Record<string, object>>,
            scheduler: new FixedStepScheduler({
                stepSeconds: 1 / 60,
                maxCatchUpSteps: 3,
            }),
        });

        await runtime.start();
        expect(runtime.guide.isGameplayBlocked()).toBe(true);
        expect(runtime.rules.evaluate('boss.unlocked')).toBe(false);
        runtime.conditions.set('boss.unlocked', true);
        expect(runtime.rules.evaluate('boss.unlocked')).toBe(true);
        expect(currentStep).toBe('move');
        await runtime.recordMoved();
        expect(runtime.guide.isGameplayBlocked()).toBe(false);
        expect(currentStep).toBe('attack');
        await runtime.recordAttacked();
        expect(currentStep).toBe('boss');
        await runtime.recordEnemyDefeated('enemy.dungeon-warden');

        expect(runtime.quests.getState('quest.defeat-warden')).toBe(QuestState.Completed);
        expect(runtime.guide.isCompleted()).toBe(true);

        const options = runtime.offerRewards('reward-test', 'loot.boss', 7);
        expect(options).toHaveLength(3);
        expect(await runtime.chooseReward(0)).toBe(true);
        expect(runtime.assets.count('container.currency', 'currency.gold')).toBeGreaterThan(0);
    });
});

function createContent(): ArpgContent {
    const map = <T extends { readonly id: string }>(entries: readonly T[]) =>
        new Map(entries.map((entry) => [entry.id, entry]));

    return {
        system,
        weapons: map([]),
        skills: map([]),
        floors: map([]),
        enemies: map([]),
        rooms: map([]),
        lootTables: map([
            {
                id: 'loot.boss',
                goldMin: 10,
                goldMax: 20,
                equipmentChance: 1,
                relicChance: 1,
                equipmentPool: ['equipment.iron-helm'],
                relicPool: ['relic.iron-heart'],
            },
        ]),
        localization: {
            defaultLocale: 'zh-CN',
            locales: {
                'zh-CN': {},
            },
            fallbacks: {
                'zh-CN': [],
            },
        },
        equipment: map([]),
        relics: map([]),
        quests: map([
            {
                id: 'quest.defeat-warden',
                title: 'Defeat the Warden',
                dependsOn: '',
                rewardId: '',
                autoComplete: true,
            },
        ]),
        questObjectives: map([
            {
                id: 'objective.defeat-warden',
                questId: 'quest.defeat-warden',
                event: 'enemy:defeated',
                target: 'enemy.dungeon-warden',
                count: 1,
                hidden: false,
                order: 1,
            },
        ]),
        rewards: map([]),
        guides: map([
            {
                id: 'guide.move',
                order: 1,
                stepId: 'move',
                title: 'Move',
                action: 'move',
                targetKey: 'move',
                blockGameplay: true,
            },
            {
                id: 'guide.attack',
                order: 2,
                stepId: 'attack',
                title: 'Attack',
                action: 'attack',
                targetKey: 'attack',
                blockGameplay: false,
            },
            {
                id: 'guide.boss',
                order: 3,
                stepId: 'boss',
                title: 'Defeat the Warden',
                action: 'boss',
                targetKey: 'enemy.dungeon-warden',
                blockGameplay: false,
            },
        ]),
        audioRoutes: new Map(),
        uiRoutes: new Map(),
        redDots: map([
            {
                id: 'reddot.boss',
                parentId: '',
                conditionKey: 'boss.unlocked',
                mode: 'dot',
                aggregation: 'any',
                visibleByDefault: false,
                priority: 1,
            },
        ]),
        conditions: map([
            {
                id: 'boss.unlocked',
                type: 'compare',
                provider: 'boss.unlocked',
                operator: 'eq',
                value: 'true',
                event: '',
                count: 0,
                condition: '',
                conditions: [],
            },
        ]),
        settings,
        assetDefinitions: map([
            {
                id: 'currency.gold',
                assetCode: '0x12280001',
                domain: 2,
                kind: 10,
                displayName: 'Gold',
                containerId: 'container.currency',
                stackLimit: 999999,
            },
            {
                id: 'equipment.iron-helm',
                assetCode: '0x11100002',
                domain: 1,
                kind: 4,
                displayName: 'Iron Helm',
                containerId: 'container.equipment',
                stackLimit: 1,
            },
            {
                id: 'relic.iron-heart',
                assetCode: '0x13080002',
                domain: 3,
                kind: 2,
                displayName: 'Iron Heart',
                containerId: 'container.backpack',
                stackLimit: 99,
            },
        ]),
        assetContainers: map([
            {
                id: 'container.currency',
                capacity: 8,
                policyId: 'policy.currency',
                displayName: 'Currency',
            },
            {
                id: 'container.equipment',
                capacity: 12,
                policyId: 'policy.unique',
                displayName: 'Equipment',
            },
            {
                id: 'container.backpack',
                capacity: 60,
                policyId: 'policy.stackable',
                displayName: 'Backpack',
            },
        ]),
        assetPolicies: map([
            {
                id: 'policy.currency',
                allowStacking: true,
                allowNegative: false,
                allowInstance: false,
            },
            {
                id: 'policy.unique',
                allowStacking: false,
                allowNegative: false,
                allowInstance: true,
            },
            {
                id: 'policy.stackable',
                allowStacking: true,
                allowNegative: false,
                allowInstance: false,
            },
        ]),
    };
}
