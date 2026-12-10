import type { SeededRandom } from '@framework/kernel';

export interface Match3Rules {
    readonly columns: number;
    readonly rows: number;
    readonly colors: number;
    readonly moves: number;
    readonly pointsPerTile: number;
}

type Swap = readonly [number, number];

export class Match3Board {
    private readonly cells: number[] = [];
    private movesLeft: number;
    private totalScore = 0;

    public constructor(
        public readonly rules: Match3Rules,
        private readonly random: SeededRandom,
    ) {
        this.movesLeft = rules.moves;
        this.resetTiles();
    }

    public get tiles(): readonly number[] {
        return this.cells;
    }

    public get remaining(): number {
        return this.movesLeft;
    }

    public get score(): number {
        return this.totalScore;
    }

    public swap(first: number, second: number): boolean {
        if (this.movesLeft <= 0 || !this.adjacent(first, second)) {
            return false;
        }
        this.exchange(first, second);
        if (this.matches().size === 0) {
            this.exchange(first, second);
            return false;
        }
        this.movesLeft -= 1;
        this.resolveMatches();
        if (this.movesLeft > 0 && this.findMove() === undefined) {
            this.resetTiles();
        }
        return true;
    }

    public findMove(): Swap | undefined {
        for (let index = 0; index < this.cells.length; index += 1) {
            for (const next of [index + 1, index + this.rules.columns]) {
                if (!this.adjacent(index, next)) {
                    continue;
                }
                this.exchange(index, next);
                const matches = this.matches();
                this.exchange(index, next);
                if (matches.size > 0) {
                    return [index, next];
                }
            }
        }
        return undefined;
    }

    private adjacent(a: number, b: number): boolean {
        const width = this.rules.columns;
        return (
            Number.isInteger(a) &&
            Number.isInteger(b) &&
            a >= 0 &&
            b >= 0 &&
            a < this.cells.length &&
            b < this.cells.length &&
            Math.abs((a % width) - (b % width)) +
                Math.abs(Math.floor(a / width) - Math.floor(b / width)) ===
                1
        );
    }

    private exchange(a: number, b: number): void {
        const first = this.cells[a] ?? 0;
        this.cells[a] = this.cells[b] ?? 0;
        this.cells[b] = first;
    }

    private resetTiles(): void {
        const { columns, rows, colors } = this.rules;
        for (let attempt = 0; attempt < 64; attempt += 1) {
            this.cells.length = 0;
            for (let i = 0; i < columns * rows; i += 1) {
                const choices = Array.from({ length: colors }, (_, color) => color).filter(
                    (color) =>
                        (i % columns < 2 ||
                            this.cells[i - 1] !== color ||
                            this.cells[i - 2] !== color) &&
                        (i < columns * 2 ||
                            this.cells[i - columns] !== color ||
                            this.cells[i - columns * 2] !== color),
                );
                this.cells.push(choices[this.random.nextInt(0, choices.length - 1)] ?? 0);
            }
            if (this.findMove() !== undefined) {
                return;
            }
        }
        throw new Error('Unable to generate a playable Match3 board');
    }

    private matches(): Set<number> {
        const hits = new Set<number>();
        const { columns, rows } = this.rules;
        for (let i = 0; i < this.cells.length; i += 1) {
            if ((i % columns) + 2 < columns) {
                this.addTriple(hits, i, 1);
            }
            if (Math.floor(i / columns) + 2 < rows) {
                this.addTriple(hits, i, columns);
            }
        }
        return hits;
    }

    private addTriple(hits: Set<number>, start: number, step: number): void {
        if (
            this.cells[start] === this.cells[start + step] &&
            this.cells[start] === this.cells[start + step * 2]
        ) {
            hits.add(start);
            hits.add(start + step);
            hits.add(start + step * 2);
        }
    }

    private resolveMatches(): void {
        for (let pass = 0; pass < 64; pass += 1) {
            const hits = this.matches();
            if (hits.size === 0) {
                return;
            }
            this.totalScore += hits.size * this.rules.pointsPerTile;
            this.dropTiles(hits);
        }
        this.resetTiles();
    }

    private dropTiles(hits: ReadonlySet<number>): void {
        const { columns, rows, colors } = this.rules;
        for (let col = 0; col < columns; col += 1) {
            let writeRow = rows - 1;
            for (let readRow = rows - 1; readRow >= 0; readRow -= 1) {
                const index = readRow * columns + col;
                if (!hits.has(index)) {
                    this.cells[writeRow * columns + col] = this.cells[index] ?? 0;
                    writeRow -= 1;
                }
            }
            while (writeRow >= 0) {
                this.cells[writeRow * columns + col] = this.random.nextInt(0, colors - 1);
                writeRow -= 1;
            }
        }
    }
}
export function isMatch3Rules(value: unknown): value is Match3Rules {
    if (typeof value !== 'object' || value === null) {
        return false;
    }
    const bounded = (key: keyof Match3Rules, min: number, max: number): boolean => {
        const field: unknown = Object.getOwnPropertyDescriptor(value, key)?.value;
        return (
            typeof field === 'number' && Number.isSafeInteger(field) && field >= min && field <= max
        );
    };
    return (
        bounded('columns', 3, 10) &&
        bounded('rows', 3, 10) &&
        bounded('colors', 3, 6) &&
        bounded('moves', 1, 100) &&
        bounded('pointsPerTile', 1, 1000)
    );
}
