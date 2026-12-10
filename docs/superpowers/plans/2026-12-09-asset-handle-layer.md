# 资源句柄层实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在 `@framework/cocos` 新增 `CocosAssetManager`，把 Bundle 租约与 Asset 引用绑定为可释放句柄，并将 `CocosAudioBackend`、`CocosUiPresenter` 迁移到句柄。

**Architecture:** 句柄层组合现有 `CocosBundleLoader`，按 `(bundleName, path, ctor)` 共享 entry；entry 独占一份 Bundle 租约并只 `addRef` 一次，框架层记录句柄数，最后一个句柄释放时 `decRef` 并归还租约。底层 Asset 加载复用 `CocosBundleLoader.loadAsset` 的 in-flight 去重；manager 自己维护 entry 级 pending 表，保证每个 key 只取一次租约、只 addRef 一次。旧 `loadAsset` 保留。

**Tech Stack:** TypeScript 4 空格缩进、Cocos Creator 3.8、Vitest、npm scripts。

**规格：** `docs/superpowers/specs/2026-12-09-asset-handle-layer-design.md`

> 实施修订（2026-12-10）：最终命名采用 `CocosBundleLoader`、`CocosAssetScope`、`AssetConstructor`、`acquire` 与 `loadAsset`，错误码为 `asset-scope-disposed`，并删除旧 `CocosBundleLoader.load/release` 遗留 API。下文代码块保留计划时的命名，以规格文档为准。

## Global Constraints

- 禁止 `any`；未知数据用 `unknown` 显式收窄。
- TypeScript 使用 4 个空格，禁止 Tab；ESLint 零错误零警告。
- 框架运行时改动位于子模块 `assets/scripts/framework`（独立 git 仓库），提交需先提交子模块再提交根仓库。
- 禁止深层路径导入；新 API 一律通过 `@framework/cocos` 暴露。
- 每个任务结束前执行 `npm run lint`；最终任务执行 `npm run verify`。
- 修改文件后先执行 `npx prettier --write <changed files>`，避免 `format:check` 失败。
- 所有 `git commit` 步骤仅在本计划执行前用户已明确授权提交时执行；未授权则跳过提交步骤并汇报，不得私自提交。
- 提交标题使用 Conventional Commits，正文使用中文。
- 测试统一放在根仓库 `tests/game/adapters`，mock `cc` 的写法与现有测试一致。

---

### Task 1: 新增 CocosAssetManager 与单元测试

**Files:**

- Create: `assets/scripts/framework/adapters/cocos/CocosAssetManager.ts`
- Create: `assets/scripts/framework/adapters/cocos/CocosAssetManager.ts.meta`
- Modify: `assets/scripts/framework/adapters/cocos/index.ts`
- Create: `tests/game/adapters/CocosAssetManager.test.ts`
- Modify: `docs/superpowers/specs/2026-12-09-asset-handle-layer-design.md`（两处实现细节修正）

**Interfaces:**

- Consumes: `CocosBundleLoader.acquire(name: string): Promise<OperationResult<CocosBundleLease>>`、`CocosBundleLoader.loadAsset<T extends Asset>(bundle: AssetManager.Bundle, assetPath: string, type: new () => T): Promise<OperationResult<T>>`、`DomainError`、`fail`、`succeed`。
- Produces:
    - `export type AssetType<T extends Asset> = new () => T`
    - `export interface AssetHandle<T extends Asset> { readonly asset: T; dispose(): void }`
    - `export class CocosAssetManager { public constructor(bundles: CocosBundleLoader); public load<T extends Asset>(bundleName: string, assetPath: string, type: AssetType<T>): Promise<OperationResult<AssetHandle<T>>>; public dispose(): void }`

- [ ] **Step 1: 修正规格文档两处实现细节**

把规格第 4 节这一行：

```markdown
- 等待中（in-flight）加载复用 `CocosBundleLoader.loadAsset` 已有的去重逻辑，manager 不再实现第二套 pending 表。
```

替换为：

```markdown
- 底层 Asset 加载复用 `CocosBundleLoader.loadAsset` 已有的去重逻辑；manager 另外维护 entry 级 pending 表，保证同一个 key 只获取一次 Bundle 租约、只 addRef 一次。
```

把规格第 3 节这一行：

