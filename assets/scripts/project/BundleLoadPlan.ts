export type BundleLoadPhase = 'boot' | 'run';

export interface BundleLoadEntry {
    readonly name: string;
    readonly phase: BundleLoadPhase;
}

const BUNDLE_LOAD_PLAN: readonly BundleLoadEntry[] = [
    {
        name: 'config-common',
        phase: 'boot',
    },
    {
        name: 'arpg-common',
        phase: 'run',
    },
    {
        name: 'arpg-ui',
        phase: 'run',
    },
    {
        name: 'arpg-world',
        phase: 'run',
    },
];

/**
 * 返回 Bundle 的稳定加载顺序。
 *
 * 调用示例：`createBundleLoadPlan().filter((entry) => entry.phase === 'run');`
 * 注意事项：该函数只返回不可变描述，不触发 Cocos 资源加载，便于单元测试和平台预检。
 */
export function createBundleLoadPlan(): readonly BundleLoadEntry[] {
    return BUNDLE_LOAD_PLAN;
}
