# Creator 项目接入

本页说明从现有集成工程复制哪些接入约定。框架内部职责见[框架架构](../concepts/architecture.md)。

## 接入运行时和工具链

1. 固定[运行时子包](../../assets/scripts/framework)与[工具链子包](../../tools/framework)的版本。当前工程通过 Git 子模块固定提交，并在[根工作区](../../package.json)统一安装开发依赖。
2. 在 Creator 的 [import map](../../import-map.json) 和 TypeScript 路径配置中声明用到的公开入口，例如 `@framework/kernel` 与 `@framework/cocos`。
3. 使用 [Bundle 映射](../../configs/bundle-map.json) 指定配置表的输出 Bundle。按[配表指南](configuration.md)导出 JSON 和类型，检查 Creator 识别的 Bundle 名与装配配置一致。
4. 使用 [项目清单](../../configs/project-manifest.json) 声明模块依赖与 Bundle 加载阶段。项目组合根负责创建适配器、装配模块及释放资源。

## 接入一个玩法

为玩法建立自己的配置命名空间和场景入口。将资源、存档和模块的装配放在玩法的 `composition` 目录，由 `runtime` 中的场景组件调用。领域规则使用纯 TypeScript，Creator 节点与输入由玩法运行时或框架适配器处理。模块间通过公开端口和类型化事件通信。

| 接入点                     | 当前工程的参考实现                                                                                      |
| -------------------------- | ------------------------------------------------------------------------------------------------------- |
| 组合根与模块注册           | [ArpgComposition.ts](../../assets/scripts/features/arpg/composition/ArpgComposition.ts)                 |
| 从配置 Bundle 读取导表数据 | [ArpgContent.ts](../../assets/scripts/features/arpg/content/ArpgContent.ts)                             |
| 配置加载、随机流和存档装配 | [Match3Composition.ts](../../assets/scripts/features/match3/composition/Match3Composition.ts)           |
| 应用生命周期与离线进度     | [IdleWorkshopComposition.ts](../../assets/scripts/features/idle/composition/IdleWorkshopComposition.ts) |
| Web 与小游戏构建           | [项目构建脚本](../../tools/project) · [命令参考](../reference/commands.md#构建)                         |

这些参考实现在同一个 Creator 工程中验证。接入其他工程后，需独立验证子包版本、别名、Bundle 加载、目标平台构建与运行。两个玩法使用同名 Sheet 时，检查生成类型是否按命名空间区分。项目若有自定义资产定义表，可在分配和校验资产编码时使用[工作簿路径选项](../reference/commands.md#生成)。场景级覆盖见[验证示例](../examples/README.md)。
