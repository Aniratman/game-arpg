import { describe, expect, it } from 'vitest';

import { QuestService, QuestState } from '@framework/modules/quest';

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
});
