# 运行时核心实现计划

> **面向自动执行者：** 必须使用 `superpowers:subagent-driven-development`（推荐）或 `superpowers:executing-plans` 按任务逐项执行，并维护复选框状态。

**目标：** 建立与引擎无关的可移植运行时内核及完整测试基线。

**架构：** Kernel 只负责契约、事件、时间、随机数、对象池、模块生命周期、配置访问和存档抽象，不引用 `cc`、DOM、Node.js 或微信 API。测试放在游戏仓库，因为运行时仓库会挂载在 Creator 资产库内并保持纯运行时代码。

**技术栈：** TypeScript 严格模式、Vitest、npm。

**规格：** `docs/superpowers/specs/2026-11-20-cocos-arpg-framework-design.md`

## 全局约束

- 使用 Cocos Creator 3.8.8。
- 禁止 `any`。
- TypeScript 文件和主要导出使用 PascalCase。
- 不使用 `I`、`E`、`T` 类型前缀。
- 缩进固定为 4 个空格，禁止 Tab。
- 预期业务失败使用 `OperationResult`。
- Kernel 不依赖 `cc`、DOM、Node.js 或微信 API。
- 有状态类必须支持确定性释放。
- 逻辑帧默认 60 Hz，单帧最多追赶 3 步。
- 存档包含版本和校验和。
- 资产持久化使用 32 位 `AssetCode`。
- 提交使用 Conventional Commits，格式为 `type(scope): subject`；仓库级初始化可省略 scope。

---

### 任务 1：初始化本地仓库与运行时测试环境

**文件：**

- 新建：`cocos-game-framework-runtime/package.json`
- 新建：`cocos-game-framework-runtime/public/version.ts`
- 新建：`cocos-game-framework-runtime/.gitignore`
- 新建：`cocos-game-framework-runtime/.prettierrc.json`
- 新建：`cocos-game-framework-runtime/.editorconfig`
- 新建：`game-arpg/package.json`
- 新建：`game-arpg/tsconfig.json`
- 新建：`game-arpg/tsconfig.test.json`
- 新建：`game-arpg/vitest.config.ts`
- 新建：`game-arpg/.prettierrc.json`
- 新建：`game-arpg/.prettierignore`
- 新建：`game-arpg/.editorconfig`
- 新建：`game-arpg/.gitignore`
- 新建：`game-arpg/import-map.json`
- 测试：`game-arpg/tests/runtime/Version.test.ts`

**接口：**

- 消费：Cocos Creator 3.8.8 工程目录 `game-arpg`。
- 产出：`RUNTIME_VERSION: string`、`@framework/*` 别名、`test`、`format`、`verify:types` 命令。

- [x] **步骤 1：初始化三个本地仓库**

在 `F:\programs\AIFrameWork` 下执行：

```powershell
git -C game-arpg status --short --branch
git init -b main cocos-game-framework-runtime
git init -b main cocos-game-framework-tools
```

预期：`game-arpg` 位于 `main`，规格已经提交，没有未提交内容。

- [x] **步骤 2：先写失败的版本测试**

```ts
import { describe, expect, it } from 'vitest';
import { RUNTIME_VERSION } from '@framework/public/version';

describe('运行时版本', () => {
    it('导出初始语义化版本', () => {
        expect(RUNTIME_VERSION).toBe('0.1.0');
    });
});
```

- [x] **步骤 3：运行测试并确认失败**

执行：`npm test -- tests/runtime/Version.test.ts`

预期：失败，因为 `@framework/public/version` 尚不存在。

- [x] **步骤 4：建立测试、格式化和模块解析配置**

`game-arpg/package.json` 至少包含：

```json
{
    "name": "game-arpg",
    "private": true,
    "type": "module",
    "scripts": {
        "test": "vitest run",
        "format": "prettier --write .",
        "format:check": "prettier --check .",
        "verify:types": "tsc --noEmit -p tsconfig.test.json"
    },
    "devDependencies": {
        "@types/node": "latest",
        "prettier": "latest",
        "typescript": "latest",
        "vitest": "latest"
    }
}
```

