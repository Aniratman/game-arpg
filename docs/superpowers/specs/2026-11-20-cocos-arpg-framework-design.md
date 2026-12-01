# Cocos Creator 3.8.8 微信小游戏 ARPG Roguelike 框架设计规格

> 注：本文保留原始设计过程。当前目录结构与命名以 docs/ai/SourceRules.md、README.md 和仓库实际资源为准；8.5.1 的现阶段规范优先于早期目录树。

- 日期：2026-11-20
- 状态：已确认设计，待规格审阅
- 目标编辑器：Cocos Creator 3.8.8
- 目标平台：微信小游戏
- 商业模式：首版离线单机
- 首版形态：工程级可玩垂直切片
- 项目语言：TypeScript 严格模式，禁止 `any`

## 1. 目标与边界

### 1.1 目标

构建一个可长期扩展、低耦合、配置驱动、适合 AI 协同开发的 2D 俯视角 ARPG Roguelike 框架。

首版必须完整验证以下闭环：

1. 主菜单进入一局随机地牢。
2. 角色进行实时移动、普攻、技能和闪避。
3. 房间清怪、掉落、装备替换和遗物选择形成局内构筑。
4. 三层地牢、精英敌人和 Boss 构成完整本局流程。
5. 成功或死亡后完成结算并写入局外成长。
6. 所有玩法数值、概率、内容和资源映射均来自 Excel。
7. 高频战斗对象全部通过对象池复用。
8. 微信小游戏主包、分包、内存和纹理满足既定预算。

框架运行时和工具链必须可独立版本化，并能通过 Git 子模块接入新项目。

### 1.2 首版内容范围

- 1 名可操作角色。
- 3 种武器类型。
- 2 个主动技能位。
- 1 个闪避位。
- 6 种普通敌人。
- 1 个 Boss。
- 12 件装备。
- 12 个遗物。
- 1 条主线任务链。
- 1 套五步新手引导。
- 简体中文完整内容，以及用于验证回退与切换的英文测试语言。
- 3 层随机地牢。
- 每层 4 至 6 个房间。
- 房间类型：普通战斗、精英、宝箱、休整、Boss。
- 原创占位美术与音效。

玩法体验参考实时动作、房间探索、局内构筑和死亡重开的类型结构，不复刻任何现有游戏的名称、角色、美术、剧情、数值或关卡内容。

### 1.3 非目标

- 首版不实现联网、账号、支付、云存档、排行榜、广告和热更新。
- 首版不完整实现 Match3、DIY 或 Place 外围玩法。
- 首版不制作正式商业美术。
- 首版不引入完整 ECS 框架。
- 首版不将业务脚本拆入 Asset Bundle。
- 首版不实现多人同步或帧同步战斗。

## 2. 仓库与版本边界

本地工作区采用三个并列仓库：

```text
AIFrameWork/
├─ game-arpg/
├─ cocos-game-framework-runtime/
└─ cocos-game-framework-tools/
```

### 2.1 game-arpg

当前 Cocos Creator 游戏项目，负责：

- Creator 场景、预制体和 Bundle 资产。
- 项目启动和模块装配。
- ARPG 玩法模块。
- 项目专属 Excel、Schema 和资源规则。
- AI 协作入口与项目命令。
- 游戏构建与微信发布配置。

`game-arpg` 通过两个 Git 子模块引用框架：

```text
game-arpg/assets/scripts/framework   -> cocos-game-framework-runtime
game-arpg/tools/framework            -> cocos-game-framework-tools
```

运行时子模块位于 Creator 资产库内，必须提交脚本对应的 `.meta`。工具链子模块位于 `assets` 外，不进入 Creator 资产库或游戏包体。

首版使用本地 Git 仓库完成开发和子模块绑定。`.gitmodules` 的本地绑定通过项目脚本完成；以后发布远端仓库时，只更新 `.gitmodules` 地址并重新同步子模块。游戏仓库必须锁定运行时和工具链的精确提交。

### 2.2 cocos-game-framework-runtime

可移植运行时仓库，只包含：

- 与引擎无关的 Kernel。
- Cocos Creator 3.8 通用适配器。
- 微信平台适配器。
- 稳定公共入口和运行版本信息。
- 对应的 `.meta`、许可证和变更日志。

该仓库不包含 ARPG 业务、项目 Excel、示例场景、Node 工具或测试工程。

### 2.3 cocos-game-framework-tools

可复用工具链仓库，包含：

- Excel 导表、Schema 和校验。
- 类型、表键、ID 和清单生成。
- 命名、格式、依赖和架构检查。
- Bundle 体积与重复资源检查。
- AI 指令生成和新项目脚手架。
- 工具链测试。

工具链可以使用 Node.js，但生成的游戏运行时代码不得依赖 Node.js API。

### 2.4 版本规则

- 运行时和工具链使用语义化版本。
- 游戏仓库通过 Git 子模块提交锁定精确版本。
- 每次破坏性公共 API 变更必须升级主版本并记录迁移说明。
- 框架记录支持的 Creator、微信基础库和 TypeScript 版本。
- 游戏仓库不直接修改子模块源码；框架升级必须切换到明确提交。

### 2.5 Git 提交与分支规范

三个仓库统一使用 Conventional Commits 1.0.0：

```text
<type>(<scope>): <subject>

<body>

<footer>
```

- `type` 使用英文小写：`feat`、`fix`、`refactor`、`perf`、`test`、`docs`、`build`、`ci`、`chore`、`style`、`revert`。
- `scope` 在已知模块范围内必须填写，例如 `kernel`、`events`、`save`、`config`、`user-asset`、`ui-flow`、`arpg`、`cocos`、`wechat`、`toolchain`、`ai`、`build`。仓库级文档、子模块挂载或跨模块初始化可以省略为 `type: subject`。
- `subject` 使用英文祈使句，小写开头，不加句号，建议不超过 72 个字符。
- `body` 说明变更原因和影响，可使用中文，行宽不超过 100 个字符。
- 破坏性变更使用 `!` 并在 Footer 写 `BREAKING CHANGE:`。
- 关联需求或规格使用 Footer：`Refs:`、`Spec:`。
- 禁止使用 `update`、`fix bug`、`changes`、`wip` 等无信息摘要。

示例：

```text
feat(user-asset): add transactional rollback

Add prepare, commit and rollback phases for asset changes.

Spec: docs/superpowers/specs/2026-11-20-cocos-arpg-framework-design.md
```

提交粒度与顺序：

1. 一个提交只对应一个可独立复核的逻辑变更。
2. 提交前必须运行该任务声明的测试与类型检查。
3. 运行时或工具链修改先提交对应子模块仓库。
4. 游戏仓库随后提交子模块 gitlink、适配代码和集成测试。
5. 子模块必须干净，禁止提交未初始化内容或脏工作区。
6. Excel、Schema、生成 JSON、生成类型和清单在同一提交中保持一致。
7. 新增或修改 Creator 资产时同步提交 `.meta`。
8. 禁止提交 `library`、`temp`、`build`、`node_modules`、本机路径配置或密钥。

分支与发布：

- `main` 必须始终通过快速验证。
- 功能分支使用 `feat/<topic>`，修复分支使用 `fix/<topic>`，重构分支使用 `refactor/<topic>`。
- 共享分支禁止强制推送和重写历史。
- 运行时与工具链使用 `vX.Y.Z` 标签。
- 游戏构建使用 `game-vX.Y.Z` 标签。
- 未通过 `verify:all` 不得创建发布标签。

