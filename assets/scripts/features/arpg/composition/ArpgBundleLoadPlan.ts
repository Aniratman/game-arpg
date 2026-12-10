import {
    PROJECT_BUNDLE_PLAN,
    type ProjectBundleLoadEntry,
    type ProjectBundleLoadPhase,
} from '../../../generated/project/ProjectManifest';

export type BundleLoadPhase = ProjectBundleLoadPhase;
export type BundleLoadEntry = ProjectBundleLoadEntry;

/**
 * 返回 Bundle 的稳定加载顺序。
 *
 * 调用示例：`createArpgBundleLoadPlan().filter((entry) => entry.phase === 'run');`
 * 注意事项：该函数只返回不可变描述，不触发 Cocos 资源加载，便于单元测试和平台预检。
 */
export function createArpgBundleLoadPlan(): readonly BundleLoadEntry[] {
    return PROJECT_BUNDLE_PLAN;
}
