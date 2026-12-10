# 项目开发与验证流程

1. 读取[框架架构](../concepts/architecture.md)、相关模块说明和[工程规则](engineering-rules.md)。
2. 确认影响边界，列出文件与验证命令。
3. 对行为变更先添加失败测试。
4. 实施最小修改，禁止顺手重构无关模块。
5. 运行相关测试，再运行 `npm run verify`。
6. 配置变更运行 `npm run config:check` 和 `npm run config:export`。
7. Cocos 变更执行 Creator 构建并检查运行态 Console。
8. 需要提交时，使用 Conventional Commits 标题和中文正文。涉及子模块时，先提交子模块，再更新主仓库中的子模块引用。
9. 文档变更检查链接、失效路径和与当前实现的一致性。

## 提交钩子

从仓库根目录安装依赖时，prepare 会启用 Husky。提交前，lint-staged 对暂存的 TypeScript
执行 ESLint 自动修复，再用 Prettier 格式化暂存文件，并将修复写回暂存区。随后检查暂存差异
和全仓 ESLint。提交信息须符合 Conventional Commits，正文如有说明需使用中文。

运行时和工具链子仓库各自安装提交钩子。从主仓库根目录运行
`npm run prepare --workspaces` 可重新启用两个子仓库的钩子。