工具链提供 `commitlint` 配置和 `verify:commit-message` 命令。本地 Git hook 使用同一规则，CI 再次校验提交范围和消息格式。

## 3. 工程结构

### 3.1 游戏源码

```text
game-arpg/assets/scripts/
├─ framework/                    # 运行时 Git 子模块
├─ features/
│  └─ arpg/
│     ├─ domain/
│     ├─ application/
│     ├─ runtime/
│     ├─ ui/
│     ├─ manifest.ts
│     └─ install.ts
├─ project/
│  ├─ manifest.ts
│  └─ bootstrap/
├─ generated/
│  ├─ config/
│  └─ modules/
├─ boot/
└─ debug/
```

### 3.2 运行时框架

```text
assets/scripts/framework/
├─ kernel/
│  ├─ contracts/
│  ├─ events/
│  ├─ pooling/
│  ├─ random/
│  ├─ scheduling/
│  ├─ modules/
│  ├─ config/
│  ├─ save/
│  ├─ math/
│  └─ index.ts
├─ modules/
│  ├─ rules/
│  ├─ quest/
│  ├─ guide/
│  ├─ localization/
│  ├─ reddot/
│  ├─ app-lifecycle/
│  ├─ ui-flow/
│  ├─ settings/
│  ├─ input/
│  ├─ audio/
│  ├─ reward/
│  └─ user-asset/
├─ adapters/
│  ├─ cocos/
│  │  ├─ assets/
│  │  ├─ audio/
│  │  ├─ input/
│  │  ├─ pooling/
│  │  └─ runtime/
│  └─ wechat/
├─ public/
│  ├─ index.ts
│  └─ version.ts
└─ package.json
```

### 3.3 依赖方向

允许的依赖方向：

```text
boot -> project -> features/arpg -> framework/public
framework/modules/quest -> framework/modules/rules -> framework/kernel
framework/modules/quest -> framework/modules/reward
framework/modules/guide -> framework/modules/rules -> framework/kernel
framework/modules/guide -> framework/modules/ui-flow
framework/modules/reddot -> framework/modules/rules -> framework/kernel
framework/modules/localization -> framework/kernel
framework/modules/settings -> framework/kernel
framework/modules/audio -> framework/modules/settings -> framework/kernel
framework/modules/input -> framework/kernel
framework/modules/app-lifecycle -> framework/kernel
framework/modules/ui-flow -> framework/modules/localization -> framework/modules/input -> framework/kernel
framework/modules/reward -> framework/modules/rules -> framework/kernel
framework/modules/user-asset -> framework/kernel
framework/adapters -> framework/kernel
features/arpg/runtime -> features/arpg/application -> features/arpg/domain
```

禁止的依赖：

- `framework/kernel` 引用 `cc`、Creator API、DOM 或微信全局对象。
- `framework` 引用游戏业务模块或项目生成类型。
- `domain` 引用 Cocos 节点、组件、动画或场景 API。
- 功能模块导入其他功能模块的内部文件。
- 业务代码通过相对路径深层导入框架内部实现。
- Bundle 内出现业务 `.ts` 文件。
- 循环模块引用。

游戏代码只能通过以下稳定公共入口访问框架：

```text
@framework/kernel
@framework/cocos
@framework/wechat
@framework/rules
@framework/quest
@framework/guide
@framework/localization
@framework/reddot
@framework/app-lifecycle
@framework/ui-flow
@framework/settings
@framework/input
@framework/audio
@framework/reward
@framework/user-asset
```

具体路径由 `import-map.json` 和 `tsconfig.json` 的 `paths` 同步维护。

## 4. 模块协议与启动流程

每个可安装模块必须提供 `manifest.ts` 和 `install.ts`。

### 4.1 模块生命周期

模块清单至少声明：

- 模块 ID。
- 版本。
- 依赖模块。
- 使用的配置命名空间。
- 使用的 Asset Bundle。
- 提供和消费的事件。
- 安装、启动、停止和释放顺序。

所有模块实现统一生命周期：

```ts
interface GameModule {
    install(context: ModuleContext): Promise<void>;
    start(): Promise<void>;
    stop(): Promise<void>;
    dispose(): Promise<void>;
}

interface Tickable {
    tick(deltaSeconds: number): void;
}
```

`tick` 是独立能力，只由需要逐帧执行的模块实现。模块生命周期方法必须可重复调用且保持幂等，重复停止或释放不得抛出预期异常。

每个模块必须达到统一的完成定义：

- 提供稳定的公共类型和入口，外部不能依赖内部实现。
- 声明配置、资源、事件和模块依赖。
- 覆盖正常流程、失败流程、重复调用和释放流程。
- 有明确的持久化结构或声明为无持久化状态。
- 有单元测试和必要的集成测试。
- 提供诊断计数或状态快照。
- 实现幂等安装、停止和释放。
- 不得依赖其他模块的私有状态。

### 4.2 公共端口、SPI 与内部实现

模块生命周期类不是业务 API。每个模块通过独立公共端口暴露能力，业务代码不得直接依赖模块实现类。

| 模块               | 公共端口                                   |
| ------------------ | ------------------------------------------ |
| AppLifecycleModule | `AppLifecycleService`                      |
| UIFlowModule       | `NavigationService`、`NotificationService` |
| SettingsModule     | `SettingsService`                          |
| InputModule        | `InputService`                             |
| AudioModule        | `AudioService`                             |
| LocalizationModule | `LocalizationService`                      |
| UserAssetModule    | `AssetQueryService`、`AssetCommandService` |
| RulesModule        | `RuleService`                              |
| QuestModule        | `QuestQueryService`、`QuestCommandService` |
| GuideModule        | `GuideService`                             |
| RedDotModule       | `RedDotService`                            |
| RewardModule       | `RewardService`                            |

SPI 表示模块调用外部实现的反向边界：

- `RewardHandler`
- `ConditionProvider`
- `LocalizationProvider`
- `GuidePresenter`
- `InputSource`
- `AudioBackend`
- `AssetPolicy`
- `SceneTransitionHandler`

`Repository`、`Registry`、`Resolver`、`Codec` 和 `Transaction` 默认属于内部实现，只有确实需要跨模块替换或测试注入时才提升为公共端口。

公共端口必须：

- 使用只读输入和只读值对象。
- 不暴露 Creator 节点、组件、Node.js 对象或微信全局对象。
- 不在一次接口中混合查询、命令和资源生命周期。
- 使用职责明确的查询端口和命令端口。
- 保持向后兼容，由 semantic version 管理。

模块依赖通过 `ModuleManifest` 声明，启动组合根按拓扑顺序装配。禁止在业务代码中通过字符串键查找服务。

### 4.3 结果、错误与取消

预期业务失败使用类型化结果，不通过异常控制业务流程：

```ts
type OperationResult<T, E extends Error = DomainError> =
    { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: E };
```

- 业务失败返回 `OperationResult`。
- 不变量破坏、编程错误和非法内部状态可以抛出异常。
- 公共异步接口明确声明失败结果，不允许只返回裸 `Promise<void>` 而丢失失败原因。
- 长生命周期异步操作接受框架 `CancelToken`。
- `CancelToken` 不依赖 DOM 的 `AbortController`，由 Kernel 提供跨平台实现。
- 取消属于预期结果，不等同于程序异常。
- 页面切换、场景切换、资源预加载和异步奖励必须支持取消或明确声明不可取消。

领域错误使用有业务含义的错误类型，禁止只返回字符串错误码。事件回调和异步任务不得吞掉异常。

### 4.4 启动流程