`game-arpg/.prettierrc.json`：

```json
{
    "useTabs": false,
    "tabWidth": 4,
    "semi": true,
    "singleQuote": true,
    "trailingComma": "all",
    "printWidth": 100,
    "endOfLine": "lf",
    "arrowParens": "always"
}
```

`game-arpg/tsconfig.test.json` 启用 `strict`、`noImplicitAny`、`noUncheckedIndexedAccess`、`exactOptionalPropertyTypes`、`useUnknownInCatchVariables` 和 `noImplicitOverride`。路径 `@framework/*` 指向 `assets/scripts/framework/*`。

`vitest.config.ts` 使用 `fileURLToPath` 将 `@framework` 映射到 `assets/scripts/framework`，测试目录为 `tests/**/*.test.ts`。

`import-map.json`：

```json
{
    "imports": {
        "@framework/": "./assets/scripts/framework/"
    }
}
```

安装依赖：

```powershell
npm install
```

- [x] **步骤 5：实现最小运行时版本文件并提交运行时仓库**

```ts
export const RUNTIME_VERSION = '0.1.0';
```

```powershell
git -C cocos-game-framework-runtime add package.json public/version.ts .gitignore .prettierrc.json .editorconfig
git -C cocos-game-framework-runtime commit -m "chore: initialize runtime package"
```

- [x] **步骤 6：挂载运行时子模块并运行验证**

```powershell
git -c protocol.file.allow=always submodule add ../cocos-game-framework-runtime assets/scripts/framework
npm test -- tests/runtime/Version.test.ts
npm run verify:types
```

预期：版本测试通过，TypeScript 检查退出码为 0。

- [x] **步骤 7：提交游戏仓库测试环境**

```powershell
git add .gitmodules assets/scripts/framework package.json package-lock.json tsconfig.json tsconfig.test.json vitest.config.ts import-map.json .prettierrc.json .prettierignore .editorconfig .gitignore tests/runtime/Version.test.ts
git commit -m "chore: add runtime test harness"
```

---

### 任务 2：核心契约、错误与取消

**文件：**

- 新建：`cocos-game-framework-runtime/kernel/contracts/Disposable.ts`
- 新建：`cocos-game-framework-runtime/kernel/contracts/DomainError.ts`
- 新建：`cocos-game-framework-runtime/kernel/contracts/OperationResult.ts`
- 新建：`cocos-game-framework-runtime/kernel/contracts/CancelToken.ts`
- 新建：`cocos-game-framework-runtime/kernel/contracts/GameModule.ts`
- 新建：`cocos-game-framework-runtime/kernel/contracts/ModuleContext.ts`
- 新建：`cocos-game-framework-runtime/kernel/contracts/Tickable.ts`
- 新建：`cocos-game-framework-runtime/kernel/contracts/index.ts`
- 测试：`game-arpg/tests/runtime/contracts/CancelToken.test.ts`
- 测试：`game-arpg/tests/runtime/contracts/OperationResult.test.ts`

**接口：**

- 产出：`Disposable`、`DomainError`、`OperationResult<T, E>`、`CancelSource`、`CancelToken`、`GameModule`、`Tickable`、`ModuleContext`。

- [x] **步骤 1：写失败测试**

```ts
import { describe, expect, it, vi } from 'vitest';
import { CancelSource, DomainError } from '@framework/kernel/contracts';

describe('取消令牌', () => {
    it('只通知一次并阻止取消后的工作', () => {
        const source = new CancelSource();
        const listener = vi.fn();
        source.token.onCancel(listener);

        source.cancel('页面关闭');
        source.cancel('重复取消');

        expect(source.token.isCancelled).toBe(true);
        expect(listener).toHaveBeenCalledTimes(1);
        expect(() => source.token.throwIfCancelled()).toThrow(DomainError);
    });
});
```

- [x] **步骤 2：确认测试失败**

执行：`npm test -- tests/runtime/contracts`

预期：失败，因为契约模块不存在。

