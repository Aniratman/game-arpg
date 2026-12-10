# 资源句柄层设计（CocosAssetScope）

- 用途：定义 `@framework/cocos` 中资源句柄层的公开契约与实现边界，指导后续实施。
- 状态：已实施；命名已调整为 `CocosBundleLoader` 与 `CocosAssetScope`。
- 时效：2026-12-10 更新；范围或 API 变更时同步更新本文件。
- 关联：`docs/design/ArpgFramework.md`、`assets/scripts/framework/README.md`。

## 1. 背景

当前资源加载只有 Bundle 层句柄（`CocosBundleLease`），Asset 没有引用语义：

- `CocosBundleLoader.loadAsset` 返回裸 `Asset`，调用方必须自行保证 Bundle 租约存活。
- `CocosAudioBackend` 手动配对 `clip.addRef()` / `clip.decRef()` 与租约释放，四段生命周期手工维护。
- `CocosUiPresenter` 通过 `finally` 释放租约，但 Prefab 的存活完全依赖 Bundle 租约，无法按资源粒度管理。
- 贴图、图集、音频剪辑的预载与卸载只能等 Bundle 全部释放，内存回收粒度粗。

目标：把「Bundle 租约 + Asset 引用」绑定为单一可释放句柄，同名资产进程内共享，最后一个句柄释放即回收。

## 2. 目标与非目标

### 2.1 目标

- 新增独立 `CocosAssetScope`，组合现有 `CocosBundleLoader`，不改旧 `loadAsset`。
- 句柄同时拥有 Asset 引用与 Bundle 租约，调用方不再管理两段生命周期。
- 同名同类型资产在进程内共享一次加载，多个调用者各持独立句柄。
- 句柄释放幂等；最后一个句柄释放时立即 `decRef` 并归还租约（归零即释放）。
- scope 销毁作为泄漏兜底，强制回收全部持有中的资源。

### 2.2 非目标

- 批量加载（`loadDir`）、进度回调、预载与保活接口。首版仅单资源。
- 取消令牌。取消由业务编排层通过 `AsyncTaskManager` 处理，本层不感知。
- LRU/TTL 缓存与延迟释放。归零即释放，重复加载依赖 Cocos 引擎缓存。
- 远端地址、沙盒文件、原生文件系统等非 Bundle 资源抽象。
- 场景管理、热更新、版本清单。

## 3. 公开 API

位置：`assets/scripts/framework/adapters/cocos/CocosAssetScope.ts`，通过 `@framework/cocos` 导出。

```ts
import type { Asset } from 'cc';

import type { OperationResult } from '@framework/kernel';

import type { CocosBundleLease, CocosBundleLoader } from './CocosBundleLoader';

export type AssetConstructor<T extends Asset> = new () => T;

export interface AssetHandle<T extends Asset> {
    readonly asset: T;
    dispose(): void;
}

export class CocosAssetScope {
    public constructor(bundleLoader: CocosBundleLoader) {}

    public acquire<T extends Asset>(
        bundleName: string,
        assetPath: string,
        type: AssetConstructor<T>,
    ): Promise<OperationResult<AssetHandle<T>>>;

    public dispose(): void;
}
```

约定：

- `acquire` 失败返回 `OperationResult` 失败，不抛异常。
- `handle.dispose()` 幂等，重复调用无副作用。
- scope 销毁后旧句柄等价失效，`dispose()` 为 no-op。
- 每个资源使用者可持有自己的 scope；多个 scope 可共享同一个 `CocosBundleLoader`，但各自维护独立引用表。跨适配器共享同一 scope 待有实际需求时再引入。

调用示例：

```ts
const loaded = await assetScope.acquire('ui', 'screens/Inventory', Prefab);
if (!loaded.ok) {
    return loaded;
}
const handle = loaded.value;
const node = instantiate(handle.asset);
// 页面缓存层保存 handle，销毁页面时调用 handle.dispose()
```

## 4. 内部模型

```ts
interface AssetEntry {
    readonly asset: Asset;
    readonly lease: CocosBundleLease;
    references: number;
    disposed: boolean;
}
```

- 缓存键：`(bundleName, assetPath, ctor)`。沿用现有 `CocosBundleLoader.loadAsset` 的 `Map<AssetConstructor, Map<path>>` 分级结构，避免构造函数作字符串键的冲突。
- 每个 entry 只调用一次 `asset.addRef()` 和一次 `asset.decRef()`；`references` 记录活跃句柄数，由框架层维护。引擎引用数与句柄数解耦，N 个句柄不需要配对 N 次 decRef。
- 底层 Asset 加载复用 `CocosBundleLoader.loadAsset` 已有的去重逻辑；scope 另外维护 entry 级 pending 表，保证同一个 key 只获取一次 Bundle 租约、只 addRef 一次。
- entry 在加载成功后由首个等待者领取时提交；提交前不写入共享表，避免零引用 entry 被外部领取后释放。失败不留下缓存条目，下次调用重新发起请求。

## 5. 生命周期与并发

### 5.1 加载流程

