export interface SpatialEntry {
    readonly id: string;
    readonly x: number;
    readonly y: number;
    readonly radius: number;
}

/**
 * 固定网格空间索引。
 *
 * 调用示例：`hash.insert({ id, x, y, radius }); hash.query(x, y, range);`
 * 性能说明：查询只遍历半径覆盖的网格，适合固定 2D 竞技场。
 */
export class SpatialHash {
    private readonly cells = new Map<string, Set<string>>();
    private readonly entries = new Map<string, SpatialEntry>();

    public constructor(private readonly cellSize: number) {
        if (cellSize <= 0) {
            throw new Error('SpatialHash cellSize must be positive');
        }
    }

    public insert(entry: SpatialEntry): void {
        this.remove(entry.id);
        this.entries.set(entry.id, entry);
        for (const key of this.coveredCells(entry.x, entry.y, entry.radius)) {
            const bucket = this.cells.get(key) ?? new Set<string>();
            bucket.add(entry.id);
            this.cells.set(key, bucket);
        }
    }

    public remove(id: string): void {
        const entry = this.entries.get(id);
        if (entry === undefined) {
            return;
        }
        for (const key of this.coveredCells(entry.x, entry.y, entry.radius)) {
            this.cells.get(key)?.delete(id);
        }
        this.entries.delete(id);
    }

    public query(x: number, y: number, radius: number): readonly SpatialEntry[] {
        const ids = new Set<string>();
        for (const key of this.coveredCells(x, y, radius)) {
            for (const id of this.cells.get(key) ?? []) {
                ids.add(id);
            }
        }

        return Array.from(ids)
            .map((id) => this.entries.get(id))
            .filter((entry): entry is SpatialEntry => entry !== undefined)
            .filter((entry) => Math.hypot(entry.x - x, entry.y - y) <= entry.radius + radius)
            .sort((left, right) => left.id.localeCompare(right.id));
    }

    private coveredCells(x: number, y: number, radius: number): readonly string[] {
        const minX = Math.floor((x - radius) / this.cellSize);
        const maxX = Math.floor((x + radius) / this.cellSize);
        const minY = Math.floor((y - radius) / this.cellSize);
        const maxY = Math.floor((y + radius) / this.cellSize);
        const keys: string[] = [];
        for (let cellX = minX; cellX <= maxX; cellX += 1) {
            for (let cellY = minY; cellY <= maxY; cellY += 1) {
                keys.push(`${cellX}:${cellY}`);
            }
        }
        return keys;
    }
}