```markdown
- 一个组合根持有一个 manager 实例；多个 manager 可共享同一个 `CocosBundleLoader`，但各自维护独立引用表。
```

替换为：

```markdown
- 每个资源使用者可持有自己的 manager；多个 manager 可共享同一个 `CocosBundleLoader`，但各自维护独立引用表。跨适配器共享同一 manager 待有实际需求时再引入。
```

- [ ] **Step 2: 写失败测试**

创建 `tests/game/adapters/CocosAssetManager.test.ts`：

```ts
import { Prefab, SpriteFrame } from 'cc';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CocosAssetManager } from '../../../assets/scripts/framework/adapters/cocos/CocosAssetManager';
import { CocosBundleLoader } from '../../../assets/scripts/framework/adapters/cocos/CocosBundleLoader';

interface TestBundle {
    readonly name: string;
    readonly load: (assetPath: string, type: unknown, callback: AssetCallback) => void;
    readonly releaseAll: () => void;
}

type BundleCallback = (error: Error | null, bundle?: TestBundle) => void;
type AssetCallback = (error: Error | null, asset?: TestAsset) => void;

interface TestAsset {
    readonly name: string;
    addRef: ReturnType<typeof vi.fn>;
    decRef: ReturnType<typeof vi.fn>;
}

const engine = vi.hoisted(() => ({
    bundles: new Map<string, TestBundle>(),
    bundleRequests: [] as BundleCallback[],
    assetRequests: [] as { path: string; callback: AssetCallback }[],
}));

vi.mock('cc', () => ({
    Prefab: class {},
    SpriteFrame: class {},
    assetManager: {
        getBundle: (name: string) => engine.bundles.get(name) ?? null,
        loadBundle: (
            _name: string,
            options: BundleCallback | { readonly version: string },
            callback?: BundleCallback,
        ) => {
            const completion = typeof options === 'function' ? options : callback;
            if (completion === undefined) {
                throw new Error('Missing Bundle completion callback');
            }
            engine.bundleRequests.push(completion);
        },
        removeBundle: (bundle: TestBundle) => engine.bundles.delete(bundle.name),
    },
    path: { basename: (name: string) => name.split('/').pop() ?? name },
}));

function createBundle(name: string): TestBundle {
    const bundle: TestBundle = {
        name,
        load: (assetPath, _type, callback) => {
            engine.assetRequests.push({ path: assetPath, callback });
        },
        releaseAll: vi.fn(),
    };
    engine.bundles.set(name, bundle);
    return bundle;
}

function finishBundleLoad(error: Error | null, bundle?: TestBundle): void {
    for (const callback of engine.bundleRequests.splice(0)) {
        callback(error, bundle);
    }
}

function createAsset(name: string): TestAsset {
    return { name, addRef: vi.fn(), decRef: vi.fn() };
}

function finishNextAssetLoad(asset: TestAsset | Error): void {
    const request = engine.assetRequests.shift();
    if (request === undefined) {
        throw new Error('Missing asset request');
    }
    request.callback(
        asset instanceof Error ? asset : null,
        asset instanceof Error ? undefined : asset,
    );
}

beforeEach(() => {
    engine.bundles.clear();
    engine.bundleRequests.length = 0;
    engine.assetRequests.length = 0;
});

describe('CocosAssetManager', () => {
    it('shares one asset load across concurrent handles and releases on the last dispose', async () => {
        const manager = new CocosAssetManager(new CocosBundleLoader());
        const first = manager.load('ui', 'icons/sword', Prefab);
        const second = manager.load('ui', 'icons/sword', Prefab);
        finishBundleLoad(null, createBundle('ui'));
        await vi.waitFor(() => expect(engine.assetRequests).toHaveLength(1));

        const asset = createAsset('sword');
        finishNextAssetLoad(asset);
        const [firstResult, secondResult] = await Promise.all([first, second]);
        if (!firstResult.ok || !secondResult.ok) {
            throw new Error('Expected both loads to succeed');
        }

        expect(engine.assetRequests).toHaveLength(0);
        expect(asset.addRef).toHaveBeenCalledTimes(1);
        expect(firstResult.value.asset).toBe(secondResult.value.asset);
        firstResult.value.dispose();
        expect(asset.decRef).not.toHaveBeenCalled();
        secondResult.value.dispose();
        secondResult.value.dispose();
        expect(asset.decRef).toHaveBeenCalledTimes(1);
        expect(engine.bundles.has('ui')).toBe(false);
        manager.dispose();
    });

    it('keeps entries for distinct constructors separate', async () => {
        const manager = new CocosAssetManager(new CocosBundleLoader());
        const prefab = manager.load('ui', 'icons/sword', Prefab);
        const frame = manager.load('ui', 'icons/sword', SpriteFrame);
        finishBundleLoad(null, createBundle('ui'));
        await vi.waitFor(() => expect(engine.assetRequests).toHaveLength(2));

        const prefabAsset = createAsset('prefab');
        const frameAsset = createAsset('frame');
        finishNextAssetLoad(prefabAsset);
        finishNextAssetLoad(frameAsset);
        const [prefabResult, frameResult] = await Promise.all([prefab, frame]);
        if (!prefabResult.ok || !frameResult.ok) {
            throw new Error('Expected both loads to succeed');
        }

        expect(prefabAsset.addRef).toHaveBeenCalledTimes(1);
        expect(frameAsset.addRef).toHaveBeenCalledTimes(1);
        prefabResult.value.dispose();
        frameResult.value.dispose();
        expect(prefabAsset.decRef).toHaveBeenCalledTimes(1);
        expect(frameAsset.decRef).toHaveBeenCalledTimes(1);
        manager.dispose();
    });

    it('releases the bundle when asset loading fails and retries on the next load', async () => {
        const manager = new CocosAssetManager(new CocosBundleLoader());
        const failed = manager.load('ui', 'missing', Prefab);
        finishBundleLoad(null, createBundle('ui'));
        await vi.waitFor(() => expect(engine.assetRequests).toHaveLength(1));
        finishNextAssetLoad(new Error('missing prefab'));

        await expect(failed).resolves.toMatchObject({
            ok: false,
            error: { code: 'bundle-asset-load-error' },
        });
        expect(engine.bundles.has('ui')).toBe(false);

        const retried = manager.load('ui', 'missing', Prefab);
        finishBundleLoad(null, createBundle('ui'));
        await vi.waitFor(() => expect(engine.assetRequests).toHaveLength(1));
        const asset = createAsset('late');
        finishNextAssetLoad(asset);
        await expect(retried).resolves.toMatchObject({ ok: true });
        expect(asset.addRef).toHaveBeenCalledTimes(1);
        manager.dispose();
    });

    it('passes bundle loading errors through unchanged', async () => {
        const manager = new CocosAssetManager(new CocosBundleLoader());
        const loading = manager.load('ui', 'icons/sword', Prefab);
        finishBundleLoad(new Error('network error'));

        await expect(loading).resolves.toMatchObject({
            ok: false,
            error: { code: 'bundle-load-error' },
        });
        manager.dispose();
    });

    it('releases every entry on dispose and rejects later loads', async () => {
        const manager = new CocosAssetManager(new CocosBundleLoader());
        const loading = manager.load('ui', 'icons/sword', Prefab);
        finishBundleLoad(null, createBundle('ui'));
        await vi.waitFor(() => expect(engine.assetRequests).toHaveLength(1));
        const asset = createAsset('sword');
        finishNextAssetLoad(asset);
        const result = await loading;
        if (!result.ok) {
            throw result.error;
        }

        manager.dispose();
        expect(asset.decRef).toHaveBeenCalledTimes(1);
        expect(engine.bundles.has('ui')).toBe(false);
        result.value.dispose();
        expect(asset.decRef).toHaveBeenCalledTimes(1);

        await expect(manager.load('ui', 'icons/sword', Prefab)).resolves.toMatchObject({
            ok: false,
            error: { code: 'asset-manager-disposed' },
        });
    });

    it('does not hand out a handle for a load that finishes after dispose', async () => {
        const manager = new CocosAssetManager(new CocosBundleLoader());
        const loading = manager.load('ui', 'icons/sword', Prefab);
        finishBundleLoad(null, createBundle('ui'));
        await vi.waitFor(() => expect(engine.assetRequests).toHaveLength(1));
        manager.dispose();

        const asset = createAsset('sword');
        finishNextAssetLoad(asset);
        await expect(loading).resolves.toMatchObject({
            ok: false,
            error: { code: 'asset-manager-disposed' },
        });
        expect(asset.addRef).not.toHaveBeenCalled();
        expect(asset.decRef).not.toHaveBeenCalled();
        expect(engine.bundles.has('ui')).toBe(false);
    });
});
```

