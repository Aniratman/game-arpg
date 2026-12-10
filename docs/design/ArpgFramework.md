# Cocos Creator ARPG 框架设计

- 状态：现行设计
- 目标引擎：Cocos Creator 3.8.8
- 目标平台：Web、微信小游戏、抖音小游戏
- 最后对齐：2026-12-01

本文描述当前仓库已经落地的架构和约束。首版详细实施计划保留在 `docs/superpowers/plans`，用于追溯交付过程；计划中的旧路径和旧接口以本文为准。

## 1. 目标与边界

项目目标是交付一个可运行的 ARPG Roguelike 垂直切片，同时验证一套可复用的 Cocos 游戏框架：

- 通用运行时、Creator 适配器和微信适配器可通过子模块复用。
- Excel 是玩法数值、文本和资源映射的唯一来源。
- 业务逻辑通过明确端口、事件和生命周期契约协作。
- 高频战斗对象必须复用，微信包体和内存必须可检查。
- AI 与开发者共用同一套工程规范和验证命令。

首版不包含联网、账号、支付、排行榜、广告、云存档、完整 ECS 或多人同步。

## 2. 仓库组成

| 仓库                           | 职责                                          | 本地目录                   |
| ------------------------------ | --------------------------------------------- | -------------------------- |
| `game-arpg`                    | ARPG 业务、Creator 资产、项目组合根和验收     | 根目录                     |
| `cocos-game-framework-runtime` | Kernel、通用模块、Cocos/微信适配器            | `assets/scripts/framework` |
| `cocos-game-framework-tools`   | Excel、Schema、生成物、质量检查和 Bundle 工具 | `tools/framework`          |

两个子模块以 Git submodule 固定提交。依赖统一从仓库根目录通过 npm workspace 安装：

- 根目录提供共享依赖和 workspace 链接。
- 不在 `assets` 下安装 `node_modules`。
- 子模块可以保留独立 `package.json` 和锁文件，用于独立开发与发布。

## 3. 工程边界

### 3.1 Kernel

`framework/kernel` 提供不依赖 Creator 的通用能力：

- 领域错误和 `OperationResult`。
- `EventBus`、`FixedStepScheduler`、`Tickable`。
- 对象池、随机数和存档信封。
- 配置仓库和模块生命周期。

Kernel 不导入 `cc`、DOM、Node.js 或微信全局对象。

### 3.2 通用模块

`framework/modules` 只依赖 Kernel 的公共契约，包括：

- app-lifecycle、audio、input、localization。
- guide、quest、reddot、reward、rules、settings。
- ui-flow、user-asset。

模块不得跨功能深导入。公共访问统一通过 `@framework/<module>`。

### 3.3 平台适配器

`framework/adapters` 是 Creator、浏览器和宿主平台 API 的唯一通用边界：

- `adapters/cocos`：节点池、Bundle、资源句柄、存档、输入、音频、UI 和设置持久化。
- `adapters/platform`：读取 Cocos 运行时平台并选择具体适配器。
- `adapters/platform/web`：浏览器可见性与生命周期。
- `adapters/platform/wechat`：微信生命周期、安全区、内存告警和平台服务。
- `adapters/platform/bytedance`：抖音生命周期、安全区、内存告警和平台服务。

业务层不得直接访问 Creator 节点树、浏览器 DOM、`wx` 或 `tt` 全局对象。

### 3.4 ARPG 业务

`features/arpg` 按职责分层：

- `domain`：纯 TypeScript 战斗、地牢、装备、掉落和运行状态。
- `application`：战斗、生成、奖励、任务和引导编排。
- `content`：Excel 内容加载和内容接口。
- `runtime`：Creator 视图、输入和场景边界。
- `ui`：项目 UI 适配。

`project` 是唯一同时了解模块装配、场景和平台适配器位置的项目组合根。

## 4. 模块契约

模块实现 `GameModule`：

```ts
interface GameModule {
    install(context: ModuleContext): Promise<void>;
    start(): Promise<void>;
    stop(): Promise<void>;
    dispose(): Promise<void>;
}
```