- [x] **步骤 3：实现最小契约**

```ts
export interface Disposable {
    dispose(): void;
}

export class DomainError extends Error {
    public constructor(message: string) {
        super(message);
        this.name = 'DomainError';
    }
}

export type OperationResult<T, E extends Error = DomainError> =
    { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: E };
```

`CancelToken` 在触发监听器前标记取消，监听器只执行一次。`GameModule` 包含 `install/start/stop/dispose`，`Tickable` 单独声明 `tick`。`ModuleContext` 只暴露基础设施端口，不允许字符串键查找。

- [x] **步骤 4：运行测试与类型检查**

```powershell
npm test -- tests/runtime/contracts
npm run verify:types
```

预期：全部通过。

- [x] **步骤 5：提交**

```powershell
git -C cocos-game-framework-runtime add kernel/contracts
git -C cocos-game-framework-runtime commit -m "feat: add kernel contracts"
git add assets/scripts/framework tests/runtime/contracts
git commit -m "test: cover kernel contracts"
```

---

### 任务 3：类型安全事件总线

**文件：**

- 新建：`cocos-game-framework-runtime/kernel/events/EventBus.ts`
- 新建：`cocos-game-framework-runtime/kernel/events/EventSubscription.ts`
- 新建：`cocos-game-framework-runtime/kernel/events/index.ts`
- 测试：`game-arpg/tests/runtime/events/EventBus.test.ts`

**接口：**

- 消费：`Disposable`。
- 产出：`EventBus<Events>`、`on`、`emit`、`queue`、`flush`。

- [x] **步骤 1：写失败的顺序与退订测试**

```ts
type Events = {
    'entity:damaged': { readonly entityId: number; readonly amount: number };
};

it('按优先级派发并安全退订', () => {
    const calls: string[] = [];
    const bus = new EventBus<Events>();
    const low = bus.on('entity:damaged', () => calls.push('low'), 1);
    bus.on('entity:damaged', () => calls.push('high'), 10);

    bus.emit('entity:damaged', { entityId: 1, amount: 2 });
    low.dispose();
    bus.emit('entity:damaged', { entityId: 1, amount: 2 });

    expect(calls).toEqual(['high', 'low', 'high']);
});
```

- [x] **步骤 2：确认失败**

执行：`npm test -- tests/runtime/events/EventBus.test.ts`

预期：失败，因为 `EventBus` 不存在。

- [x] **步骤 3：实现同步派发与延迟队列**

使用 `Map<keyof Events, ListenerRecord[]>` 管理监听器。异构回调以 `unknown` 保存，调用时通过泛型转换到当前事件类型，不使用 `any`。按优先级降序、注册顺序升序派发。`queue` 保存事实，`flush` 在逻辑帧末尾 FIFO 处理，并拒绝同一事件递归派发。

- [x] **步骤 4：运行事件测试**

执行：`npm test -- tests/runtime/events`

预期：优先级、退订、延迟派发和递归保护全部通过。

- [x] **步骤 5：提交**

```powershell
git -C cocos-game-framework-runtime add kernel/events
git -C cocos-game-framework-runtime commit -m "feat: add typed event bus"
git add assets/scripts/framework tests/runtime/events
git commit -m "test: cover typed event bus"
```

---

### 任务 4：固定步长时钟和确定性随机数

**文件：**

- 新建：`cocos-game-framework-runtime/kernel/scheduling/FixedStepClock.ts`
- 新建：`cocos-game-framework-runtime/kernel/random/SeededRandom.ts`
- 新建：`cocos-game-framework-runtime/kernel/random/RandomStreams.ts`
- 新建：`cocos-game-framework-runtime/kernel/random/index.ts`
- 测试：`game-arpg/tests/runtime/scheduling/FixedStepClock.test.ts`
- 测试：`game-arpg/tests/runtime/random/SeededRandom.test.ts`

**接口：**

- 产出：`FixedStepClock.advance(deltaSeconds)`、`SeededRandom.next()`、`RandomStreams.fork(domain)`。

