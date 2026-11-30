export interface AcceptanceInputs {
    readonly build: boolean;
    readonly bundleBudget: boolean;
    readonly gameplaySmoke: boolean;
    readonly wechatDeveloperTools: boolean;
    readonly deviceChecks: boolean;
}

export type AcceptanceCheck = keyof AcceptanceInputs;

export interface AcceptanceReport {
    readonly ok: boolean;
    readonly missing: readonly AcceptanceCheck[];
}

export function createAcceptanceReport(inputs: AcceptanceInputs): AcceptanceReport {
    const missing = (Object.keys(inputs) as AcceptanceCheck[]).filter((key) => !inputs[key]);
    return {
        ok: missing.length === 0,
        missing,
    };
}
