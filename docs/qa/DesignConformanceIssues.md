# 设计符合性问题清单

审计日期：2026-11-30

审计范围：Cocos Creator 3.8.8、微信小游戏、ARPG Roguelike 垂直切片、运行时框架、Excel 工具链和 AI 工作流。

当前结论：本轮设计符合性问题已全部关闭，工程可以构建并运行垂直切片；外围玩法、商业内容和联网能力仍按“暂不纳入首版”范围保留，不代表通用框架终版已经完成。

## P0：阻断配置驱动或框架复用

### P0-01 配置 Bundle 映射仍是硬编码

状态：已修复（2026-12-01）。配置发现与导出统一读取 `configs/bundle-map.json`，导出目录使用发现阶段解析出的 Bundle。

证据：`configs/bundle-map.json` 不存在；`tools/framework/src/config/discover/ConfigDiscovery.ts` 内置 `DEFAULT_BUNDLE_MAP`；`tools/framework/src/config/ConfigPipeline.ts` 仍按 `shared.` 前缀决定 `config-common`，其余全部进入 `config-arpg`。

影响：新增 Match3、DIY、Place 或独立关卡配置时，必须修改工具链核心代码，不能只增加配置目录。

处理：增加项目级 `configs/bundle-map.json`，启动时读取并校验规则；发现、输出路径和 manifest 都必须使用解析后的 Bundle，不允许在导出阶段重新按表名推断。

### P0-02 Bundle 加载计划和模块清单仍是代码常量

状态：已修复（2026-12-01）。`configs/project-manifest.json` 作为唯一数据源，通过 `npm run project:generate` 生成 Bundle 计划与模块清单；启动层加载 Boot Bundle 并消费生成模块定义。

证据：`assets/scripts/project/BundleLoadPlan.ts` 写死加载顺序，且启动流程没有消费该计划；`assets/scripts/project/ProjectComposition.ts` 直接注册模块和依赖；`project/manifest.ts`、`generated/modules/ModuleRegistry.ts` 尚未落地。

影响：新项目接入时需要修改组合根和加载代码，模块无法通过配置清单启用、停用或重排。

处理：建立项目模块清单和 Bundle 策略的唯一数据源，生成运行时注册表；启动层只消费生成结果。

### P0-03 Cocos 与微信适配器没有进入可复用边界

状态：已修复（2026-12-01）。Creator 和微信适配器已迁入框架子模块的 `adapters` 目录，项目通过 `@framework/cocos`、`@framework/wechat` 公共入口访问。

证据：设计约定 `framework/adapters/cocos` 和 `framework/adapters/wechat`，实际实现位于 `assets/scripts/cocos` 和 `assets/scripts/platform`；`import-map.json` 也没有 `@framework/cocos`、`@framework/wechat` 入口。

影响：运行时子模块本身无法携带 Creator 和微信适配能力，新项目复用框架时需要再次复制项目级适配器。

处理：明确适配器归属。推荐将通用适配器移入运行时子模块并补充稳定公共入口；项目只保留业务专用平台扩展。

### P0-04 固定步长和统一事件中心没有真正接入

状态：已修复（2026-12-01）。组合根创建固定步长调度器和统一事件总线，通过模块上下文注入；战斗控制器注册为 `Tickable`，ARPG 系统共享同一事件总线。

证据：`BootController` 创建 `FixedStepClock` 后只丢弃 `advance()` 返回值，战斗使用可变 `deltaTime`；`BootController` 创建的 `EventBus` 没有传给组合根，业务系统分别创建私有事件总线。

影响：战斗帧率、技能冷却和敌人行为受渲染帧影响；系统间仍以直接调用为主，事件通信设计没有形成运行时约束。

处理：把固定步长时钟注册到 `Tickable` 调度链；统一事件总线由组合根注入并通过模块上下文暴露，逐步移除跨系统的直接调用。

### P0-05 全局对象池要求没有落地

状态：已修复（2026-12-01）。节点池增加容量账本、类型分池和统一统计；战斗演员、投射物和伤害数字共享组合根提供的全局节点池。

证据：`ProjectComposition` 创建的 `nodePool` 实际只用于清理；战斗在 `CombatViewCoordinator` 内创建多个局部对象池；`CocosNodePool` 的 `capacity` 没有在获取和归还路径中强制执行。

影响：当前高频视图虽然使用了局部池，但无法形成全局容量、统计和泄漏审计；极端战斗帧仍可能扩容。

处理：引入有键的全局对象池管理器和容量策略；战斗视图通过统一端口获取和归还，并补充容量、统计和清理测试。

### P0-06 业务数值和玩家可见内容仍有硬编码

状态：已修复（2026-12-01）。战斗与地牢参数迁入 `System`，玩家可见文案迁入 `Localization`；运行时统一使用必需配置读取，缺失项直接失败。

证据：`DungeonGenerator` 写死房间类型概率；`BattleSceneController` 写死初始武器、默认技能和多处表现参数；`ArpgGameController` 写死主菜单、背包、奖励和结算文案。