- [x] **步骤 1：写失败测试**

```ts
it('单帧最多推进三个逻辑步', () => {
    const clock = new FixedStepClock({ stepSeconds: 1 / 60, maxCatchUpSteps: 3 });
    expect(clock.advance(1)).toBe(3);
});

it('相同种子生成相同序列', () => {
    const first = new SeededRandom(12345);
    const second = new SeededRandom(12345);
    expect([first.next(), first.next()]).toEqual([second.next(), second.next()]);
});
```

- [x] **步骤 2：确认失败**

执行：`npm test -- tests/runtime/scheduling tests/runtime/random`

预期：失败，因为时钟和随机类不存在。

- [x] **步骤 3：实现稳定算法**

时钟使用整数累加单位，避免浮点漂移。随机数使用 PCG32 或 xorshift32，每次位运算后执行无符号转换。命名随机流由种子和稳定字符串哈希派生，全程禁止 `Math.random`。

- [x] **步骤 4：运行测试**

执行：`npm test -- tests/runtime/scheduling tests/runtime/random`

预期：零增量、小数增量、追赶上限和随机复现全部通过。

- [x] **步骤 5：提交**

```powershell
git -C cocos-game-framework-runtime add kernel/scheduling kernel/random
git -C cocos-game-framework-runtime commit -m "feat: add deterministic time and random"
git add assets/scripts/framework tests/runtime/scheduling tests/runtime/random
git commit -m "test: cover time and random streams"
```

---

### 任务 5：全局对象池

**文件：**

- 新建：`cocos-game-framework-runtime/kernel/pooling/Poolable.ts`
- 新建：`cocos-game-framework-runtime/kernel/pooling/ObjectPool.ts`
- 新建：`cocos-game-framework-runtime/kernel/pooling/PoolStats.ts`
- 新建：`cocos-game-framework-runtime/kernel/pooling/index.ts`
- 测试：`game-arpg/tests/runtime/pooling/ObjectPool.test.ts`

**接口：**

- 产出：`ObjectPool<T extends Poolable>`，包含 `prewarm`、`acquire`、`release`、`clear`、`getStats`。

- [x] **步骤 1：写失败的对象复用测试**

```ts
it('回收后复用并重置对象状态', () => {
    let created = 0;
    const pool = new ObjectPool({
        create: () => ({
            active: false,
            onSpawn: vi.fn(),
            onDespawn: vi.fn(),
            dispose: vi.fn(),
            created: ++created,
        }),
        maxSize: 2,
    });

    const first = pool.acquire();
    pool.release(first);
    const second = pool.acquire();

    expect(second).toBe(first);
    expect(created).toBe(1);
    expect(second.onSpawn).toHaveBeenCalledTimes(2);
});
```

- [x] **步骤 2：确认失败**

执行：`npm test -- tests/runtime/pooling/ObjectPool.test.ts`

预期：失败，因为对象池不存在。

- [x] **步骤 3：实现对象池**

`acquire` 优先取空闲对象，否则在上限内创建。`release` 调用 `onDespawn`，拦截重复归还，超过空闲上限时释放。`clear` 只释放空闲对象。统计包含活跃、空闲、创建和复用数量。

- [x] **步骤 4：运行对象池测试**

执行：`npm test -- tests/runtime/pooling`

预期：复用、容量、重复归还和清理全部通过。

- [x] **步骤 5：提交**

```powershell
git -C cocos-game-framework-runtime add kernel/pooling
git -C cocos-game-framework-runtime commit -m "feat: add object pool"
git add assets/scripts/framework tests/runtime/pooling
git commit -m "test: cover object pool lifecycle"
```

---

### 任务 6：存档信封、编解码和迁移

**文件：**

- 新建：`cocos-game-framework-runtime/kernel/save/SaveStorage.ts`
- 新建：`cocos-game-framework-runtime/kernel/save/SaveCodec.ts`
- 新建：`cocos-game-framework-runtime/kernel/save/SaveService.ts`
- 新建：`cocos-game-framework-runtime/kernel/save/SaveEnvelope.ts`
- 新建：`cocos-game-framework-runtime/kernel/save/index.ts`
- 测试：`game-arpg/tests/runtime/save/SaveService.test.ts`

