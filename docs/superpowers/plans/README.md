# 实施计划

本目录保留首版交付时的详细实施计划，用于追溯设计决策、任务拆分、测试步骤和提交顺序。

实施计划是历史交付记录，不是当前设计或验收状态的唯一来源。计划中的路径、命令、接口和完成标记可能与后续重构不同；发生冲突时，以现行设计和工程规则为准。

## 计划列表

| 计划                                   | 内容                                        |
| -------------------------------------- | ------------------------------------------- |
| `2026-11-20-runtime-core.md`           | Kernel、事件、调度、存档、对象池和模块注册  |
| `2026-11-20-generic-modules.md`        | 通用应用服务和玩法能力模块                  |
| `2026-11-20-toolchain.md`              | Excel、Schema、生成物、AssetCode 和质量工具 |
| `2026-11-20-arpg-vertical-slice.md`    | ARPG Roguelike 垂直切片和微信交付           |
| `2026-11-20-implementation-roadmap.md` | 实施阶段、依赖顺序和完成定义                |

## 权威文档

- 当前设计：[../../design/ArpgFramework.md](../../design/ArpgFramework.md)
- 工程规则：[../../ai/SourceRules.md](../../ai/SourceRules.md)
- 架构说明：[../../ai/Architecture.md](../../ai/Architecture.md)
- 开发流程：[../../ai/Workflow.md](../../ai/Workflow.md)
- 设计符合性：[../../qa/DesignConformanceIssues.md](../../qa/DesignConformanceIssues.md)
- 微信验收：[../../qa/WechatAcceptance.md](../../qa/WechatAcceptance.md)

## 维护规则

- 新功能优先维护现行设计、模块 README 和测试，不为已交付功能补写新的历史计划。
- 需要跨多个提交实施的新项目或大版本可以新增计划，但必须链接对应规格。
- 计划勾选只表示当时的任务产物，不自动代表当前设计符合性或发布验收完成。
