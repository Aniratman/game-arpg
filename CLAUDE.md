# Claude Code 项目指令

## 共用规则

- 遵守[工程规则](docs/contributing/engineering-rules.md)，按[开发流程](docs/contributing/workflow.md)完成验证。
- 修改前阅读[集成架构](docs/guides/project-integration.md)和[变更说明模板](docs/contributing/change-template.md)。涉及公共能力时查阅[框架设计](docs/concepts/architecture.md)。

## 工作方式

- 先检查工作区差异、相关源码和公开入口，保留进行中的改动。
- 按任务使用 [.claude/commands](.claude/commands) 中的快捷命令。功能开发用 `feature-dev`，缺陷修复用 `bug-fix`，配表改动用 `config-change`。
- Bundle 审查和发布核对分别使用 `bundle-audit` 和 `release-check`。

## 交付检查

报告变更、已执行的验证及其结果，并说明仍待确认的风险。
