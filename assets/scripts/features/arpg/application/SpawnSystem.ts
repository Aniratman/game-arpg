import { EventBus, SeededRandom } from '../../../framework/kernel';

export interface EnemySpawnDefinition {
    readonly enemyId: string;
    readonly weight: number;
}

export interface SpawnRequest {
    readonly spawnId: string;
    readonly roomId: string;
    readonly enemyId: string;
    readonly wave: number;
}

interface SpawnEvents extends Record<string, object> {
    'spawn:room-populated': {
        readonly roomId: string;
        readonly count: number;
    };
    'spawn:room-cleared': {
        readonly roomId: string;
    };
}

/**
 * 生成敌人刷新请求，不创建任何 Creator 节点。
 *
 * 调用示例：`spawn.spawnRoom('room-1', 42, pool, 3, 6)`。
 * 注意事项：视图层消费 SpawnRequest 并从节点池取对象。
 */
export class SpawnSystem {
    private readonly events = new EventBus<SpawnEvents>();
    private readonly active = new Map<string, number>();

    public spawnRoom(
        roomId: string,
        seed: number,
        pool: readonly EnemySpawnDefinition[],
        minCount: number,
        maxCount: number,
    ): readonly SpawnRequest[] {
        if (pool.length === 0 || minCount < 0 || maxCount < minCount) {
            throw new Error('Invalid spawn configuration');
        }

        const random = new SeededRandom(seed);
        const count = random.nextInt(minCount, maxCount);
        const requests: SpawnRequest[] = [];
        for (let index = 0; index < count; index += 1) {
            requests.push({
                spawnId: `${roomId}-spawn-${index + 1}`,
                roomId,
                enemyId: pickWeighted(pool, random),
                wave: 1,
            });
        }
        this.active.set(roomId, requests.length);
        this.events.emit('spawn:room-populated', {
            roomId,
            count: requests.length,
        });
        return requests;
    }

    public markEnemyDefeated(roomId: string): void {
        const remaining = Math.max(0, (this.active.get(roomId) ?? 0) - 1);
        if (remaining === 0) {
            this.active.delete(roomId);
            this.events.emit('spawn:room-cleared', {
                roomId,
            });
            return;
        }
        this.active.set(roomId, remaining);
    }

    public getRemaining(roomId: string): number {
        return this.active.get(roomId) ?? 0;
    }

    public onRoomCleared(listener: (event: SpawnEvents['spawn:room-cleared']) => void): void {
        this.events.on('spawn:room-cleared', listener);
    }
}

function pickWeighted(pool: readonly EnemySpawnDefinition[], random: SeededRandom): string {
    const total = pool.reduce((sum, entry) => sum + Math.max(0, entry.weight), 0);
    if (total <= 0) {
        throw new Error('Enemy spawn pool must contain a positive weight');
    }
    let roll = random.next() * total;
    for (const entry of pool) {
        roll -= Math.max(0, entry.weight);
        if (roll <= 0) {
            return entry.enemyId;
        }
    }
    const last = pool.at(-1);
    if (last === undefined) {
        throw new Error('Enemy spawn pool is empty');
    }
    return last.enemyId;
}