- [ ] **Step 3: 运行测试确认失败**

Run: `npx vitest run tests/game/adapters/CocosAssetManager.test.ts`
Expected: FAIL，报错包含 `Failed to resolve import ".../CocosAssetManager"`。

- [ ] **Step 4: 实现 CocosAssetManager**

创建 `assets/scripts/framework/adapters/cocos/CocosAssetManager.ts`：

```ts
import { DomainError, fail, succeed } from '@framework/kernel';
import type { OperationResult } from '@framework/kernel';
import type { Asset } from 'cc';

import type { CocosBundleLease, CocosBundleLoader } from './CocosBundleLoader';

export type AssetType<T extends Asset> = new () => T;

export interface AssetHandle<T extends Asset> {
    readonly asset: T;
    dispose(): void;
}

interface AssetEntry {
    readonly asset: Asset;
    readonly lease: CocosBundleLease;
    references: number;
    disposed: boolean;
}

type AssetGroups<TValue> = Map<string, Map<AssetType<Asset>, Map<string, TValue>>>;

function readGroup<TValue>(
    groups: AssetGroups<TValue>,
    bundleName: string,
    type: AssetType<Asset>,
    assetPath: string,
): TValue | undefined {
    return groups.get(bundleName)?.get(type)?.get(assetPath);
}

function writeGroup<TValue>(
    groups: AssetGroups<TValue>,
    bundleName: string,
    type: AssetType<Asset>,
    assetPath: string,
    value: TValue,
): void {
    const types = groups.get(bundleName) ?? new Map<AssetType<Asset>, Map<string, TValue>>();
    groups.set(bundleName, types);
    const paths = types.get(type) ?? new Map<string, TValue>();
    types.set(type, paths);
    paths.set(assetPath, value);
}

function deleteGroup<TValue>(
    groups: AssetGroups<TValue>,
    bundleName: string,
    type: AssetType<Asset>,
    assetPath: string,
): void {
    const types = groups.get(bundleName);
    const paths = types?.get(type);
    paths?.delete(assetPath);
    if (paths !== undefined && paths.size === 0) {
        types?.delete(type);
    }
    if (types !== undefined && types.size === 0) {
        groups.delete(bundleName);
    }
}

/**
 * 资源句柄层：把 Bundle 租约与 Asset 引用绑定为可释放句柄。
 *
 * 调用示例：`const loaded = await assets.load('ui', 'screens/Main', Prefab);`
 * 注意事项：同名同类型资源共享一次加载；最后一个句柄释放时 decRef 并归还租约。
 */
export class CocosAssetManager {
    private readonly entries: AssetGroups<AssetEntry> = new Map();
    private readonly pending: AssetGroups<Promise<OperationResult<AssetEntry>>> = new Map();
    private disposed = false;

    public constructor(private readonly bundles: CocosBundleLoader) {}

    public async load<T extends Asset>(
        bundleName: string,
        assetPath: string,
        type: AssetType<T>,
    ): Promise<OperationResult<AssetHandle<T>>> {
        if (this.disposed) {
            return this.disposedFailure();
        }

        const existing = readGroup(this.entries, bundleName, type, assetPath);
        if (existing !== undefined) {
            return this.acquireHandle(bundleName, assetPath, type, existing);
        }

        const pending = readGroup(this.pending, bundleName, type, assetPath);
        const loading = pending ?? this.beginLoad(bundleName, assetPath, type);
        const result = await loading;
        if (this.disposed || (result.ok && result.value.disposed)) {
            return this.disposedFailure();
        }
        if (!result.ok) {
            return result;
        }
        return this.acquireHandle(bundleName, assetPath, type, result.value);
    }

    public dispose(): void {
        if (this.disposed) {
            return;
        }
        this.disposed = true;
        this.pending.clear();

        const entries: AssetEntry[] = [];
        for (const types of this.entries.values()) {
            for (const paths of types.values()) {
                entries.push(...paths.values());
            }
        }
        this.entries.clear();
        for (const entry of entries) {
            if (entry.disposed) {
                continue;
            }
            entry.disposed = true;
            entry.asset.decRef();
            entry.lease.dispose();
        }
    }

    private beginLoad<T extends Asset>(
        bundleName: string,
        assetPath: string,
        type: AssetType<T>,
    ): Promise<OperationResult<AssetEntry>> {
        const loading = this.createEntry(bundleName, assetPath, type);
        const tracked = loading.finally(() => {
            deleteGroup(this.pending, bundleName, type, assetPath);
        });
        writeGroup(this.pending, bundleName, type, assetPath, tracked);
        return tracked;
    }

    private async createEntry<T extends Asset>(
        bundleName: string,
        assetPath: string,
        type: AssetType<T>,
    ): Promise<OperationResult<AssetEntry>> {
        const acquired = await this.bundles.acquire(bundleName);
        if (!acquired.ok) {
            return acquired;
        }
        const lease = acquired.value;
        if (this.disposed) {
            lease.dispose();
            return this.disposedFailure();
        }

        const loaded = await this.bundles.loadAsset(lease.bundle, assetPath, type);
        if (!loaded.ok) {
            lease.dispose();
            return loaded;
        }
        if (this.disposed) {
            lease.dispose();
            return this.disposedFailure();
        }

        loaded.value.addRef();
        const entry: AssetEntry = {
            asset: loaded.value,
            lease,
            references: 0,
            disposed: false,
        };
        writeGroup(this.entries, bundleName, type, assetPath, entry);
        return succeed(entry);
    }

    private acquireHandle<T extends Asset>(
        bundleName: string,
        assetPath: string,
        type: AssetType<T>,
        entry: AssetEntry,
    ): OperationResult<AssetHandle<T>> {
        entry.references += 1;
        let released = false;
        return succeed({
            asset: entry.asset as T,
            dispose: () => {
                if (released) {
                    return;
                }
                released = true;
                this.releaseEntry(bundleName, assetPath, type, entry);
            },
        });
    }

    private releaseEntry(
        bundleName: string,
        assetPath: string,
        type: AssetType<Asset>,
        entry: AssetEntry,
    ): void {
        if (entry.disposed) {
            return;
        }
        entry.references -= 1;
        if (entry.references > 0) {
            return;
        }
        entry.disposed = true;
        deleteGroup(this.entries, bundleName, type, assetPath);
        entry.asset.decRef();
        entry.lease.dispose();
    }

    private disposedFailure(): OperationResult<never> {
        return fail(new DomainError('Asset manager has been disposed', 'asset-manager-disposed'));
    }
}
```