`project/manifest.ts` 是项目启用的模块清单。工具链根据清单生成 `generated/modules/ModuleRegistry.ts`，启动层只加载启用的模块。

启动流程：

1. 初始化日志、版本信息和平台适配器。
2. 加载 `config-common`。
3. 加载启动所需本地存档和用户设置。
4. 加载 `config-arpg`。
5. 安装本地化、设置、用户资产、规则、奖励和应用服务模块。
6. 安装 ARPG 模块。
7. 预热基础对象池。
8. 加载主菜单 UI Bundle。
9. 进入主菜单。

启动组合根使用 `AppContext` 创建基础设施和模块，并向模块提供窄化的 `ModuleContext`：

- 类型事件总线。
- 配置仓库。
- 对象池服务。
- 资源 Bundle 加载器。
- 固定步长时钟。
- 随机数服务。
- 本地存档服务。
- 输入、音频和日志适配器。

`AppContext` 只在 `bootstrap` 中存在，禁止传入领域、应用或 UI 类，也不提供字符串键服务查找。模块公共端口通过构造函数接收明确依赖。业务模块禁止依赖全局单例。

## 5. 运行时基础设施

### 5.1 类型事件总线

所有领域事件通过事件映射表声明：

```text
domain:action
```

首版核心事件包括：

```text
run:seeded
run:started
run:ended
dungeon:generated
dungeon:room-entered
dungeon:room-cleared
entity:spawned
entity:damaged
entity:healed
entity:died
skill:cast
loot:granted
reward:offered
reward:selected
quest:state-changed
quest:objective-progressed
quest:completed
guide:started
guide:step-changed
guide:finished
app:paused
app:resumed
app:backgrounded
app:foregrounded
app:scene-transitioned
ui:screen-changed
ui:modal-opened
ui:modal-closed
ui:toast-shown
input:context-changed
settings:changed
localization:changed
reddot:changed
reward:granted
reward:failed
asset:granted
asset:consumed
asset:changed
asset:instance-created
asset:container-changed
asset:transaction-committed
asset:transaction-rolled-back
save:written
```

事件负载必须为只读类型。系统通信以领域事实事件为主，不能把所有方法调用都伪装成事件。同步查询使用显式服务接口。

事件在固定逻辑帧末尾按注册顺序和确定优先级派发。禁止在事件派发中递归触发同一事件队列，需要延迟的事件进入下一逻辑帧。

### 5.2 固定步长

- 逻辑默认 60 Hz，由 `system.xlsx` 配置。
- 单帧最多追赶 3 个逻辑步。
- 渲染节点位置可在逻辑步之间插值。
- 超出最大追赶次数时丢弃多余时间，避免死亡螺旋。

### 5.3 随机数

- 使用可复现 PRNG。
- 本局种子、楼层种子、房间种子、战斗随机流和奖励随机流相互独立。
- 不同系统不得共享不可控的全局随机状态。
- 调试面板可显示并复制当前种子。

### 5.4 对象池

全局对象池提供：

- 预热。
- 获取与归还。
- 最大活跃数量。
- 最大空闲数量。
- 创建和复用计数。
- 自动释放空闲对象。
- 场景切换清理。
- 泄漏检测和统计快照。

必须接入对象池的对象：

- 子弹。
- 命中特效。
- 伤害文字。
- 掉落物。
- 敌人表现。
- 临时 UI 列表项。
- 可重复音频播放器。

池容量、预热数量和释放策略来自 `system.xlsx`。战斗开始后直接实例化高频对象视为缺陷，由运行统计和测试检查。

### 5.5 存档

- 使用 Creator 跨平台本地存储接口。
- 存储键使用 `arpg:` 前缀。
- 存档包含版本号、校验和和迁移入口。
- 只在关卡结算、购买、解锁和设置变更等关键节点写入。
- 写入失败时保留上一份有效存档。
- 存档容量在写入前检查。

### 5.6 通用内容与 UI 能力模块

条件、任务和引导作为运行时可选项安装，不进入 Kernel，也不包含 ARPG 业务内容。

`RulesModule` 负责：

- 条件组合，包括 `all`、`any` 和 `not`。
- 数值比较、标记、计数器、事件条件和集合数量条件。
- 游戏模块通过 `ConditionProvider` 注册业务状态。
- 条件定义来自 Excel，生成稳定的条件 ID 和类型。
- 为任务、引导、奖励和功能解锁提供统一判断能力。

`QuestModule` 负责：

- 任务定义、依赖、目标、进度、完成和领奖状态。
- 顺序目标、并列目标、计数目标和隐藏目标。
- 通过强类型事件和规则条件更新目标。
- 通过 `RewardHandler` 发放奖励，不直接依赖背包或 ARPG 模块。
- 存档任务状态、目标进度和已领取奖励。

`GuideModule` 负责：

- 线性步骤和条件分支步骤。
- 等待条件、显示提示、高亮目标、限制输入和恢复输入。
- 通过稳定 UI ID 定位界面，不保存节点路径。
- 通过 `GuidePresenter` 与项目 UI 解耦。
- 支持跳过、重播和完成状态持久化。

`LocalizationModule` 负责：

- 读取 `Locale`、`LocalizationEntry` 和 `LocalizationAsset` 配置。
- 生成 `LocalizationKey` 联合类型，缺失键在构建阶段失败。
- 支持默认语言、回退语言、运行时切换和缺失键诊断。
- 支持 `{name}`、`{count}` 形式的安全参数插值，不使用 `eval`。
- 校验不同语言的参数集合一致。
- 支持每种语言的字体、图片、音频和 Bundle 映射。
- 通过 `LocalizationProvider` 接入 Creator `Label`、`RichText` 和项目 UI。
- 语言切换后广播事件，UI 不直接持有语言全局状态。

`RedDotModule` 负责：

- 使用树形节点表达红点状态。
- 支持圆点、计数和 New 三种显示模式。
- 支持 `any`、`sum` 和 `max` 子节点聚合。
- 条件判断复用 `RulesModule`。
- 仅在相关事件或条件变化时批量刷新，禁止逐帧遍历。
- 通过稳定 `RedDotKey` 绑定 UI，不保存节点路径。
- 支持优先级、排序、已读状态和本地持久化。
- 构建阶段检查父节点循环、无效键、条件引用和聚合规则。

具体任务文本、目标数量、奖励、条件参数、本地化内容和引导内容全部进入项目 Excel。条件提供者、奖励处理器和引导表现由游戏功能模块注册。首版实现上述模块的完整通用核心，并用一条主线任务链和五步新手引导完成闭环验证。

### 5.7 通用应用服务模块

`AppLifecycleModule` 负责：

- 管理 `Boot`、`Loading`、`Running`、`Paused`、`Background` 和 `Shutdown` 状态。
- 使用带原因和令牌的暂停栈，多个系统可同时请求暂停。
- 只有全部暂停令牌释放后才恢复逻辑帧。
- 微信进入后台时暂停时钟、音频和战斗，返回前台时按策略恢复。
- 串行执行场景切换，处理加载进度和失败回滚。
- 在后台切换前触发关键存档写入。
- 广播应用暂停、恢复、前后台和场景切换事件。

`UIFlowModule` 负责：

- 页面栈、弹窗栈和返回处理。
- 串行化异步页面切换，避免重复页面和并发跳转。
- Loading、Toast、确认框和错误提示队列。
- 输入焦点、弹窗遮罩和输入阻塞令牌。
- 页面路由参数类型、`UiKey` 注册和页面 Bundle 引用。
- 页面显示、隐藏、恢复、销毁及资源释放生命周期。
- 同一页面的重复打开策略和返回栈上限来自配置。

