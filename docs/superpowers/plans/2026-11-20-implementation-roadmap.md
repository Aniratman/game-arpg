# Cocos ARPG 框架实施路线

> **面向自动执行者：** 必须使用 `superpowers:subagent-driven-development`（推荐）或 `superpowers:executing-plans` 按任务逐项执行，并维护复选框状态。

**目标：** 按可独立验收的阶段交付 Cocos Creator 3.8.8 ARPG Roguelike 框架、Excel 工具链、垂直切片和微信小游戏开发流程。

**架构：** 三个本地 Git 仓库分别承载可移植运行时、可复用工具链和游戏项目。游戏仓库通过 Git 子模块锁定运行时和工具链提交。实施顺序从纯 TypeScript 契约与基础设施开始，再完成通用模块、导表工具链、Cocos 适配器和 ARPG 垂直切片。

**技术栈：** Cocos Creator 3.8.8、TypeScript 严格模式、Node.js、npm、Vitest、ExcelJS、Zod、Prettier、Git 子模块、微信小游戏。

**规格：** `docs/superpowers/specs/2026-11-20-cocos-arpg-framework-design.md`

## 全局约束

- 验收编辑器版本固定为 Cocos Creator 3.8.8。
- 首版唯一真机目标为微信小游戏。
- 业务运行时代码禁止使用 `any`。
- TypeScript 文件使用 PascalCase，文件主名与主要导出类型一致。
- 类、接口、枚举和类型使用 PascalCase，不添加 `I`、`E`、`T` 前缀。
- 方法、变量和参数使用 camelCase，不使用匈牙利命名。
- 缩进固定为 4 个空格，禁止 Tab。
- Prettier 使用单引号、分号、尾逗号、LF 和 100 字符行宽。
- 所有玩法数值和内容必须来自 Excel。
- 禁止手改导表生成的 JSON 和 TypeScript。
- Asset Bundle 内禁止放置业务脚本，当前启用模块脚本保留在主包。
- 战斗高频对象必须通过全局对象池管理。
- 跨系统必需调用使用类型安全公共端口，事件只描述已发生事实。
- 公共异步操作必须明确完成、失败和取消语义。
- 微信主包预算默认不超过 3.6 MB。
- 提交使用 Conventional Commits，格式为 `type(scope): subject`；仓库级初始化和跨模块文档可省略 scope。

## 计划顺序

1. `2026-11-20-runtime-core.md`
2. `2026-11-20-generic-modules.md`
3. `2026-11-20-toolchain.md`
4. `2026-11-20-arpg-vertical-slice.md`

## 依赖门禁

- 运行时核心通过全部 TypeScript 和 Vitest 检查后，才能开始通用模块。
- 通用模块通过契约、事务和生命周期测试后，才能接入工具链。
- 工具链成功导出测试配置后，才能创建 ARPG 正式内容。
- ARPG 集成开始前，运行时和工具链子模块必须锁定到已通过测试的提交。
- Cocos 构建、Bundle 预算和编辑器烟测通过后，才能进入微信验收。

## 完成定义

- [ ] 四份实施计划全部完成。
- [ ] 三个仓库均不存在未提交的生成物。
- [ ] 所有提交通过 `verify:commit-message`，标题无模糊描述。
- [ ] `verify:all` 使用最新输出通过。
- [ ] Cocos Creator 3.8.8 打开项目无脚本错误。
- [ ] 微信开发者工具中可完整游玩三层垂直切片。
- [ ] Android 和 iOS 真机检查符合规格。
- [ ] 新空工程可按文档通过子模块安装运行时和工具链。