生成 `.meta`（Creator 脚本资源需要）：

```bash
UUID=$(node -e "console.log(require('crypto').randomUUID())")
printf '{\n  "ver": "4.0.24",\n  "importer": "typescript",\n  "imported": true,\n  "uuid": "%s",\n  "files": [],\n  "subMetas": {},\n  "userData": {}\n}\n' "$UUID" > assets/scripts/framework/adapters/cocos/CocosAssetManager.ts.meta
```

在 `assets/scripts/framework/adapters/cocos/index.ts` 的 `CocosBundleLoader` 导出之后加入：

```ts
export { CocosAssetManager } from './CocosAssetManager';
export type { AssetHandle, AssetType } from './CocosAssetManager';
```

- [ ] **Step 5: 运行测试确认通过**

Run: `npx vitest run tests/game/adapters/CocosAssetManager.test.ts`
Expected: PASS，6 个用例全部通过。

- [ ] **Step 6: 运行类型检查与 Lint**

Run: `npm run verify:types`
Expected: 无输出、退出码 0。

Run: `npm run lint`
Expected: 无输出、退出码 0。

- [ ] **Step 7: 提交（用户已授权时）**

```bash
git -C assets/scripts/framework add adapters/cocos/CocosAssetManager.ts adapters/cocos/CocosAssetManager.ts.meta adapters/cocos/index.ts
git -C assets/scripts/framework commit -m "feat(cocos): 新增资源句柄层" -m "把 Bundle 租约与 Asset 引用绑定为可释放句柄，按路径和类型共享加载，最后一个句柄释放时回收资源。"
git add tests/game/adapters/CocosAssetManager.test.ts docs/superpowers/specs/2026-12-09-asset-handle-layer-design.md assets/scripts/framework
git commit -m "feat(cocos): 新增资源句柄层与测试" -m "覆盖共享加载、引用计数、失败重试和销毁回收场景，并修正规格中的 pending 表与 manager 归属说明。"
```