`UIFlowModule` 内部拆分为 `ScreenRouter`、`ModalStack`、`NotificationService` 和 `LoadingService`，避免形成单个全能类。

`SettingsModule` 负责：

- 提供类型化设置注册、默认值、范围校验和变更事件。
- 保存主音量、音乐、音效、震动、语言和画质等设置。
- 将设置值与具体应用逻辑解耦，由音频、本地化和画质模块订阅变更。
- 使用版本化存储和迁移函数。
- 写入失败时回滚内存状态并保留上一个有效设置。
- 为设置页面提供可配置选项，不在 UI 中硬编码值域。

`SettingsModule` 内部拆分为 `SettingsRegistry` 和 `SettingsRepository`。每个模块只能注册自己拥有的设置项。

`InputModule` 负责：

- 通过输入上下文栈区分游戏、页面、弹窗和引导。
- 支持上下文优先级、输入阻塞令牌和恢复。
- 每个逻辑帧生成一次只读输入快照，业务系统不在事件回调中直接修改状态。
- 封装虚拟摇杆、触摸、编辑器键鼠和可选输入设备。
- 支持动作映射和可选重绑定。
- 业务代码禁止直接监听 Creator 全局触摸或键盘事件。
- 输入上下文切换和阻塞变化广播事件。

`AudioModule` 负责：

- 音乐、音效、UI 音效和语音总线。
- 音频 ID 到资源路径的配置映射。
- 播放句柄、并发上限、冷却、淡入淡出和停止。
- 音频播放器对象池。
- 音量、静音、暂停、恢复和后台降级。
- 资源缺失和播放失败诊断，不中断游戏主循环。
- 微信前后台和应用暂停事件联动。

`RewardModule` 负责：

- 解析固定奖励、权重奖励、可选奖励和条件奖励。
- 通过 `RewardHandler` 将金币、物品、经验和解锁交给具体游戏模块。
- 使用 `prepare`、`commit` 和 `rollback` 事务阶段保证多类奖励发放的一致性。
- 使用幂等键防止任务、宝箱或重试流程重复发奖。
- 校验奖励配置、数量、容量和处理器可用性。
- 发放成功或失败后广播事件，并记录可诊断结果。

`RewardModule` 内部拆分为 `RewardResolver`、`RewardTransaction` 和 `RewardHandlerRegistry`，不直接修改 ARPG 背包或角色数据。

### 5.8 面向对象设计原则

- 有状态的服务、模块、路由、仓库、解析器和事务使用类封装。
- 数学、条件求值、伤害公式等无状态计算优先使用纯函数和只读值对象。
- 类只暴露完成职责所需的最小公共 API，内部状态使用 `private`。
- 跨模块边界使用接口或抽象协议，具体实现通过依赖注入提供。
- 只在替换实现、隔离适配器、测试替身和跨模块边界时定义接口，不为每个类机械创建接口。
- 接口名称直接表达职责，例如 `RewardHandler`、`LocalizationProvider`、`InputSource`，不使用 `I` 前缀。
- 优先组合，不通过继承复用业务逻辑。继承只用于真正的类型层次和框架契约。
- 每个类只有一个主要变更原因，状态、资源和持久化责任不得混在同一个类中。
- 领域对象负责保护自身不变量，外部不能直接修改其可变字段。
- 事件表示已经发生的领域事实，不承担任意 setter 或远程控制职责。
- 依赖只能通过构造函数或模块上下文显式注入，禁止隐藏的全局单例。
- 不以 `Manager` 作为万能类名称。使用 `Module`、`Service`、`Router`、`Registry`、`Repository`、`Resolver`、`Transaction` 等准确职责名称。
- 每个有资源或监听器的类必须实现确定性释放，并通过测试验证重复释放安全。
- 公共方法不返回可被外部随意修改的内部集合，使用只读视图或值拷贝。
- 面向对象设计不能牺牲严格类型和数据驱动原则，也不以继承层次替代模块组合。

### 5.9 用户资产模块

`UserAssetModule` 管理玩家拥有什么，但不解释装备属性、技能效果或任务规则。

职责包括：

- 资产定义、持有数量、唯一实例和容器位置。
- 可堆叠资产与带动态状态的唯一实例。
- 背包、仓库、货币和本局临时容器。
- 获取、消耗、合并、拆分、移动、锁定、预留和交换。
- 容量、堆叠、合并、容器准入和持久化策略。
- 原子事务、幂等键和审计记录。
- 资产变更事件、存档迁移和索引查询。

资产差异通过 Excel 定义，包括：

- 资产领域和大类。
- 可堆叠性、最大堆叠数量和容器准入。
- 容量、合并和移除策略键。
- 名称本地化键、图标、品质和资源映射。
- 永久、局内和临时持久化范围。

复杂行为通过类型安全的策略注册表实现，例如 `StackPolicy`、`CapacityPolicy`、`MergePolicy` 和 `ContainerRule`。Excel 不保存可执行代码或脚本表达式，未知策略键在导表阶段失败。

#### 身份模型

资产具有三个不同身份：

```text
AssetKey   = equip.weapon.sword.iron
AssetCode  = 0x12280123
InstanceId = 0x0000002A
```

- `AssetKey` 是稳定、可读、面向配置和调试的字符串 ID。
- `AssetCode` 是工具分配的无符号 32 位持久化 ID。
- `InstanceId` 是玩家持有的唯一资产实例 ID。
- 同一个 `AssetCode` 可以对应多个 `InstanceId`。

`AssetCode` 的版本 1 布局固定为：

```text
位 31..28  4 bits   layoutVersion
位 27..24  4 bits   domain
位 23..18  6 bits   kind
位 17..0  18 bits   serial
```

容量为 16 种 domain、每种 64 种 kind、每种 kind 262144 个资产定义。

允许编码进 `AssetCode` 的信息：

- 布局版本。
- 资产领域。
- 资产大类。
- 永久序列号。

禁止编码进 `AssetCode` 的信息：

- 数量、等级、强化、品质变化、随机词条和耐久。
- 绑定、锁定、容器、槽位和所有者。
- 名称、描述、图标和本地化内容。
- 时间戳、交易状态和任务状态。

十六进制只用于配置、日志和调试展示。运行时和存档使用 32 位数字，不保存 `"0x..."` 字符串。所有位运算必须通过 `AssetCodeCodec`，最终使用无符号转换，避免 JavaScript 有符号位运算问题。

#### 编号与查询

- 工具维护独立的 `AssetCodeRegistry` 身份映射。
- 新 `AssetKey` 分配下一个可用编号，编号永不复用。
- `AssetKey` 重命名保留别名并映射到原编号。
- 资产分类变更时分配新编号，并为旧编号生成存档迁移。
- 禁止根据 Excel 行号、数组下标或哈希值生成正式编号。
- 布局版本变化时必须提供旧版本解码器和迁移。

`AssetDefinitionRegistry` 在配置加载后建立只读索引：

```text
Map<AssetCode, AssetDefinition>
Map<AssetKey, AssetCode>
Map<AssetKind, AssetDefinition[]>
```

查询路径为：

```text
AssetCode
-> AssetDefinitionRegistry.getByCode()
-> AssetDefinition

InstanceId
-> AssetInstanceRepository.getInstance()
-> instance.assetCode
-> AssetDefinitionRegistry.getByCode()
```

