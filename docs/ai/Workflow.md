# AI 开发流程

1. 读取规格、实施计划和本目录规则。
2. 确认影响边界，列出文件与验证命令。
3. 对行为变更先添加失败测试。
4. 实施最小修改，禁止顺手重构无关模块。
5. 运行相关测试，再运行 `npm run verify`。
6. 配置变更运行 `npm run config:check` 和 `npm run config:export`。
7. Cocos 变更执行 Creator 构建并检查运行态 Console。
8. 使用 Conventional Commits 标题和中文正文提交。