---

### Task 2: 迁移 CocosAudioBackend 到句柄

**Files:**

- Modify: `assets/scripts/framework/adapters/cocos/CocosAudioBackend.ts`
- Test: `tests/game/adapters/CocosAudioBackend.test.ts`（断言不变，仅验证迁移后行为）

**Interfaces:**

- Consumes: Task 1 的 `CocosAssetManager`、`AssetHandle`。
- Produces: `CocosAudioBackend` 公开构造签名不变：`constructor(parent: Node, bundles: CocosBundleLoader, bundleName: string, resourceRoot: string, capacity = 8)`。

- [ ] **Step 1: 迁移音频后端**

把 `CocosAudioBackend.ts` 的导入改为：

```ts
import type { AudioBackend, AudioPlayback } from '@framework/audio';
import { DomainError, fail, succeed } from '@framework/kernel';
import type { OperationResult } from '@framework/kernel';
import { AudioClip, AudioSource, Node } from 'cc';

import { CocosAssetManager } from './CocosAssetManager';
import type { AssetHandle } from './CocosAssetManager';
import type { CocosBundleLoader } from './CocosBundleLoader';
```

字段改为：

```ts
private readonly slots: AudioSlot[] = [];
private readonly assets: CocosAssetManager;
private readonly clipCache = new Map<string, AssetHandle<AudioClip>>();
private readonly pendingClips = new Map<string, Promise<OperationResult<AssetHandle<AudioClip>>>>();
private disposed = false;
private paused = false;
```

