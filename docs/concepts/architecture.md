# Cocos 通用游戏框架设计

本页定义框架公开能力及集成约定。当前工程的装配方式和验证玩法见[项目接入指南](../guides/project-integration.md)。

## 运行时与工具链

| 层       | 职责                                                                                           |
| -------- | ---------------------------------------------------------------------------------------------- |
| Kernel   | 通用契约、模块生命周期、事件、固定步长、随机流、对象池和存档。保持纯 TypeScript。              |
| 通用模块 | 通过公开端口提供 UI 导航、音频、输入、设置、本地化、任务、奖励、引导、红点、规则和用户资产。   |
| 适配层   | 封装 Cocos 节点、资源、音频、存储和输入。根据 Cocos 运行时平台选择 Web、微信或抖音的基础适配。 |
| 工具链   | 读取 Excel 与 Schema，生成运行时配置、类型和项目清单，检查资源引用、资产编码和工程质量。       |
| 集成工程 | 按项目选择模块、定义 Bundle 和配置来源，装配适配器并提供构建、测试和验证场景。                 |

运行时和工具链通过配置格式、清单和项目约定衔接。运行时可独立接入 Creator 项目，工具链在 Node.js 侧执行。ARPG 和三消的代码位于各自的玩法目录。

## 模块装配

模块通过 `GameModule` 暴露 `install`、`start`、`stop` 和 `dispose`。
组合根创建服务和适配器、注册模块，并通过 `ModuleRegistry` 按依赖顺序启动。启动中途失败时，注册器回滚已装配的部分。

- 通过构造函数声明依赖，使用 `OperationResult<T>` 传递可预期的失败。
- 通过类型化事件传递已经发生的事实，避免业务模块相互深导入。
- Creator 侧通过 `@framework/kernel`、`@framework/cocos` 和 `@framework/quest` 等显式别名引用公开入口。
- 退出时先阻断新的外部输入并取消任务，再停止模块，最后关闭它们依赖的适配器、对象池和资源。

公开 API 和使用示例见[运行时子包](../../assets/scripts/framework)。

## 资源、UI 与音频

| 操作                                          | 所有权与释放                                                                     |
| --------------------------------------------- | -------------------------------------------------------------------------------- |
| `CocosBundleLoader.acquire(name, version?)`   | 获取 Bundle 租约。用完调用 `dispose()`。同名 Bundle 的来源或版本冲突会明确失败。 |
| `CocosAssetScope.acquire(bundle, path, Type)` | 获取资产句柄。同一作用域内同键请求共享加载，各调用方释放自己的句柄。             |
| `CocosBundleLoader.loadAsset()`               | 直接读取 Asset。调用方持有 Bundle 租约，直到结束使用。                           |
| `CocosAssetScope.dispose()`                   | 回收作用域持有的资源。在关闭作用域之前结束页面、播放器等资源消费者的使用。       |

最后一个资产句柄释放时，作用域归还资产引用与 Bundle 租约。框架加载并管理的 Bundle 可在最后一份租约归还后卸载。

UI 路由通过 `key` 定位 Prefab。`showScreen()` 按路由复用页面，`openScreen()` 支持独立实例与独立关闭。开启 `allowDuplicate` 的路由应使用实例级入口。
音频通过 `cueId` 定位 Bundle 内路径，由 `AudioService` 管理并发和全局音量。

异步操作使用 `CancelToken` 响应取消。若操作取消后仍可能返回资源句柄，注册 `onLateResult` 回收迟到结果。

## 事件、时间与持久化

- `EventBus` 用于类型化事件分发。需要帧末处理的事件在逻辑帧结束时统一刷新。
- `FixedStepScheduler` 提供固定逻辑步长。高频 Cocos 节点从对象池获取，使用完毕后及时归还。
- `RandomStreams` 为不同业务域提供可复用的随机流。固定种子可用于重复验证玩法。
- `SaveService` 以存档信封记录格式版本、内容版本和校验和，并支持分步迁移。同一个存储实例的同一个键按调用顺序执行读、写和删除。
- 用户资产使用 `AssetKey` 表示业务身份，`AssetCode` 表示 32 位编码，`InstanceId` 标识唯一实例。位布局由 `AssetCodeCodec` 维护。
- 需要跨会话奖励幂等时，由持久化存储承担去重和请求指纹校验。旧记录的处理方式以存储契约为准。

## 配置与生成物

```text
Excel 与 Schema
  → 结构、引用和资源路径校验
  → 配置 Bundle 中的 JSON 与 manifest
  → TypeScript 字段类型、枚举、表键及路由键类型
```

Excel 负责玩法数据，`bundle-map.json` 决定表的输出 Bundle，`project-manifest.json` 描述项目的模块与 Bundle 装配。修改输入后通过工具重新生成产物。UI 和音频路由在运行时读取导出的 JSON。

工作簿结构、主键和 Schema 规则见[配表指南](../guides/configuration.md)。CLI 命令及独立接入方式见[工具链子包](../../tools/framework)。

## 验证要求

- 公共接口改动覆盖受影响的公开入口。配置或资源变更需检查生成物与源文件一致，并完成 Creator 构建和场景运行检查。
- 平台适配通过目标平台单独验收。包体预算、开发者工具和真机验证都以对应构建的证据为准。
- 新玩法通过自己的组合根、配置命名空间和 Bundle 接入。框架能力的复用范围通过独立玩法验证。

命令和提交要求见[开发流程](../contributing/workflow.md)。
