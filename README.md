# Cocos 通用游戏框架与工具链

面向 Cocos Creator 3.8.8 的集成仓库。提供可复用的游戏运行时和 Excel 配表工具链，用 ARPG、三消和放置工坊验证框架能力的接入。

| 组成                                   | 职责                                                            |
| -------------------------------------- | --------------------------------------------------------------- |
| [运行时子包](assets/scripts/framework) | 模块生命周期、事件、异步任务、存档、资源管理及 Cocos / 平台适配 |
| [工具链子包](tools/framework)          | 导表、类型和清单生成、资源路径校验、资产编码与包体检查          |
| 集成工程                               | 固定子包版本，提供 Creator 工程、项目装配、构建脚本和验证场景   |

## 快速开始

在仓库根目录执行以下命令。随后用 Creator 3.8.8 打开仓库目录，等待资产导入完成。

```powershell
git submodule update --init --recursive
npm ci
npm run verify:all
```

预览 [Boot.scene](assets/scenes/Boot.scene) 可进入玩法选择页。

[完整上手步骤](docs/getting-started.md) · [文档索引](docs/README.md) · [可运行示例](docs/examples/README.md)

## 按任务阅读

| 我想做什么                           | 阅读入口                                           |
| ------------------------------------ | -------------------------------------------------- |
| 把框架接到 Creator 工程              | [项目接入指南](docs/guides/project-integration.md) |
| 调整 Excel、UI 路由或音频路由        | [配表指南](docs/guides/configuration.md)           |
| 查模块生命周期、资源所有权和公共能力 | [框架架构](docs/concepts/architecture.md)          |
| 查导表、验证或构建命令               | [命令参考](docs/reference/commands.md)             |
| 改代码并提交                         | [开发流程](docs/contributing/workflow.md)          |
| 查看微信小游戏复验要求               | [微信验收](docs/release/wechat.md)                 |

Codex 和 Claude Code 的项目入口分别是 [AGENTS.md](AGENTS.md) 和 [CLAUDE.md](CLAUDE.md)。两边共用[工程规则](docs/contributing/engineering-rules.md)。
