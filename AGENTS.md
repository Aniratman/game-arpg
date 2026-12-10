# Codex 项目指令

## 共用规则

- 遵守[工程规则](docs/contributing/engineering-rules.md)，按[开发流程](docs/contributing/workflow.md)完成验证。
- 修改前阅读[集成架构](docs/guides/project-integration.md)和[变更说明模板](docs/contributing/change-template.md)。涉及公共能力时查阅[框架设计](docs/concepts/architecture.md)。

## 工作方式

- 先检查工作区差异、相关源码和公开入口，保留进行中的改动。
- 行为变更先运行相关失败测试。优先复用现有模块和公开端口，新增抽象需要消除实际重复。
- 按任务范围实施最小修改，并检查正常调用路径。

## 交付检查

报告变更、已执行的验证及其结果，并说明仍待确认的风险。
