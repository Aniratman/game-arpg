export interface IdleRules {
    readonly cycleSeconds: number;
    readonly unitsPerCycle: number;
    readonly baseUpgradeCost: number;
    readonly maxLevel: number;
    readonly maxOfflineSeconds: number;
}

export interface IdleSnapshot {
    readonly level: number;
    readonly credits: number;
    readonly pending: number;
    readonly accountedAt: number;
}

export class IdleWorkshop {
    private progress: IdleSnapshot;

    public constructor(
        public readonly rules: IdleRules,
        now: number,
        saved?: IdleSnapshot,
    ) {
        this.progress =
            saved === undefined
                ? { level: 1, credits: 0, pending: 0, accountedAt: now }
                : { ...saved, level: Math.min(saved.level, rules.maxLevel) };
        this.advance(now);
    }

    public get snapshot(): IdleSnapshot {
        return this.progress;
    }

    public get upgradeCost(): number | undefined {
        return this.progress.level >= this.rules.maxLevel
            ? undefined
            : this.rules.baseUpgradeCost * this.progress.level;
    }

    public advance(now: number): boolean {
        const elapsed = now - this.progress.accountedAt;
        const cycle = this.rules.cycleSeconds * 1000;
        const eligible = Math.min(elapsed, this.rules.maxOfflineSeconds * 1000);
        const cycles = Math.floor(eligible / cycle);
        if (cycles <= 0) {
            return false;
        }
        const earned = cycles * this.rules.unitsPerCycle * this.progress.level;
        this.progress = {
            ...this.progress,
            pending: Math.min(Number.MAX_SAFE_INTEGER, this.progress.pending + earned),
            accountedAt: now - (eligible % cycle),
        };
        return true;
    }

    public claim(now: number): boolean {
        this.advance(now);
        if (this.progress.pending === 0) {
            return false;
        }
        this.progress = {
            ...this.progress,
            credits: Math.min(
                Number.MAX_SAFE_INTEGER,
                this.progress.credits + this.progress.pending,
            ),
            pending: 0,
        };
        return true;
    }

    public upgrade(now: number): boolean {
        this.advance(now);
        const cost = this.upgradeCost;
        if (cost === undefined || this.progress.credits < cost) {
            return false;
        }
        this.progress = {
            ...this.progress,
            credits: this.progress.credits - cost,
            level: this.progress.level + 1,
            accountedAt: Math.max(now, this.progress.accountedAt),
        };
        return true;
    }
}

export function isIdleSnapshot(value: unknown): value is IdleSnapshot {
    return (
        isIntegerRecord(value, ['level', 'credits', 'pending', 'accountedAt']) &&
        typeof value.level === 'number' &&
        value.level > 0
    );
}

export function isIdleRules(value: unknown): value is IdleRules {
    if (
        !isIntegerRecord(
            value,
            ['cycleSeconds', 'unitsPerCycle', 'baseUpgradeCost', 'maxLevel', 'maxOfflineSeconds'],
            1,
        )
    ) {
        return false;
    }
    return (
        typeof value.cycleSeconds === 'number' &&
        typeof value.maxOfflineSeconds === 'number' &&
        typeof value.unitsPerCycle === 'number' &&
        typeof value.baseUpgradeCost === 'number' &&
        typeof value.maxLevel === 'number' &&
        value.maxOfflineSeconds >= value.cycleSeconds &&
        Number.isSafeInteger(value.maxOfflineSeconds * 1000) &&
        Number.isSafeInteger(value.baseUpgradeCost * value.maxLevel) &&
        Number.isSafeInteger(
            Math.floor(value.maxOfflineSeconds / value.cycleSeconds) *
                value.unitsPerCycle *
                value.maxLevel,
        )
    );
}

function isIntegerRecord(
    value: unknown,
    keys: readonly string[],
    minimum = 0,
): value is Record<string, unknown> {
    if (typeof value !== 'object' || value === null) {
        return false;
    }
    return keys.every((key) => {
        const field: unknown = Object.getOwnPropertyDescriptor(value, key)?.value;
        return typeof field === 'number' && Number.isSafeInteger(field) && field >= minimum;
    });
}