影响：违反“Excel 是唯一玩法数据源”和“玩家可见内容进入本地化配置”的约定，策划无法通过配表独立调整。

处理：将玩法概率、阈值、出生参数、固定 ID 和所有玩家可见文案迁入 Excel；运行时对缺失配置直接报错，不使用业务默认值兜底。

## P1：运行时模块未达到设计完整度

### P1-01 新手引导在真实运行时不会阻塞玩法

状态：已修复（2026-12-01）。运行时按 Excel 中的 `blockGameplay` 控制输入阻断，并有针对性回归测试。

证据：`ArpgGameRuntime` 将 `shouldBlockGameplay` 固定为 `() => false`；Excel 中的 `blockGameplay` 字段没有参与实际运行时决策。

影响：通用 `GuideService` 的测试行为与真实游戏行为不一致，新手引导可能被玩家绕过。

处理：由 Excel 读取每一步的阻塞策略并传给 `GuideService`，同时增加运行时集成测试。

### P1-02 通用本地化模块没有接入 Excel 内容

状态：已修复（2026-12-01）。Locale、LocalizationEntry 和回退链由 Excel 加载到通用 LocalizationService，UI 统一通过必需翻译端口取文本。

证据：`ProjectComposition` 初始化空 `zh-CN` 字典；`ArpgGameController` 直接读取 `ArpgContent.localization`；大量界面文案写在代码里。

影响：通用本地化服务无法成为唯一入口，语言切换、缺失键校验和 UI Provider 都没有形成闭环。

处理：由内容加载器构建 `LocaleRegistry`，项目 UI 统一通过 `LocalizationService` 取文本；缺失键在生产构建前失败。

### P1-03 用户资产实例没有持久化闭环

状态：已修复（2026-12-01）。资产快照包含容器、堆叠余额和唯一实例，UserAssetModule 在启动时恢复、停止时保存，并通过 SaveService 校验和版本信封持久化。

证据：`AssetContainerService.exportSnapshot()` 将 `instances` 固定为 `[]`，`UserAssetModule` 没有保存、加载和恢复流程。

影响：唯一装备实例和动态状态无法写入本地存档，资产容器快照只能保存堆叠数量。

处理：把 `AssetInstanceRepository.entries()` 纳入快照；增加恢复接口、版本迁移、校验和异常回滚，并接入关键节点存档。

### P1-04 UI Flow 缺少 LoadingService

状态：已修复（2026-12-01）。UIFlowModule 新增 LoadingService，覆盖路由绑定的开始、进度、完成、失败和取消状态。

证据：设计明确要求 `LoadingService`，实际 `UIFlowModule` 只有 `NavigationService` 和 `NotificationService`。

影响：加载页、异步页面切换、资源释放和重复打开保护没有统一闭环。

处理：增加 LoadingService，支持开始、进度、完成、失败和取消，并由页面路由消费。

### P1-05 任务、红点、规则和设置仍是部分实现

状态：已修复（2026-12-01）。任务支持事件目标、依赖解锁、奖励状态和存档恢复；红点支持规则条件批量刷新、优先级与已读持久化；规则支持事件次数、集合数量和变更通知；设置改为 Excel 定义并支持版本迁移、校验、回滚和变更事件。

证据：任务主要依赖业务手动推进；红点没有完整规则订阅、优先级和持久化；设置注册表中没有实际 Excel 定义；规则条件只覆盖当前红点所需的最小路径。

影响：可以支撑本垂直切片，但还不能作为新项目的完整通用模块直接复用。

处理：按设计补充事件订阅、持久化、规则 Provider、设置定义和迁移测试。

## P1：工具链交付不完整

### P1-06 生成文件种类不完整

状态：已修复（2026-12-01）。配置导出新增 `TableKeys.ts`、`IdTypes.ts`、`TableRegistry.ts`，覆盖表键、强类型 ID 与表行类型注册。

证据：设计要求 `ConfigTypes.ts`、`TableKeys.ts`、`IdTypes.ts`、`TableRegistry.ts`，实际只有 `ConfigTypes.ts`；枚举和引用字段仍大量生成成 `string`。

影响：表键、外键和资产键缺少强类型约束，运行时和生成类型容易漂移。

处理：扩展生成器，输出表键、ID 类型和注册表；枚举使用联合类型，引用字段使用对应 ID 类型。

### P1-07 运行时手写配置类型覆盖了生成类型

状态：已修复（2026-12-01）。ARPG 内容加载统一复用生成的配置接口，技能形状等业务联合类型在表现边界显式校验。

证据：`ArpgContent.ts` 重新定义 `WeaponConfig`、`SkillConfig`、`EnemyConfig`、`RoomConfig` 等接口。

影响：Excel 字段变化后，运行时类型不会自动同步，生成物和业务代码可能各自编译通过但数据不兼容。

处理：运行时只消费生成类型，业务需要窄化时使用类型守卫或派生类型，不复制完整配置接口。

### P1-08 工具链命令与设计命令表不一致

状态：已修复（2026-12-01）。补齐 `config:watch`、`verify:naming`、`verify:architecture`、`verify:asset-codes`，并将命名、架构和资产编码校验纳入 `verify:all`。