`serial` 不直接作为配置数组下标，因为退役编号会产生空洞。定义查询使用映射表，保证平均常数时间。

#### 事务与持久化

- 所有数量变化必须通过 `AssetTransaction`，禁止直接修改容器数据。
- 事务支持准备、提交和回滚。
- 同一事务中任一资产操作失败时，所有变更回滚。
- 幂等键防止重复发奖和重复扣除。
- 存档保存 `AssetCode`、数量、`InstanceId` 和动态实例状态。
- `AssetSaveCodec` 使用版本化紧凑二进制格式，再编码为 Base64URL 字符串写入本地存储。
- 存档包含资产目录版本和校验和。
- 调试工具将数字编号解析为 `AssetKey` 和位域信息。

`UserAssetModule` 内部拆分为 `AssetDefinitionRegistry`、`AssetInstanceRepository`、`AssetContainerService`、`AssetPolicyRegistry`、`AssetTransaction`、`AssetQueryService` 和 `AssetSaveCodec`。

ARPG 的 `EquipmentSystem` 使用资产实例实现装备槽和属性效果。通用 `RewardModule` 通过注册 `AssetRewardHandler` 发放资产，不直接依赖 ARPG 背包。

### 5.10 暂不纳入首版的通用候选模块

以下能力保留设计位置，但不在首版实现：

- `EquipmentModule`：装备槽、属性和词条规则属于 ARPG 功能层，首版由项目实现。
- `AchievementModule`：可基于规则、任务和统计模块组合，首版不单独实现。
- `DialogueModule`：作为可选内容包，通过 `UIFlowModule` 展示，不进入基础运行时。
- `ShopModule` 和 `MailModule`：离线垂直切片没有该业务流程，不提前设计成空壳。
- 网络、支付、广告、排行榜、云存档和热更新：明确不属于首版范围。

## 6. ARPG Roguelike 垂直切片

### 6.1 本局流程

```text
主菜单
-> 选择武器
-> 创建本局种子
-> 生成三层地牢
-> 进入房间
-> 实时战斗
-> 掉落、装备替换
-> 战后三选一遗物
-> 精英房/Boss 房
-> 通关或死亡
-> 结算
-> 局外成长
```

### 6.2 核心系统

- `RunSystem`：本局状态、种子、进度和结算。
- `DungeonSystem`：楼层、房间图、房间类型和进入规则。
- `CombatSystem`：攻击、伤害、命中、死亡和连击。
- `AttributeSystem`：基础属性、装备、遗物和临时修正。
- `SkillSystem`：技能施放、冷却、消耗和效果执行。
- `LootSystem`：掉落判定、资源生成和拾取。
- `RewardSelectionSystem`：战后遗物候选与选择，不负责通用奖励发放。
- `SpawnSystem`：敌人组、波次、出生点和预算。
- `MetaProgressionSystem`：局外成长数据，通过通用存档服务持久化。

每个系统保持单一职责，复杂系统可拆为独立服务、状态和纯函数模块。

### 6.3 战斗与碰撞

- 2D 俯视角圆形/AABB 碰撞。
- 空间哈希宽相位。
- 固定逻辑步内的确定顺序。
- 玩家移动使用输入向量和配置中的加速度、最大速度和摩擦。
- 近战使用配置化扇形或矩形判定。
- 远程技能使用配置化发射器、速度和生命周期。
- 伤害管线包含基础值、倍率、固定加成、暴击、防御、抗性和最终修正。
- 所有伤害公式参数来自配置，不在代码中硬编码业务系数。

### 6.4 敌人 AI

敌人行为使用配置驱动状态机：

```text
Idle
Chase
Attack
Retreat
Stagger
Dead
```

感知范围、攻击距离、移动速度、攻击间隔、后撤概率、硬直时间和技能权重来自 Excel。房间障碍使用网格寻路与局部转向结合，不为每个敌人创建独立导航网格。

### 6.5 局内构筑

- 装备提供基础属性和词条。
- 遗物提供可堆叠或唯一的构筑效果。
- 所有效果使用配置化标签、触发条件和修正器描述。
- 属性修正器必须记录来源，移除装备或遗物时能够精确回滚。
- 不允许通过修改显示文本伪造状态，UI 必须读取同一份领域状态。

### 6.6 外围玩法扩展

Match3、DIY 和 Place 不进入首版验收链路，但保留以下接入点：

- 独立功能模块清单。
- 独立配置命名空间。
- 独立 Asset Bundle。
- 与主玩法共享的 `RunSystem` 和奖励事件。
- 不修改 ARPG 战斗核心。

## 7. Excel 配表系统

### 7.1 目录与命名空间

> 当前落地约定（2026-12-01）：正式源文件采用同一业务域下的多 Sheet 工作簿；工作簿文件名只用于文件组织，TableKey 仍由目录命名空间和 Sheet 名组成。Schema 位于各命名空间的 `schema/` 目录，并由 `config:check` 和 `config:export` 统一校验。

```text
configs/
├─ tables/
│  ├─ shared/
│  │  ├─ config/
│  │  │  ├─ System.xlsx
│  │  │  └─ AssetRegistry.xlsx
│  │  ├─ localization/
│  │  │  ├─ Locale.xlsx
│  │  │  ├─ LocalizationEntry.xlsx
│  │  │  └─ LocalizationAsset.xlsx
│  │  ├─ settings/
│  │  │  └─ SettingDefinition.xlsx
│  │  ├─ asset/
│  │  │  ├─ AssetDefinition.xlsx
│  │  │  ├─ AssetContainer.xlsx
│  │  │  ├─ AssetPolicy.xlsx
│  │  │  └─ schema/
│  │  ├─ rules/
│  │  │  └─ Condition.xlsx
│  │  └─ schema/
│  ├─ arpg/
│  │  ├─ character/
│  │  │  ├─ Character.xlsx
│  │  │  ├─ Progression.xlsx
│  │  │  └─ schema/
│  │  ├─ combat/
│  │  │  ├─ Skill.xlsx
│  │  │  ├─ Weapon.xlsx
│  │  │  ├─ Buff.xlsx
│  │  │  └─ schema/
│  │  ├─ dungeon/
│  │  ├─ equipment/
│  │  ├─ loot/
│  │  ├─ guidance/
│  │  │  ├─ Quest.xlsx
│  │  │  ├─ Guide.xlsx
│  │  │  └─ schema/
│  │  ├─ input/
│  │  │  └─ InputAction.xlsx
│  │  ├─ audio/
│  │  │  └─ Audio.xlsx
│  │  ├─ reward/
│  │  │  └─ RewardGroup.xlsx
│  │  └─ ui/
│  │     ├─ UiRoute.xlsx
│  │     ├─ RedDot.xlsx
│  │     └─ schema/
│  └─ peripheral/
│     ├─ match3/
│     ├─ diy/
│     └─ place/
├─ identity/
│  └─ AssetCodeRegistry.json
└─ bundle-map.json
```

`configs/identity/AssetCodeRegistry.json` 是工具维护的身份映射，不进入运行时 Bundle。它记录永久编号、重命名别名和退役编号。

文件夹路径自动形成逻辑命名空间。例如：

```text
configs/tables/arpg/combat/Skill.xlsx
Sheet: Skill
TableKey: arpg.combat.Skill
类型: SkillConfig
JSON: arpg/combat/Skill.json
```

### 7.2 Excel 结构

每个 Sheet 对应一张配置表。Sheet 名使用大驼峰，生成的类型名为 Sheet 名加 `Config`。

固定行结构：

