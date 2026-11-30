export interface PoolLease<T> {
    readonly value: T;
    release(): void;
}

export interface ViewPool<T> {
    acquire(): PoolLease<T>;
}

export class ViewPoolPolicy<T> {
    private readonly active = new Map<string, PoolLease<T>>();
    private acquireCount = 0;

    public constructor(private readonly pool: ViewPool<T>) {}

    public acquire(key: string): T {
        const existing = this.active.get(key);
        if (existing !== undefined) {
            return existing.value;
        }
        const lease = this.pool.acquire();
        this.active.set(key, lease);
        this.acquireCount += 1;
        return lease.value;
    }

    public release(key: string): void {
        const lease = this.active.get(key);
        if (lease === undefined) {
            return;
        }
        this.active.delete(key);
        lease.release();
    }

    public releaseAll(): void {
        for (const key of Array.from(this.active.keys())) {
            this.release(key);
        }
    }

    public get poolAcquireCount(): number {
        return this.acquireCount;
    }

    public get activeCount(): number {
        return this.active.size;
    }

    public get activeKeys(): readonly string[] {
        return Array.from(this.active.keys());
    }
}
