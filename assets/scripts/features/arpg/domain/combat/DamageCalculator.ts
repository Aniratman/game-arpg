export interface DamageInput {
    readonly base: number;
    readonly ratio: number;
    readonly flat: number;
    readonly criticalMultiplier: number;
    readonly defenseMultiplier: number;
    readonly isCritical: boolean;
}

export interface DamageResult {
    readonly amount: number;
    readonly isCritical: boolean;
    readonly rawDamage: number;
}

export function calculateDamage(input: DamageInput): DamageResult {
    const raw =
        (input.base * input.ratio + input.flat) * (input.isCritical ? input.criticalMultiplier : 1);
    const mitigated = raw * clamp(input.defenseMultiplier, 0, 1);
    return {
        amount: Math.max(0, Math.round(mitigated)),
        isCritical: input.isCritical,
        rawDamage: raw,
    };
}

function clamp(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value));
}