1. 字段名行，字段使用小驼峰。
2. 类型行。
3. 注释与约束说明行。
4. 数据区。

支持的字段类型至少包括：

- `int`
- `number`
- `string`
- `bool`
- `enum:<EnumName>`
- `string[]`
- `int[]`
- `ref:<TableKey>`
- `asset:<AssetType>`

每张表必须有唯一主键 `id`。跨表引用使用完整表键。Schema 文件声明枚举、范围、默认值、唯一键、外键、资源类型和跨表约束。

### 7.3 文件夹清单

每个配置文件夹可以包含 `TableSet.json`，声明：

- 命名空间。
- 默认 Bundle。
- 加载阶段。
- 文件夹级依赖。
- 导出开关。

未提供清单时，工具根据文件夹路径和 `bundle-map.json` 生成默认设置。

### 7.4 Bundle 映射

`configs/bundle-map.json` 使用路径规则映射配置输出，不按业务表名逐项硬编码：

```json
{
    "rules": [
        {
            "match": "shared/**",
            "bundle": "config-common",
            "phase": "boot"
        },
        {
            "match": "arpg/**",
            "bundle": "config-arpg",
            "phase": "run"
        },
        {
            "match": "peripheral/match3/**",
            "bundle": "config-match3",
            "phase": "mode"
        }
    ]
}
```

### 7.5 生成物

运行时数据：

```text
assets/bundles/config-common/
assets/bundles/config-arpg/
assets/bundles/config-match3/
```

类型代码：

```text
assets/scripts/generated/config/
├─ ConfigTypes.ts
├─ TableKeys.ts
├─ IdTypes.ts
└─ TableRegistry.ts
```

生成物不得手改。生成器负责确定性排序、Prettier 格式化、哈希和清单。

### 7.6 校验

导表和检查必须覆盖：

- Sheet 名与类型命名。
- 主键存在、唯一和非空。
- 字段类型转换。
- 数值范围和枚举。
- 外键存在。
- 跨表引用循环。
- 文件夹命名空间冲突。
- 资源路径存在和资源类型匹配。
- Bundle 映射存在。
- 不同环境生成结果一致。
- 生成物与 Excel 和 Schema 同步。

### 7.7 命令

```text
npm run config:check
npm run config:export
npm run config:watch
npm run config:export -- --scope arpg/combat
npm run config:export -- --bundle config-arpg
npm run config:check -- --changed
npm run asset:allocate -- --scope shared/asset
npm run verify:asset-codes
```

`asset:allocate` 只负责为新 `AssetKey` 分配永久编号和保持旧编号稳定。`config:export` 遇到未分配编号必须失败，不能在导表过程中静默改动身份映射。

生产构建前必须执行 `config:check` 和 `config:export`。AI 只能修改 Excel 和 Schema，不得直接修改生成 JSON、生成类型或手工分配资产编号。

## 8. Asset Bundle 设计

### 8.1 主包

主包仅包含：

```text
assets/
├─ scenes/Boot.scene
├─ bundles/arpg-ui/prefabs/screens/
├─ bundles/arpg-common/textures/
├─ scripts/
└─ bundles/
```

所有当前启用模块的脚本进入主包。未来只有在玩法脚本完全自包含、无跨 Bundle 脚本引用且经过真实构建验证时，才允许迁移到独立脚本 Bundle。

### 8.2 Bundle 列表

```text
assets/bundles/
├─ config-common/
├─ config-arpg/
├─ arpg-common/
├─ arpg-world/
├─ arpg-ui/
└─ arpg-stage-01/
```

### 8.3 config-common

```text
config-common/
├─ manifest.json
└─ tables/
   └─ shared/
      ├─ config/
      │  ├─ System.json
      │  └─ AssetRegistry.json
      ├─ localization/
      │  ├─ Locale.json
      │  ├─ LocalizationEntry.json
      │  └─ LocalizationAsset.json
      ├─ settings/
      │  └─ SettingDefinition.json
      ├─ asset/
      │  ├─ AssetDefinition.json
      │  ├─ AssetContainer.json
      │  └─ AssetPolicy.json
      └─ rules/
         └─ Condition.json
```

### 8.4 config-arpg

```text
config-arpg/
├─ manifest.json
└─ tables/
   └─ arpg/
      ├─ character/
      ├─ combat/
      ├─ dungeon/
      ├─ equipment/
      ├─ loot/
      ├─ guidance/
      ├─ input/
      ├─ audio/
      ├─ reward/
      └─ ui/
```

内部层级与 Excel 文件夹保持对应，不扁平化。

### 8.5 arpg-common

```text
arpg-common/
├─ prefabs/
│  ├─ actors/
│  ├─ combat/
│  │  ├─ projectiles/
│  │  ├─ hit-effects/
│  │  └─ damage-text/
│  └─ pickups/
├─ textures/
│  ├─ atlases/
│  │  ├─ actors/
│  │  ├─ combat/
│  │  └─ ui-icons/
│  └─ effects/
├─ animations/
│  ├─ actors/
│  └─ combat/
├─ audio/sfx/combat/
├─ effects/
├─ materials/
└─ shaders/
```

### 8.5.1 当前阶段目录占位规范

`arpg-common` 当前阶段只建立 `prefabs/`、`textures/`、`animations/`、`audios/`、
`effects/`、`materials/` 一级目录，不预建未经资源需求验证的二级分类。每个一级目录
必须提交 `.gitkeep` 和对应的 Creator `.meta` 文件，保证空目录可在 Git 中稳定恢复。
正式美术资源接入后，再按实际用途补充二级目录。。

### 8.6 arpg-world

```text
arpg-world/
├─ scenes/battle.prefab
├─ prefabs/
│  ├─ rooms/
│  │  ├─ room-template.prefab
│  │  ├─ doors/
│  │  └─ spawners/
│  ├─ props/
│  ├─ enemies/
│  │  ├─ melee/
│  │  ├─ ranged/
│  │  └─ elite/
│  ├─ bosses/
│  └─ environment/
├─ textures/
│  ├─ environment/
│  │  ├─ floors/
│  │  ├─ walls/
│  │  └─ props/
│  ├─ enemies/
│  └─ bosses/
├─ tilemaps/
├─ animations/
│  ├─ enemies/
│  ├─ bosses/
│  └─ environment/
├─ effects/
└─ audio/
   ├─ world/
   └─ boss/
```

### 8.7 arpg-ui

```text
arpg-ui/
├─ prefabs/
│  ├─ screens/
│  ├─ overlays/
│  └─ components/
├─ textures/
│  ├─ ui/
│  ├─ icons/
│  └─ frames/
├─ fonts/
├─ animations/ui/
└─ audio/ui/
```

### 8.8 arpg-stage-01

```text
arpg-stage-01/
├─ scenes/
├─ prefabs/
├─ textures/
├─ tilemaps/
├─ animations/
├─ effects/
└─ audio/
```

首版资源较少时可以暂不启用独立关卡 Bundle。关卡内容变大后，以同级兄弟 Bundle 拆分，不允许嵌套 Bundle。

### 8.9 Bundle 策略

- Bundle 内不放 `.ts`、测试、Excel、原始设计稿或临时文件。
- Bundle 依赖和加载阶段记录在 `configs/bundles/*.json`，不进入游戏包体。
- 所有资产引用使用配置表或资源清单，不在业务代码中硬编码路径。
- 加载顺序为 `config-common -> arpg-common -> arpg-ui -> arpg-world -> 关卡包`。
- 退出关卡释放关卡 Bundle。
- 返回主菜单释放 `arpg-world`。
- 配置和通用 UI 资源按引用计数保留。
- 构建后检查重复资源、未引用资源和 Bundle 预算。

