import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { ArpgGuidePresenter } from '../../../assets/scripts/features/arpg/ui/ArpgGuidePresenter';
import { GuideService } from '../../../assets/scripts/framework/modules/guide';
import { InputService } from '../../../assets/scripts/framework/modules/input';

interface GuideConfig {
    readonly id: string;
    readonly order: number;
    readonly stepId: string;
    readonly blockGameplay: boolean;
}

describe('新手引导内容', () => {
    it('完成移动和攻击前阻塞玩法，全部步骤后解除', async () => {
        const entries = await readJson<readonly GuideConfig[]>(
            join(process.cwd(), 'assets/bundles/config-arpg/config/arpg/guidance/Guide.json'),
        );
        const steps = [...entries]
            .sort((left, right) => left.order - right.order)
            .map((entry) => entry.stepId);
        const input = new InputService();
        const presenter = new ArpgGuidePresenter();
        const guide = new GuideService({
            steps,
            input,
            presenter,
        });

        await guide.start('guide.intro');
        expect(guide.isGameplayBlocked()).toBe(true);
        expect(presenter.currentStep).toBe('move');
        await guide.advance('move');
        expect(guide.isGameplayBlocked()).toBe(true);
        await guide.advance('attack');
        await guide.advance('skill');
        await guide.advance('loot');
        await guide.advance('boss');
        expect(guide.isGameplayBlocked()).toBe(false);
        expect(guide.isCompleted()).toBe(true);
    });
});

async function readJson<T>(path: string): Promise<T> {
    return JSON.parse(await readFile(path, 'utf8')) as T;
}
