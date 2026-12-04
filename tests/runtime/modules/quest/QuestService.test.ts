import { describe, expect, it } from 'vitest';

import { succeed } from '@framework/kernel';
import { QuestService, QuestState } from '@framework/quest';
import { RewardService } from '@framework/reward';

const rewardQuestDefinitions = {
    main: {
        objectives: [{ id: 'kill', event: 'entity:died', count: 1 }],
        rewards: [{ kind: 'gold', amount: 10 }],
    },
};

describe('任务模块', () => {
    it('leaves a completed quest claimable when its configured reward has no service', async () => {
        const quests = new QuestService(rewardQuestDefinitions);
        await quests.activate('main');
        await quests.advanceObjective('kill', 1);

        const result = await quests.claimReward('main');

        expect(result).toMatchObject({ ok: false, error: { code: 'missing-reward-service' } });
        expect(quests.getState('main')).toBe(QuestState.Completed);
    });

    it('allows claiming a quest that has no rewards', async () => {
        const quests = new QuestService({
            main: { ...rewardQuestDefinitions.main, rewards: [] },
        });
        await quests.activate('main');
        await quests.advanceObjective('kill', 1);

        expect((await quests.claimReward('main')).ok).toBe(true);
        expect(quests.getState('main')).toBe(QuestState.Rewarded);
    });

    it('applies concurrent claims once and emits one state change', async () => {
        let balance = 0;
        const rewards = new RewardService([
            {
                kind: 'gold',
                async prepare(grant) {
                    return succeed({ kind: grant.kind, data: grant.amount });
                },
                async commit(reservation) {
                    if (typeof reservation.data === 'number') {
                        balance += reservation.data;
                    }
                    return succeed(undefined);
                },
                async rollback() {},
            },
        ]);
        const quests = new QuestService(rewardQuestDefinitions, rewards);
        await quests.activate('main');
        await quests.advanceObjective('kill', 1);
        const changes: (QuestState | null)[] = [];
        quests.observeChanges(() => changes.push(quests.getState('main')));

        const results = await Promise.all([quests.claimReward('main'), quests.claimReward('main')]);

        expect(results.every((result) => result.ok)).toBe(true);
        expect(balance).toBe(10);
        expect(changes).toEqual([QuestState.Rewarded]);
    });

    it('顺序任务必须完成全部目标', async () => {
        const quests = new QuestService({
            main: {
                objectives: [
                    { id: 'kill', event: 'entity:died', count: 2 },
                    { id: 'boss', event: 'boss:defeated', count: 1 },
                ],
            },
        });

        await quests.activate('main');
        await quests.advanceObjective('kill', 2);

        expect(quests.getState('main')).toBe(QuestState.Active);

        await quests.advanceObjective('boss', 1);
        expect(quests.getState('main')).toBe(QuestState.Completed);
    });

    it('依赖任务在事件目标匹配后解锁，并可恢复存档快照', async () => {
        const definitions = {
            main: {
                objectives: [
                    {
                        id: 'defeat-boss',
                        event: 'entity:died',
                        target: 'enemy.boss',
                        count: 1,
                    },
                ],
            },
            followUp: {
                dependsOn: 'main',
                objectives: [
                    {
                        id: 'open-chest',
                        event: 'room:chest-opened',
                        count: 1,
                    },
                ],
            },
        };
        const quests = new QuestService(definitions);

        await quests.activate('followUp');
        expect(quests.getState('followUp')).toBe(QuestState.Inactive);

        await quests.activate('main');
        await quests.handleEvent('entity:died', { entityId: 'enemy.boss' });

        expect(quests.getState('main')).toBe(QuestState.Completed);
        expect(quests.getState('followUp')).toBe(QuestState.Active);

        const restored = new QuestService(definitions);
        const result = restored.restoreSnapshot(quests.exportSnapshot());

        expect(result.ok).toBe(true);
        expect(restored.getState('main')).toBe(QuestState.Completed);
        expect(restored.getState('followUp')).toBe(QuestState.Active);
    });

    it('可关闭目标达成后的自动完成并要求显式提交', async () => {
        const quests = new QuestService({
            manual: {
                autoComplete: false,
                objectives: [
                    {
                        id: 'equip',
                        event: 'equipment:equipped',
                        count: 1,
                    },
                ],
            },
        });

        await quests.activate('manual');
        await quests.handleEvent('equipment:equipped', {
            equipmentId: 'equipment.iron-helm',
        });
        expect(quests.getState('manual')).toBe(QuestState.Active);

        const result = await quests.complete('manual');
        expect(result.ok).toBe(true);
        expect(quests.getState('manual')).toBe(QuestState.Completed);
    });
});