**接口：**

- 产出：`SaveStorage.read/write/remove`、`SaveCodec.encode/decode`、`SaveService.load/save/remove`。

- [x] **步骤 1：写失败的损坏恢复测试**

```ts
it('解码失败时不覆盖原存档', async () => {
    const storage = new MemorySaveStorage({ 'arpg:test': 'corrupt' });
    const service = new SaveService({
        key: 'arpg:test',
        storage,
        codec: new JsonSaveCodec<{ version: number; value: number }>(),
        migrate: (value) => value,
    });

    const result = await service.load();

    expect(result.ok).toBe(false);
    expect(storage.values.get('arpg:test')).toBe('corrupt');
});
```

- [x] **步骤 2：确认失败**

执行：`npm test -- tests/runtime/save/SaveService.test.ts`

预期：失败，因为存档服务不存在。

- [x] **步骤 3：实现版本校验与迁移顺序**

存档信封包含 `formatVersion`、`contentVersion`、`checksum` 和 `payload`。先校验信封和校验和，再执行纯迁移函数。写入失败保持原内存状态。存储后端通过接口注入，Kernel 不直接调用 `sys.localStorage`。

- [x] **步骤 4：运行存档测试**

执行：`npm test -- tests/runtime/save`

预期：Unicode、校验和错误、迁移失败和恢复行为全部通过。

- [x] **步骤 5：提交**

```powershell
git -C cocos-game-framework-runtime add kernel/save
git -C cocos-game-framework-runtime commit -m "feat: add save contracts"
git add assets/scripts/framework tests/runtime/save
git commit -m "test: cover save recovery"
```

---

### 任务 7：模块注册表与确定性生命周期

**文件：**

- 新建：`cocos-game-framework-runtime/kernel/modules/ModuleManifest.ts`
- 新建：`cocos-game-framework-runtime/kernel/modules/ModuleDefinition.ts`
- 新建：`cocos-game-framework-runtime/kernel/modules/ModuleRegistry.ts`
- 新建：`cocos-game-framework-runtime/kernel/modules/index.ts`
- 测试：`game-arpg/tests/runtime/modules/ModuleRegistry.test.ts`

**接口：**

- 产出：`ModuleRegistry.register`、`startAll`、`stopAll`、`disposeAll`、`getState`。

- [x] **步骤 1：写失败的依赖顺序测试**

```ts
it('按依赖启动并反向停止', async () => {
    const order: string[] = [];
    const registry = new ModuleRegistry();
    registry.register(module('quest', ['rules'], order));
    registry.register(module('rules', [], order));

    const result = await registry.startAll();

    expect(result.ok).toBe(true);
    expect(order).toEqual(['rules:start', 'quest:start', 'quest:stop', 'rules:stop']);
});
```

- [x] **步骤 2：确认失败**

执行：`npm test -- tests/runtime/modules/ModuleRegistry.test.ts`

预期：失败，因为模块注册表不存在。

- [x] **步骤 3：实现依赖排序和状态机**

拒绝重复 ID、缺失依赖、循环依赖和重复注册。状态流为 `Created -> Installed -> Started -> Stopped -> Disposed`。安装失败时回滚已安装模块，停止和释放按依赖逆序执行。

- [x] **步骤 4：补幂等和失败测试**

执行：`npm test -- tests/runtime/modules`

预期：重复启动、安装回滚、缺失依赖和释放失败聚合全部通过。

- [x] **步骤 5：提交**

```powershell
git -C cocos-game-framework-runtime add kernel/modules
git -C cocos-game-framework-runtime commit -m "feat: add module registry"
git add assets/scripts/framework tests/runtime/modules
git commit -m "test: cover module lifecycle"
```

---

### 任务 8：只读配置仓库

**文件：**

