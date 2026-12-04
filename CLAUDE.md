# Claude Code 项目指令

## 强制规则

- 禁止 any，未知数据先使用 unknown 并显式收窄。
- TypeScript 使用 4 个空格，禁止 Tab，统一通过 ESLint 与 Prettier 校验。
- ESLint 必须保持零错误、零警告，提交前执行 `npm run lint`。
- Creator 资产脚本通过项目 import map 使用 `@framework/kernel` 这类显式模块别名，禁止通配别名、深层模块路径和 `db://` 静态导入。
- 项目依赖统一从仓库根目录通过 npm workspace 安装，禁止在 `assets` 目录下生成 `node_modules`。
- Excel 是唯一玩法数据源，业务数值不得写入运行时逻辑。
- 功能模块只依赖公开端口，禁止跨功能深导入和循环依赖。
- Cocos 高频节点必须从对象池获取，战斗中禁止反复实例化。
- 平台适配器必须按 Cocos 运行时平台选择；微信通过 @framework/wechat 访问 wx，抖音小游戏通过 @framework/bytedance 访问 tt。
- 修改后至少执行 npm run verify；涉及配置、Bundle 或 Creator 时执行 npm run verify:all 和 Creator 构建。
- 提交标题使用 Conventional Commits，正文使用中文。

## Claude Code 工作方式

- 修改前读取 docs/ai/SourceRules.md、Architecture.md、Workflow.md 和 ChangeTemplate.md。
- 优先复用既有模块和公开端口，新增抽象必须消除实际重复。
- 先运行相关失败测试，再实施最小修改。
- 完成后报告变更、验证结果和残余风险。

规则源文件：`docs/ai/SourceRules.md`。修改规则后运行 `npm run ai:sync`。