## 9. 命名与代码风格

### 9.1 命名

| 对象                 | 规范                          | 示例                                            |
| -------------------- | ----------------------------- | ----------------------------------------------- |
| TypeScript 文件      | PascalCase                    | `ObjectPoolManager.ts`                          |
| 类、接口、枚举、类型 | PascalCase，无类型前缀        | `AttributeSystem`、`DamageResult`、`QuestState` |
| 方法、变量、参数     | camelCase                     | `takeDamage`、`skillLevel`                      |
| 真正常量             | UPPER_SNAKE_CASE              | `DEFAULT_MAX_SIZE`                              |
| 常量对象、映射表     | PascalCase                    | `GameEvent`、`PoolKey`                          |
| 私有成员             | camelCase，不用强制下划线前缀 | `private readonly listeners`                    |
| 事件名               | `domain:action`               | `entity:damaged`、`dungeon:room-cleared`        |
| 配置 Sheet           | 大驼峰，与类型一一对应        | `EquipAffix` -> `EquipAffixConfig`              |
| 配置字段             | 小驼峰                        | `damageRatio`、`affixCountMax`                  |
| 预制体、贴图         | kebab-case                    | `enemy-skeleton.prefab`                         |
| 存档键               | `arpg:` 前缀                  | `arpg:player-save`                              |

接口不添加 `I`，枚举不添加 `E`，类型别名不添加 `T`，也不使用 `Interface`、`Enum` 或 `Type` 作为类型名称后缀。变量不编码类型，禁止 `strName`、`arrItems` 一类匈牙利命名。类型由 TypeScript、IDE 和变量语义表达。TypeScript 文件主名必须与主要导出类型一致，生成文件同样遵守命名规则。

### 9.2 Prettier

统一规则：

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

禁止 Tab，任何一级缩进等于 4 个空格。

`.editorconfig`：

```text
indent_style = space
indent_size = 4
tab_width = 4
end_of_line = lf
charset = utf-8
insert_final_newline = true
trim_trailing_whitespace = true
```

Prettier 忽略 Creator 生成目录、`.meta`、场景和预制体序列化文件、导表生成物以及第三方依赖。生成器写文件前调用 Prettier。

### 9.3 严格 TypeScript

必须启用：

- `strict`
- `noImplicitAny`
- `noUncheckedIndexedAccess`
- `exactOptionalPropertyTypes`
- `useUnknownInCatchVariables`
- `noImplicitOverride`
- `forceConsistentCasingInFileNames`

禁止显式 `any`。外部未知数据使用 `unknown` 并进行运行时校验。

## 10. AI 协同工作流

### 10.1 指令入口

```text
game-arpg/
├─ AGENTS.md
├─ CLAUDE.md
├─ .cursor/rules/ProjectRules.mdc
├─ .claude/commands/
│  ├─ task-start.md
│  ├─ feature-dev.md
│  ├─ config-change.md
│  ├─ bug-fix.md
│  ├─ verify.md
│  ├─ bundle-audit.md
│  └─ release-check.md
└─ docs/ai/
   ├─ SourceRules.md
   ├─ Architecture.md
   ├─ Workflow.md
   └─ ChangeTemplate.md
```

`SourceRules.md` 是唯一规则源。工具链生成 `AGENTS.md`、`CLAUDE.md` 和 Cursor 规则，确保不同 AI 工具读取一致要求。

### 10.2 开发流程

1. 读取任务、模块清单、依赖边界和相关配置。
2. 编写最小业务行为的失败测试。
3. 运行测试并确认失败原因来自缺失功能。
4. 实现最小改动。
5. 内容变更修改 Excel 和 Schema 后导表。
6. 执行 Prettier、类型检查、命名检查、架构检查和单元测试。
7. 执行配置一致性检查和 Bundle 预算检查。
8. 修复全部失败项。
9. 生成变更摘要和验证记录。
10. 等待人工确认后提交。

### 10.3 禁止事项

- 禁止未经测试直接添加生产行为。
- 禁止用 `any` 绕过类型问题。
- 禁止在业务代码中硬编码玩法数值、资源路径或表名。
- 禁止直接修改生成 JSON、生成类型或生成清单。
- 禁止功能模块互相导入内部实现。
- 禁止在 Bundle 中添加业务脚本。
- 禁止在战斗帧内直接实例化高频对象。
- 禁止通过无记录的多次试玩代替可复现测试。
- 禁止使用无信息的 Git 提交摘要或一次提交混合多个无关任务。

### 10.4 统一命令

```text
npm run format
npm run format:check
npm run verify:types
npm run verify:naming
npm run verify:architecture
npm run verify:asset-codes
npm run verify:commit-message
npm run verify:bundles
npm run verify
npm run verify:all
```

`verify` 用于快速迭代，`verify:all` 额外执行导表一致性、Creator 构建、主包和分包预算检查。Cocos CLI 路径从本机私有配置读取，不提交机器绝对路径。

## 11. 微信小游戏兼容与性能

### 11.1 包体

- 微信主包预算默认上限 3.6 MB，为 4 MB 平台限制保留安全余量。
- 实际平台限额和项目预算通过构建配置维护。
- 业务资源全部进入本地分包。
- `resources` 目录只允许极少量启动资源。
- 分包不得配置为远程 Bundle。
- 远程资源如未来启用，必须使用微信允许的下载域名和平台缓存接口。

### 11.2 纹理

- 使用 Creator 的纹理压缩预设。
- 优先采用目标微信设备和基础库验证通过的压缩格式。
- 同类 Sprite 合图。
- 限制超大图尺寸。
- 不使用仅浏览器或原生平台支持而微信不支持的 API 和纹理能力。
- 压缩和回退规则由构建配置统一维护。

### 11.3 运行时

- 业务代码禁止访问 DOM、`window`、`document` 和 Node.js API。
- 微信 API 只能出现在 `framework/adapters/wechat` 或项目平台适配层。
- 逻辑与渲染解耦。
- 固定逻辑帧内避免临时数组、闭包和大量分配。
- 事件队列和碰撞缓冲预分配并复用。
- 音频实例受池和并发上限控制。
- 监听 `wx` 内存告警并在平台适配层触发降级和资源释放策略。

### 11.4 内存

- 配置只加载当前需要的命名空间。
- 退出战斗后释放 `arpg-world`。
- 对象池有最大容量，不使用无限增长池。
- 资源释放使用引用计数。
- 连续多局后检查资源、节点和事件监听泄漏。
- 存档只保存小型结构化数据，不保存战斗瞬时对象。

## 12. 测试与验收

### 12.1 单元测试

- 事件注册、派发、顺序和移除。
- 模块生命周期幂等、重复停止和重复释放。
- `OperationResult` 成功、失败和取消分支。
- `CancelToken` 取消后不再提交副作用。
- 对象池复用、上限、释放和泄漏。
- PRNG 可复现性。
- 固定步长追赶上限。
- 条件组合和条件提供者注册。
- 任务依赖、目标进度、完成和领奖状态。
- 引导步骤、输入限制、跳过和持久化。
- 应用暂停栈、前后台切换和场景切换失败回滚。
- 页面栈、弹窗栈、返回顺序和资源释放。
- 设置默认值、校验、迁移和写入失败回滚。
- 输入上下文优先级、阻塞令牌和快照稳定性。
- 音频并发上限、暂停恢复和对象池复用。
- 奖励事务提交、失败回滚和幂等发放。
- 本地化回退、参数一致性和缺失键处理。
- 红点树聚合、循环检测、已读状态和批量刷新。
- `AssetCode` 位域打包、解包、无符号边界和非法布局。
- 资产定义注册表、实例查询和容器策略。
- 资产事务回滚、幂等和审计记录。
- 紧凑资产存档编解码和迁移。
- 伤害和属性修正。
- 房间生成和奖励池可复现性。
- 存档版本迁移和损坏恢复。