证据：设计列出 `config:watch`、`verify:naming`、`verify:architecture`、`verify:asset-codes`；当前 `package.json` 没有对应脚本，`verify:all` 也没有自动执行 Bundle 审计。

影响：AI 工作流无法通过统一命令完成命名、架构和资源编号验收。

处理：补齐 CLI、npm scripts 和失败退出码，并把相关校验纳入 `verify:all`。

### P1-09 Excel 源目录和 Schema 结构尚未完全落地

状态：已修复（2026-12-01）。正式采用多 Sheet 工作簿规范并在 `configs/tables/*/schema` 落地 Schema；补齐 Condition、SettingDefinition、Reward 和 QuestObjective 源表，配置检查与导出都会校验枚举、外键、复合唯一键和数值范围。

证据：当前只有 9 个分组工作簿，未建立设计中的 `schema/` 目录和更细粒度的 Skill、Weapon、Buff、Quest、Guide 等源文件。

影响：表数量扩大后，单个工作簿会持续膨胀，AI 和策划的增量修改边界会变差。

处理：明确是否采用“分组工作簿”为正式规范；若保留当前方案，就同步修订设计和导表工具，不再保留两套口径。

## P2：资源结构和文档口径

### P2-01 `arpg-stage-01` 只有策略没有资源目录

状态：已修复（2026-12-01）。删除未落地的 `arpg-stage-01` Bundle 策略，Bundle 清单只保留真实存在的目录。

证据：存在 `configs/bundles/arpg-stage-01.json`，但不存在 `assets/bundles/arpg-stage-01`。

影响：策略、预算和构建测试把预留 Bundle 当作已存在交付物，部署时容易产生误判。

处理：二选一。要么创建一级资源目录并标记预留，要么移除策略文件并明确后续再启用。

### P2-02 场景和占位资源命名不一致

状态：已修复（2026-12-01）。设计与计划文档统一使用实际入口 `Boot.scene`、`battle.prefab` 和 `prefabs/screens/` 结构。

证据：设计写 `boot.scene`、`battle.scene`、`prefabs/loading/`、`art/boot/`；实际为 `Boot.scene`、`battle.prefab`，加载页和启动美术目录未落地。

影响：当前垂直切片可以运行，但目录说明与实际工程不一致。

处理：资源占位阶段可以暂用 Prefab，但必须在设计文档中明确当前实现，避免把占位方案当作正式结构。

### P2-03 设计文档仍保留旧目录结构

状态：已修复（2026-12-01）。设计规格已标注当前一级目录规范优先，并以仓库现有资源结构为准。

证据：设计中的 `arpg-common` 旧树仍包含二级目录和 `shaders/`，而 8.5.1 已规定只建立一级目录；`audio` 和 `audios` 命名也并存。

影响：AI 和开发者可能按旧树创建错误目录，破坏已确定的统一规范。

处理：删除旧树或明确标注为历史参考，统一使用当前一级目录和 `audios` 复数形式。

### P2-04 AI 规则源和生成入口不一致

状态：已修复（2026-12-01）。`SourceRules.md` 已改为显式模块别名表述，并重新同步生成入口。

证据：`docs/ai/SourceRules.md` 使用 `@framework/*` 通配别名，生成的 `AGENTS.md` 和 `CLAUDE.md` 使用显式别名并要求禁止通配。

影响：以 SourceRules 为唯一规则源的目标失效，三名 AI 工具可能生成不同的导入策略。

处理：修正 SourceRules，重新执行 `npm run ai:sync`，并增加通配别名反向断言。

### P2-05 计划勾选状态高于实际完成度

状态：已修复（2026-12-01）。新增计划目录说明，明确勾选仅表示历史实现产物，不代表当前设计符合性。

证据：部分计划把配表生成、模块接入和框架交付标记为完成，但本清单中的 P0、P1 问题仍未关闭。

影响：后续 AI 会把计划勾选误认为验收证据，导致重复遗漏。

处理：将计划勾选改为可验证的验收项，并在问题关闭后再标记完成。

## 首版合理裁剪

以下内容不作为当前缺陷：

- Match3、DIY、Place 主玩法闭环。
- `config-match3` 和 `peripheral` 正式配置。
- 正式商业美术、音效和特效。
- 联网、账号、支付、排行榜、广告和云存档。
- 完整 ECS、多人同步和帧同步战斗。

这些内容应在后续版本通过已定义的扩展点接入，不应在首版垂直切片中生成空壳模块。

## 验收命令基线

当前基线验证结果：

- 父工程：`npm run verify:all` 通过，63 个测试文件、120 个测试。
- 工具链：`npm --prefix tools/framework run verify` 通过，18 个测试文件、28 个测试。
- 配表：`npm run config:check` 通过，23 张表、232 行。
- AssetCode：`npm run asset:allocate` 通过，29 个有效资产。
- 微信 Bundle：Creator 构建通过，`npm run verify:bundles` 主包 3.06 MB / 3.60 MB，5 个子包。

问题关闭时必须重新执行对应验证命令，并在提交正文中记录结果。