构造函数的 `bundles` 参数改为普通参数（保留位置），并在循环之前初始化 manager：

```ts
    public constructor(
        parent: Node,
        bundles: CocosBundleLoader,
        private readonly bundleName: string,
        private readonly resourceRoot: string,
        capacity = 8,
    ) {
        this.assets = new CocosAssetManager(bundles);
        for (let index = 0; index < capacity; index += 1) {
```

`play` 中设置剪辑的一行改为：

```ts
slot.source.clip = clipResult.value.asset;
```

`loadClip` 的返回类型改为：

```ts
    private loadClip(cueId: string): Promise<OperationResult<AssetHandle<AudioClip>>> {
```

`acquireClip` 整体替换为：

```ts
    private async acquireClip(cueId: string): Promise<OperationResult<AssetHandle<AudioClip>>> {
        const path = this.resourceRoot.length === 0 ? cueId : this.resourceRoot + '/' + cueId;
        const loaded = await this.assets.load(this.bundleName, path, AudioClip);
        if (this.disposed) {
            if (loaded.ok) {
                loaded.value.dispose();
            }
            return this.disposedFailure();
        }
        if (!loaded.ok) {
            const error = new DomainError(loaded.error.message, 'audio-clip-load-error');
            error.cause = loaded.error;
            return fail(error);
        }
        this.clipCache.set(cueId, loaded.value);
        return succeed(loaded.value);
    }
```

`dispose` 中删除手动 `clip.decRef()` 与 `lease.dispose()` 循环，改为：

```ts
for (const slot of this.slots) {
    slot.stopPlayback?.();
    slot.node.destroy();
}
this.slots.length = 0;
this.assets.dispose();
this.clipCache.clear();
this.pendingClips.clear();
```

- [ ] **Step 2: 运行音频测试确认通过**

Run: `npx vitest run tests/game/adapters/CocosAudioBackend.test.ts`
Expected: PASS，全部 6 个用例通过；`addRef` 断言仍为 1 次、`decRef` 仍为 1 次。

- [ ] **Step 3: 运行类型检查与 Lint**

Run: `npm run verify:types && npm run lint`
Expected: 退出码 0，无输出。

- [ ] **Step 4: 提交（用户已授权时）**

