import type { ConditionProvider } from '../../../framework/modules/rules';

export class ArpgConditionProvider implements ConditionProvider {
    private readonly values = new Map<string, unknown>();

    public set(key: string, value: unknown): void {
        this.values.set(key, value);
    }

    public getValue(key?: string): unknown {
        if (key === undefined) {
            return Object.fromEntries(this.values);
        }
        return this.values.get(key) ?? false;
    }
}
