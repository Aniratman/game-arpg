import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { RedDotService } from '../../../assets/scripts/framework/modules/reddot';
import type {
    RedDotAggregation,
    RedDotMode,
} from '../../../assets/scripts/framework/modules/reddot';

interface RedDotConfig {
    readonly id: string;
    readonly parentId: string;
    readonly mode: RedDotMode;
    readonly aggregation: RedDotAggregation;
}

describe('红点配置', () => {
    it('按父子关系聚合未读数量', async () => {
        const entries = await readJson<readonly RedDotConfig[]>(
            join(process.cwd(), 'assets/bundles/config-arpg/config/arpg/ui/RedDot.json'),
        );
        const service = new RedDotService(
            entries.map((entry) => ({
                id: entry.id,
                parentId: entry.parentId.length === 0 ? null : entry.parentId,
                mode: entry.mode,
                aggregation: entry.aggregation,
            })),
        );

        service.setCount('reddot.quests', 2);
        service.setCount('reddot.skills', 3);
        expect(service.get('reddot.main')).toMatchObject({
            count: 1,
            isNew: true,
        });
        service.markRead('reddot.main');
        expect(service.get('reddot.quests')?.isNew).toBe(false);
    });
});

async function readJson<T>(path: string): Promise<T> {
    return JSON.parse(await readFile(path, 'utf8')) as T;
}