```bash
git -C assets/scripts/framework add adapters/cocos/CocosAudioBackend.ts
git -C assets/scripts/framework commit -m "refactor(cocos): 音频后端迁移到资源句柄" -m "删除手动 addRef/decRef 与 Bundle 租约配对，剪辑缓存改存句柄。"
git add assets/scripts/framework
git commit -m "refactor(cocos): 音频后端迁移到资源句柄" -m "同步更新框架子模块指针。"
```

---

### Task 3: 迁移 CocosUiPresenter 到句柄

**Files:**

- Modify: `assets/scripts/framework/adapters/cocos/CocosUiPresenter.ts`
- Modify: `tests/game/adapters/CocosBundleLoader.test.ts`（Prefab 桩补 addRef/decRef）

**Interfaces:**

- Consumes: Task 1 的 `CocosAssetManager`、`AssetHandle`。
- Produces: `CocosUiPresenter` 公开构造签名不变：`constructor(layer: Node, bundles: CocosBundleLoader)`；`dispose()` 释放全部屏幕句柄。

- [ ] **Step 1: 给测试中的 Prefab 桩补引用计数**

在 `tests/game/adapters/CocosBundleLoader.test.ts` 顶部工具函数区加入：

```ts
function createPrefab(): { addRef: () => void; decRef: () => void } {
    return { addRef: vi.fn(), decRef: vi.fn() };
}
```

把文件中全部 `callback(null, {})` 与 `engine.prefabRequests.shift()?.(null, {})` 替换为 `callback(null, createPrefab())` 与 `engine.prefabRequests.shift()?.(null, createPrefab())`。

- [ ] **Step 2: 运行现有测试确认基线仍通过**

Run: `npx vitest run tests/game/adapters/CocosBundleLoader.test.ts`
Expected: PASS（此时 presenter 仍是旧实现，桩的引用计数尚未被调用）。

- [ ] **Step 3: 迁移 Presenter**

`CocosUiPresenter.ts` 导入改为：

```ts
import { DomainError, fail, succeed } from '@framework/kernel';
import type { OperationResult } from '@framework/kernel';
import type { NavigationPresenter, NavigationScreen, UiRoute } from '@framework/ui-flow';
import { instantiate, Prefab } from 'cc';
import type { Node } from 'cc';

import { CocosAssetManager } from './CocosAssetManager';
import type { AssetHandle } from './CocosAssetManager';
import type { CocosBundleLoader } from './CocosBundleLoader';
```

`CachedScreen` 与类字段改为：

```ts
interface CachedScreen {
    readonly node: Node;
    readonly handle: AssetHandle<Prefab>;
}
```

```ts
export class CocosUiPresenter implements NavigationPresenter {
    private readonly instances = new Set<CachedScreen>();
    private readonly screens = new Map<string, CachedScreen>();
    private readonly assets: CocosAssetManager;
    private screenInitializer: UiScreenInitializer | null = null;
    private generation = 0;

    public constructor(
        private readonly layer: Node,
        bundles: CocosBundleLoader,
    ) {
        this.assets = new CocosAssetManager(bundles);
    }
```

`show` 方法整体替换为：

```ts
    private async show(
        route: UiRoute,
        parameters: Readonly<Record<string, unknown>>,
        cache: boolean,
    ): Promise<OperationResult<CachedScreen>> {
        const cached = cache ? this.screens.get(route.key) : undefined;
        if (cached !== undefined) {
            this.showCachedScreen(cached, route, parameters);
            return succeed(cached);
        }

        const generation = this.generation;
        const loaded = await this.assets.load(route.bundle, route.prefab, Prefab);
        let node: Node | undefined;
        let handle: AssetHandle<Prefab> | undefined;
        let retained = false;
        try {
            if (!loaded.ok) {
                const error = new DomainError(loaded.error.message, 'ui-prefab-load-error');
                error.cause = loaded.error;
                return fail(error);
            }
            handle = loaded.value;
            if (generation !== this.generation) {
                return this.cancelledScreen();
            }
            const loadedScreen = cache ? this.screens.get(route.key) : undefined;
            if (loadedScreen !== undefined) {
                this.showCachedScreen(loadedScreen, route, parameters);
                return succeed(loadedScreen);
            }

            node = instantiate(handle.asset);
            node.active = true;
            this.screenInitializer?.(route, node, parameters);
            this.layer.addChild(node);
            if (generation !== this.generation) {
                return this.cancelledScreen();
            }
            const screen = { node, handle };
            this.instances.add(screen);
            if (cache) {
                this.screens.set(route.key, screen);
            }
            retained = true;
            return succeed(screen);
        } finally {
            if (!retained) {
                if (node !== undefined) {
                    node.active = false;
                    node.destroy();
                }
                handle?.dispose();
            }
        }
    }
```