`ModuleContext` 提供运行版本、事件总线和固定步长调度器。模块依赖由项目清单声明，`ModuleRegistry` 负责拓扑排序和生命周期回滚。

公共模块采用以下原则：

- 构造函数显式注入依赖。
- 命令返回 `OperationResult<T>`，不返回自由字符串错误。
- 长生命周期异步操作使用 `CancelToken`。
- 事件只广播已经发生的事实。
- 内部可变集合不直接暴露给外部。
- 持久化模块提供快照、恢复和版本迁移边界。

项目通过 `.ts` 导入时使用显式别名，例如 `@framework/kernel`、`@framework/quest`。禁止通配别名、深层模块路径和 `db://` 静态导入。`import type` 只能出现在类型位置；架构检查会拒绝其运行期使用。

## 5. 运行时基础设施

### 5.1 初始化顺序

1. 初始化生命周期、日志、平台适配器和存储。
2. 加载 `config-common` 与 `config-arpg`。
3. 构建项目内容模型。
4. 注册项目模块并执行依赖排序。
5. 恢复设置、用户资产、任务和红点状态。
6. 启动 UI、音频、输入和游戏会话。
7. 进入主菜单并加载运行期 Bundle。

### 5.2 事件与时间

- 全局事件通过 `EventBus` 传递。
- 战斗按固定逻辑步长推进，渲染帧只触发一次追赶推进。
- 逻辑事件在帧末批量刷新，避免跨系统直接调用形成隐式依赖。

### 5.3 对象池

- 高频节点从全局对象池获取。
- 战斗内禁止创建高频长生命周期节点。
- 对象池记录类型、活跃数、空闲数和容量，超限明确失败。

### 5.4 存档

- 存档使用带格式版本、内容版本和校验和的信封。
- 唯一的恢复入口负责结构校验和迁移。
- 写入失败不得破坏上一份有效存档。
- 设置、任务、红点和用户资产各有独立存档键。

## 6. 通用模块

| 模块          | 当前能力                                       |
| ------------- | ---------------------------------------------- |
| app-lifecycle | 暂停栈、前后台状态和平台绑定                   |
| audio         | 音量、静音、并发限制和句柄释放                 |
| input         | 上下文栈、优先级和输入阻塞                     |
| localization  | 语言注册、回退链、参数格式化和切换事件         |
| settings      | 类型化定义、范围校验、版本迁移、回滚和变更通知 |
| rules         | compare、collection、all、any、not、event 条件 |
| quest         | 依赖、事件目标、进度、自动完成策略、奖励和存档 |
| guide         | 线性步骤、输入阻塞、跳过和持久化边界           |
| reddot        | 条件刷新、树聚合、优先级和已读持久化           |
| reward        | 准备、提交、回滚、幂等键和处理器注册           |
| ui-flow       | 页面、弹窗、通知和加载状态                     |
| user-asset    | 定义、实例、容器、事务、查询和持久化           |

## 7. 用户资产

资产模型区分：

- `AssetKey`：稳定业务身份。
- `AssetCode`：固定布局的 32 位运行时编号。
- `InstanceId`：唯一实例身份。

资产定义和容器策略来自 Excel。运行时只使用 `AssetCodeCodec` 进行位域编解码，禁止业务代码自行位运算。资产存档包含容器余额、实例状态和布局版本。

## 8. ARPG 垂直切片

当前垂直切片包含：

- 三种武器和五种技能。
- 六种普通敌人和一个 Boss。
- 三层随机地牢、房间类型和 Boss 流程。
- 装备、遗物、掉落和奖励三选一。
- 主线任务链、五步新手引导和红点闭环。
- 主菜单、战斗、奖励、结算和背包页面。

玩法数值、概率、敌人、房间和文本均来自 Excel。代码只保存协议、状态机和业务规则。

## 9. Excel 与 Schema

### 9.1 源文件组织

正式规范采用“同一业务域下的多 Sheet 工作簿”：

- 工作簿文件名只用于组织文件。
- TableKey 由目录命名空间和 Sheet 名构成。
- 每个 Sheet 的第 1 至 3 行固定为字段、类型和说明。
- 第 4 行开始为数据。
- 每张表必须包含字符串主键 `id`。