- 新建：`cocos-game-framework-runtime/kernel/config/ConfigTable.ts`
- 新建：`cocos-game-framework-runtime/kernel/config/ConfigRepository.ts`
- 新建：`cocos-game-framework-runtime/kernel/config/index.ts`
- 测试：`game-arpg/tests/runtime/config/ConfigRepository.test.ts`

**接口：**

- 产出：`ConfigRepository.register`、`getTable`、`getById`。

- [x] **步骤 1：写失败的不可变表测试**

```ts
it('返回只读表并拒绝重复注册', () => {
    const repository = new ConfigRepository();
    repository.register('arpg.combat.Skill', [{ id: 'slash', damageRatio: 1.2 }]);

    const table = repository.getTable('arpg.combat.Skill');

    expect(table.getById('slash')?.damageRatio).toBe(1.2);
    expect(() => repository.register('arpg.combat.Skill', [])).toThrow(DomainError);
});
```

- [x] **步骤 2：确认失败**

执行：`npm test -- tests/runtime/config/ConfigRepository.test.ts`

预期：失败，因为配置仓库不存在。

- [x] **步骤 3：实现主键索引和只读视图**

注册时建立 `ReadonlyMap` 主键索引，拒绝重复表、重复 ID、空 ID 和外部修改。Kernel 不包含业务表名，生成的配置类型由游戏仓库导入。

- [x] **步骤 4：运行配置仓库测试**

执行：`npm test -- tests/runtime/config`

预期：重复 ID、缺失表、只读访问全部通过。

- [x] **步骤 5：提交**

```powershell
git -C cocos-game-framework-runtime add kernel/config
git -C cocos-game-framework-runtime commit -m "feat: add config repository"
git add assets/scripts/framework tests/runtime/config
git commit -m "test: cover config repository"
```

---

### 任务 9：公共入口与运行时总验收

**文件：**

- 新建：`cocos-game-framework-runtime/kernel/index.ts`
- 新建或修改：`cocos-game-framework-runtime/public/index.ts`
- 修改：`game-arpg/import-map.json`
- 修改：`game-arpg/package.json`
- 测试：`game-arpg/tests/runtime/public/PublicExports.test.ts`

**接口：**

- 产出：`@framework/kernel` 和 `@framework/public` 稳定入口。

- [x] **步骤 1：写失败的公共导出测试**

```ts
import {
    CancelSource,
    ConfigRepository,
    EventBus,
    FixedStepClock,
    ModuleRegistry,
    ObjectPool,
    RUNTIME_VERSION,
    SeededRandom,
} from '@framework/public';

it('从公共入口导出运行时基础能力', () => {
    expect(RUNTIME_VERSION).toBe('0.1.0');
    expect(CancelSource).toBeTypeOf('function');
    expect(ConfigRepository).toBeTypeOf('function');
    expect(EventBus).toBeTypeOf('function');
    expect(FixedStepClock).toBeTypeOf('function');
    expect(ModuleRegistry).toBeTypeOf('function');
    expect(ObjectPool).toBeTypeOf('function');
    expect(SeededRandom).toBeTypeOf('function');
});
```

- [x] **步骤 2：确认失败**

执行：`npm test -- tests/runtime/public`

预期：失败，因为公共导出不完整。

- [x] **步骤 3：建立显式公共入口和总校验命令**

在 `package.json` 增加：

```json
{
    "verify": "npm run format:check && npm run verify:types && npm test"
}
```

`public/index.ts` 只重新导出公共契约和实现，不随意暴露内部目录。更新 `import-map.json`，保持 Creator 与 Vitest 路径一致。

- [x] **步骤 4：运行完整运行时验证**

```powershell
npm run format
npm run verify
```

预期：Prettier、TypeScript 和全部运行时测试通过。

- [x] **步骤 5：提交**

```powershell
git -C cocos-game-framework-runtime add kernel public
git -C cocos-game-framework-runtime commit -m "feat: expose runtime core"
git add assets/scripts/framework import-map.json package.json tests/runtime
git commit -m "test: verify runtime public surface"
```