`release` 改为：

```ts
    private release(screen: CachedScreen): void {
        if (this.instances.delete(screen)) {
            screen.node.active = false;
            screen.node.destroy();
            screen.handle.dispose();
        }
    }
```

`dispose` 改为：

```ts
    public dispose(): void {
        this.generation += 1;
        this.screenInitializer = null;
        this.screens.clear();
        for (const screen of this.instances) {
            this.release(screen);
        }
        this.assets.dispose();
    }
```

- [ ] **Step 4: 运行相关测试确认通过**

Run: `npx vitest run tests/game/adapters/CocosBundleLoader.test.ts tests/game/adapters/CocosAssetManager.test.ts`
Expected: PASS，presenter 与句柄层用例全部通过。

- [ ] **Step 5: 运行类型检查与 Lint**

Run: `npm run verify:types && npm run lint`
Expected: 退出码 0，无输出。

- [ ] **Step 6: 提交（用户已授权时）**

```bash
git -C assets/scripts/framework add adapters/cocos/CocosUiPresenter.ts
git -C assets/scripts/framework commit -m "refactor(cocos): 界面表现层迁移到资源句柄" -m "Prefab 加载改走句柄，屏幕缓存持有句柄，释放时统一回收资源与租约。"
git add assets/scripts/framework tests/game/adapters/CocosBundleLoader.test.ts
git commit -m "refactor(cocos): 界面表现层迁移到资源句柄" -m "测试桩补引用计数，同步更新框架子模块指针。"
```

---

### Task 4: 文档与全量验证

**Files:**

- Modify: `assets/scripts/framework/README.md`
- Modify: `docs/design/ArpgFramework.md`

**Interfaces:**

- Consumes: Task 1–3 完成的公开 API。
- Produces: 文档中的句柄层用法与接入说明。

- [ ] **Step 1: 更新框架 README**

在 `## 平台适配器` 的 `### Cocos` 列表中加入一行：

```markdown
- `CocosAssetManager`
```

在该列表后的段落中加入：

```markdown
`CocosAssetManager` 是资源句柄层：`load(bundleName, assetPath, Type)` 返回 `AssetHandle`，
句柄同时持有 Asset 引用和 Bundle 租约。同一路径同一类型的并发加载只执行一次，
最后一个句柄 `dispose()` 时归还资源。新代码优先使用句柄，`CocosBundleLoader.loadAsset`
仍保留为低层接口。
```

- [ ] **Step 2: 更新现行设计**

在 `docs/design/ArpgFramework.md` 第 3.3 节 `adapters/cocos` 一行中，把

```markdown
- `adapters/cocos`：节点池、Bundle、存档、输入、音频、UI 和设置持久化。
```

改为：

```markdown
- `adapters/cocos`：节点池、Bundle、资源句柄、存档、输入、音频、UI 和设置持久化。
```

- [ ] **Step 3: 全量验证**

Run: `npm run verify`
Expected: 退出码 0，`format:check`、`lint`、`verify:types`、`vitest` 全部通过。

Run: `npm run verify:architecture`
Expected: 退出码 0。

- [ ] **Step 4: 提交（用户已授权时）**

```bash
git add assets/scripts/framework/README.md docs/design/ArpgFramework.md
git commit -m "docs(cocos): 补充资源句柄层说明" -m "更新框架 README 适配器清单与现行设计的 Cocos 适配职责。"
```

---

## 验证清单

- `npx vitest run tests/game/adapters/CocosAssetManager.test.ts` 通过。
- `npx vitest run tests/game/adapters/CocosAudioBackend.test.ts tests/game/adapters/CocosBundleLoader.test.ts` 通过。
- `npm run verify` 通过。
- 框架子模块 `git -C assets/scripts/framework status` 干净，根仓库记录新子模块指针。
- 未引入 `any`，未使用深层导入。