Schema 位于 `configs/tables/<namespace>/schema/*.schema.json`，是可选的高级约束层，支持：

- Schema 漂移检查。
- Excel 类型行中的集中枚举 `enum:<Name>` 和内联枚举。
- 复合唯一键。
- 固定数值范围。
- 基于同行字段的范围和选项校验。
- 带嵌套 `properties` 和 `required` 的对象字段。

集中枚举成员定义位于现有 `schema/*.schema.json` 的顶层 `enums`，同时用于运行时枚举生成、Excel 取值校验和配置类型生成。

基础类型、数组和 `ref:<TableKey>` 外键直接由 Excel 类型行驱动。简单表不需要 Schema，`npm run config:schema:init` 可生成缺失的约束和枚举骨架。

Excel 第三行的中文字段说明会作为 JSDoc 写入 `ConfigTypes.ts`，生成类型和配置源头保持同步。

本地化默认语言由 `setting.localization.locale` 的 `defaultValue` 决定。`Locale` 表经过稳定 ID 排序后不能作为默认语言依据。

### 9.2 生成物

`config:export` 生成：

- 各 Bundle 的 `manifest.json` 和配置 JSON。
- `ConfigTypes.ts`。
- `ConfigEnums.ts`。
- `TableKeys.ts`。
- `IdTypes.ts`。
- `TableRegistry.ts`。

生成物禁止手工修改。Excel、Schema、JSON、类型和 manifest 必须在同一提交中保持一致。

### 9.3 命令

```powershell
npm run config:check
npm run config:export
npm run config:watch
npm run project:generate
npm run asset:allocate
```

## 10. Bundle

当前 Bundle：

| Bundle          | 内容                                   |
| --------------- | -------------------------------------- |
| 主包            | Boot 场景、启动脚本、框架代码和基础 UI |
| `config-common` | shared 配置                            |
| `config-arpg`   | ARPG 配置                              |
| `arpg-common`   | 通用运行期资源                         |
| `arpg-ui`       | 页面与 UI 资源                         |
| `arpg-world`    | 战斗和世界资源                         |

Bundle 计划由 `configs/project-manifest.json` 生成，不在业务代码中写死。配置输出位置由 `configs/bundle-map.json` 决定。

微信主包预算为 3.6 MB。构建完成后必须执行 `npm run verify:bundles`。

## 11. 质量门禁

统一验证包括：

- Prettier。
- ESLint，零错误、零警告。
- 主运行时和测试两套 TypeScript 配置。
- 单元测试。
- Excel 与 Schema 校验。
- 文件命名。
- 架构边界和 `import type` 运行期使用。
- AssetCode 唯一性和布局。
- 微信 Bundle 预算。

常用命令：

```powershell
npm run verify
npm run verify:all
npm run verify:bundles
npm --prefix assets/scripts/framework run verify
npm --prefix tools/framework run verify
```

涉及 Creator 场景、Prefab、配置导入或构建脚本时，必须执行 Creator 构建并检查 Console。

## 12. AI 协作

`docs/ai/SourceRules.md` 是人工维护的唯一规则源。`AGENTS.md`、`CLAUDE.md` 和 `.cursor/rules/ProjectRules.mdc` 由 `npm run ai:sync` 生成。

开发流程、改动模板和验证要求分别见：

- `docs/ai/Workflow.md`
- `docs/ai/ChangeTemplate.md`
- `docs/qa/DesignConformanceIssues.md`
- `docs/qa/WechatAcceptance.md`

## 13. 验收与后续

当前自动化验收要求：

- 主工程完整验证通过。
- 工具链独立验证通过。
- 运行时子模块格式和 lint 通过。
- Creator 微信构建成功。
- 主包和分包满足预算。

仍需人工补齐的微信发布证据记录在 `docs/qa/WechatAcceptance.md`。

后续外围玩法通过新的功能模块、Excel 命名空间和 Bundle 扩展，不修改通用 Kernel，也不提前创建空壳模块。