### 12.2 配置测试

- 文件夹命名空间。
- Sheet 与类型对应。
- 主键、外键和值域。
- 跨文件夹依赖。
- 资源路径。
- 生成物确定性。
- 本地化重复键、缺失键和参数差异。
- 红点父节点循环和无效条件引用。
- UI 路由、输入动作、音频和奖励引用。
- `AssetCode` 唯一性、布局版本、分类一致性和退役编号。
- 资产重命名别名和分类变更迁移。

### 12.3 架构测试

- 依赖方向。
- 循环依赖。
- `kernel` 无 `cc` 和平台全局。
- 公共入口导入。
- TypeScript 文件、类型、事件和资源命名。
- 禁止 `I`、`E`、`T` 等类型前缀和匈牙利变量命名。
- 公共 API 最小化、禁止暴露内部可变集合和资源释放契约。
- 位域位移和掩码只能出现在 `AssetCodeCodec` 中。
- `AppContext` 只能出现在 `bootstrap`，业务代码禁止字符串键服务查找。
- 业务代码只能导入模块公共端口，不能导入内部实现。
- 只有实现 `Tickable` 的模块可以进入逻辑帧调度。
- 事件不得替代事务型命令接口。
- Conventional Commits 类型、scope 和摘要符合提交规范。
- 禁止 `any`。
- 高频实例化扫描。

### 12.4 构建测试

- Cocos Creator 3.8.8 构建成功。
- 微信主包和分包体积。
- Bundle 依赖。
- 重复资源。
- 未引用资源。
- 生成目录清洁度。

### 12.5 真机验收

至少覆盖：

- 微信开发者工具。
- 一台低端 Android 真机。
- 一台主流 Android 真机。
- 一台 iPhone 真机。

真机检查：

- 冷启动进入主菜单。
- 完成一整局三层地牢。
- 连续三局后内存不持续增长。
- 摇杆、攻击、技能和闪避触控正常。
- 切后台再返回不丢存档。
- 内存告警后能够释放非必要资源。

### 12.6 首版验收标准

1. 使用 Cocos Creator 3.8.8 打开无脚本错误。
2. TypeScript 严格模式通过，业务代码无 `any`。
3. 所有玩法数值和内容来自 Excel。
4. 新增敌人、装备和遗物只需扩表及资源，不改核心战斗逻辑。
5. 完整跑通一局三层地牢。
6. 战斗高频对象池命中，战斗内无直接实例化泄漏。
7. 相同种子产生相同房间图、敌人组和奖励候选。
8. 退出关卡后对应 Bundle 可释放。
9. 主包和分包满足预算。
10. 主线任务链和五步新手引导可完整运行。
11. 中英文切换、回退和参数插值正确。
12. 红点树可随任务、奖励和已读状态正确刷新。
13. 前后台切换、暂停栈和场景切换行为完整。
14. 设置、输入、音频、页面流和奖励事务的失败路径已测试。
15. 可通过 `AssetCode` 常数时间查询资产定义，通过 `InstanceId` 查询唯一实例。
16. 资产事务失败可完整回滚，重复幂等请求不会重复发放。
17. 资产存档采用紧凑编码，编号和布局版本迁移正确。
18. 公共端口、SPI 和内部实现边界通过架构检查。
19. 异步页面、场景和资源操作支持明确完成、失败和取消结果。
20. Prettier、命名、架构和全部测试通过。

## 13. 错误处理与可调试性

- 配置加载失败时显示明确错误并阻止进入游戏，不静默使用错误默认值。
- 资源加载失败包含 Bundle、路径和错误码。
- 事件处理异常被日志记录并隔离，但开发环境直接暴露调用栈。
- 每个逻辑系统提供统计信息。
- 调试面板显示 FPS、逻辑步数、对象池、实体数、事件数和 Bundle 状态。
- 调试构建支持固定种子、无敌、秒杀和资源热重载。
- 生产构建移除调试作弊入口。

## 14. 风险与应对

| 风险                                       | 应对                                                            |
| ------------------------------------------ | --------------------------------------------------------------- |
| Creator `.meta` 在子模块中产生未跟踪文件   | 首次导入后提交完整 `.meta`，CI 检查缺失和变更                   |
| Bundle 间资源依赖造成重复打包              | 构建后重复资源检查，调整共享资产归属                            |
| 脚本跨 Bundle 引用失败                     | 首版脚本全部保留主包                                            |
| AI 修改生成文件                            | 生成目录只读标记和 CI 清洁度检查                                |
| Excel 字段漂移导致类型不匹配               | Schema 校验和导表失败门禁                                       |
| 反射式配置系统削弱类型                     | 生成字符串 ID 联合类型和表键注册表                              |
| 固定逻辑帧追赶造成卡顿                     | 最大追赶步限制和渲染插值                                        |
| 微信纹理格式差异                           | 平台构建预设、回退和设备验证                                    |
| 对象池造成状态残留                         | 统一 `onSpawn/onDespawn` 重置协议和测试                         |
| 通用模块演变为全能 Manager                 | 内部按路由、仓库、解析器和事务拆分，公共入口保持最小            |
| 多类奖励部分发放后失败                     | 使用准备、提交、回滚事务和幂等键                                |
| 多语言键或参数漂移                         | 构建阶段执行重复键、缺失键和参数集合校验                        |
| 红点逐帧扫描造成 CPU 浪费                  | 事件驱动、逻辑帧末批量刷新和循环检测                            |
| 十六进制位域受 JavaScript 有符号位运算影响 | 所有编解码集中在 `AssetCodeCodec`，统一无符号转换并覆盖边界测试 |
| 资产编号复用或分类变更破坏旧存档           | 永久身份映射、退役编号、别名和显式迁移                          |
| 将 `"0x..."` 字符串写入存档造成膨胀        | 运行时和存档使用 32 位数字，十六进制仅用于展示                  |
| `AppContext` 演变为 Service Locator        | 只在 bootstrap 使用，业务依赖构造函数显式注入                   |
| 事件链替代关键业务事务                     | 查询和命令通过公共端口执行，事件只广播已发生事实                |
| 异步操作完成后上下文已释放                 | 长生命周期任务使用 `CancelToken`，提交副作用前检查生命周期      |

## 15. 交付阶段

阶段 1：创建三个本地 Git 仓库、Cocos 3.8.8 工程、子模块和工程规范。

阶段 2：实现运行时 Kernel、Cocos 适配器、事件、对象池、固定时钟、PRNG、存档和 Bundle 加载。

阶段 3：实现工具链、Excel 示例、Schema、导表、命名和架构校验。

阶段 4：实现用户资产、通用规则、任务、引导、本地化、红点、应用生命周期、页面流、设置、输入、音频和奖励模块。

阶段 5：完成 ARPG Roguelike 垂直切片、三类武器、敌人、装备、遗物、房间和 Boss。

阶段 6：实现 AI 指令、Prettier、构建预算、微信适配、测试和占位资产。

阶段 7：完成编辑器构建、微信开发者工具验证、真机性能和内存检查，并修复全部验收问题。
