export interface TargetCandidate {
    readonly id: string;
    readonly x: number;
    readonly y: number;
    readonly alive: boolean;
}

export function selectNearestTarget(
    x: number,
    y: number,
    candidates: readonly TargetCandidate[],
): TargetCandidate | null {
    return (
        Array.from(candidates)
            .filter((candidate) => candidate.alive)
            .sort((left, right) => {
                const distance =
                    Math.hypot(left.x - x, left.y - y) - Math.hypot(right.x - x, right.y - y);
                return distance === 0 ? left.id.localeCompare(right.id) : distance;
            })
            .at(0) ?? null
    );
}
