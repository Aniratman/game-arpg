# 项目规则源

本文件是 Codex、Claude Code 与 Cursor 指令的唯一人工维护源。修改后执行 `npm run ai:sync` 生成入口文件。

## 强制规则

- 禁止 `any`，未知数据先使用 `unknown` 并显式收窄。
- TypeScript 使用 4 个空格，禁止 Tab，统一通过 ESLint 与 Prettier 校验。
- ESLint 必须保持零错误、零警告，提交前执行 `npm run lint`。
- Creator 资产脚本通过项目 import map 使用 `@framework/kernel` 这类显式模块别名，禁止通配别名、深层模块路径和 `db://` 静态导入。
- Excel 是唯一玩法数据源，业务数值不得写入运行时逻辑。
- 功能模块只依赖公开端口，禁止跨功能深导入和循环依赖。
- Cocos 高频节点必须从对象池获取，战斗中禁止反复实例化。
- 微信小游戏代码只能通过 `@framework/wechat` 或 `assets/scripts/framework/adapters/wechat` 访问 `wx` API。
- 修改后至少执行 `npm run verify`；涉及配置、Bundle 或 Creator 时执行 `npm run verify:all` 和 Creator 构建。
- 提交标题使用 Conventional Commits，正文使用中文。
- Markdown 文档必须标注用途和时效。历史实施计划保留在 `docs/superpowers/plans`，但不得覆盖现行设计、规则或验收状态。

## 分层边界

1. `framework/kernel`：通用契约、事件、调度、随机、存档和对象池。
2. `framework/modules`：可插拔通用模块，只依赖 kernel 公开端口。
3. `features/arpg/domain`：纯 TypeScript 玩法规则，不导入 Cocos。
4. `features/arpg/application`：编排领域能力并广播事件。
5. `framework/adapters/cocos`、`framework/adapters/wechat` 与 `features/arpg/runtime`：唯一允许操作平台 API、节点、组件和资源的边界。
6. `project`：组合根，唯一同时了解适配器和模块的位置。

## 配置规则

- Excel 前三行固定为字段、类型、中文说明，第 4 行开始为数据。
- Sheet 使用 PascalCase，配置字段使用 camelCase。
- 禁止手改 `assets/bundles/config-*` 和 `assets/scripts/generated/config`。
- 配置变更后执行 `npm run config:check && npm run config:export`。
- 新工作簿必须提供对应 `schema/*.schema.json`，覆盖枚举、外键、唯一键和必要范围。

## 验证规则

- 领域逻辑先写失败测试，再实现最小行为。
- 共享接口变更必须覆盖所有公开入口测试。
- 新增或修改公共导出时，验证 `import type` 未被用于构造、调用、继承或普通值导出。
- Creator 构建成功不代表运行成功，关键切片还需检查浏览器 Console。
- 微信发布前必须核对主包 3.6 MB 预算、分包和真机证据。