1. `bundleLoader.acquire(bundleName)` 获取 Bundle 租约。共享、版本冲突、来源冲突全部委托现有 loader。
2. 取得租约后检查 scope 是否已销毁，已销毁则立即归还租约并返回 `asset-scope-disposed`。
3. 调用 `bundleLoader.loadAsset(lease.bundle, assetPath, type)`。
4. 成功后 `asset.addRef()` 一次；第一个等待者领取时提交 entry 并写入共享表，`references = 1`，后续等待者命中同一 entry 递增引用。
5. 任一步失败（含底层加载拒绝或 `addRef` 抛出异常）：归还租约，不创建 entry，返回 `OperationResult` 失败并允许下次重试。

### 5.2 并发语义

- 同帧 N 个同名同类型请求共享一次底层加载。
- 每个等待者获得独立 `AssetHandle`；任一提前释放只递减 `references`，不影响其他句柄。
- 不同 `ctor` 同路径视为不同资源，互不共享。
- entry 只在首个等待者领取时发布，同键等待者不会读到零引用条目；后续等待者按序领取，不会因其他句柄释放而失效。
- 本层不处理取消。业务放弃等待时，若句柄已返回则由业务方负责释放；若尚未返回，收到句柄的一方仍需释放。

### 5.3 释放流程

- `handle.dispose()`：幂等；若 entry 已销毁则直接返回；`references -= 1`。
- `references` 归零：`asset.decRef()` 一次、`lease.dispose()`、从缓存表删除 entry。
- `scope.dispose()`：标记 disposed；遍历全部 entry 强制 `decRef` + 归还租约并清空；在途加载完成后发现已销毁时立即回收资源并返回 `asset-scope-disposed`，不交出句柄。
- 释放顺序固定为「先从表移除，再 decRef，再归还租约」，避免重入时读到半释放条目。

## 6. 错误处理

- `bundle-load-error`：Bundle 加载失败，由 `CocosBundleLoader` 透传。
- `bundle-source-conflict`：同一 Bundle 名不同来源或版本，由 `CocosBundleLoader` 透传。
- `bundle-asset-load-error`：资源加载失败或被底层 Promise 拒绝，租约已归还。
- `asset-retain-error`：`asset.addRef()` 抛出异常，租约已归还，可在下次调用重试。
- `asset-scope-disposed`：作用域已销毁，或加载途中被销毁。

所有失败以 `OperationResult` 返回；取消仍由业务层 `AsyncTaskManager` 以 `operation-cancelled` 拒绝，两种语义不混用。

## 7. 迁移路径

分三步，每步独立验证：

1. **新增层与测试**：实现 `CocosAssetScope`，在 `adapters/cocos/index.ts` 导出，新增 `tests/game/adapters/CocosAssetScope.test.ts`。框架子模块提交一次，项目内测试提交一次。
2. **迁移 `CocosAudioBackend`**：clip 缓存改存 `AssetHandle`，删除手动 `addRef`/`decRef`/租约配对；更新 `tests/game/adapters/CocosAudioBackend.test.ts` 的断言。
3. **迁移 `CocosUiPresenter`**：Prefab 加载改走句柄，屏幕缓存持有句柄，释放时 `dispose`；保持外部行为不变，调整 `tests/game/adapters/CocosBundleLoader.test.ts` 中 presenter 相关内部断言。

`ArpgContentLoader` 保持使用 `loadAsset`：JsonAsset 只读一次即解码，无持有期，句柄无收益。旧 `loadAsset` 保留，文档标注「低层接口，新代码优先使用句柄」。

## 8. 测试计划

`tests/game/adapters/CocosAssetScope.test.ts`，mock `cc` 方式复用现有适配器测试结构：

- 并发同名加载共享一次底层请求，各自获得独立句柄。
- 多句柄引用计数：先释放一个，不触发 `decRef`、不归还租约；最后一个释放才 `decRef` 并 `releaseAll`。
- 句柄 `dispose` 幂等，重复调用不重复 `decRef`。
- 加载失败归还租约；下次调用重新发起底层请求。
- 同路径不同 `ctor` 互不共享。
- `scope.dispose` 强制回收活跃 entry；之后 `acquire` 返回 `asset-scope-disposed`；在途加载完成后不交出句柄且资源已归还。
- 租约获取失败与版本冲突原样透传错误码。

## 9. 风险与取舍

- **引擎引用数不等于句柄数**：每 entry 只 addRef 一次，若后续需要按引擎 `refCount` 做诊断，需改回逐句柄计数。
- **归零即释放**会带来重复 I/O：资源释放后再次加载依赖引擎缓存或重新解码。若性能分析证明抖动明显，再评估引入保活缓存。
- **scope 销毁使旧句柄失效**：跨模块共享句柄时，scope 生命周期必须覆盖所有使用者，组合根销毁顺序需明确。
- **框架子模块跨仓提交**：实现需在 `cocos-game-framework-runtime` 与本项目各提交一次，import map 无需变更（`@framework/cocos` 已存在）。
