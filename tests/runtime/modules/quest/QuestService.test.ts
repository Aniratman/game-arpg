import { describe, expect, it } from 'vitest';

import { QuestService, QuestState } from '@framework/quest';

describe('任务模块', () => {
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
