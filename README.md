# ARPG Roguelike 游戏框架

基于 Cocos Creator 3.8.8 的离线单机 ARPG Roguelike 垂直切片项目。目标是验证一套可复用的 Cocos 游戏框架、Excel 配表工具链和 AI 协同开发流程，作为后续 ARPG、Match3、DIY 和 Place 项目的工程基础。

当前项目包含可运行的战斗、房间推进、敌人、装备、遗物、任务、引导、本地化和红点闭环。首版资源使用代码绘制和占位 Prefab，不包含正式商业美术。

## 仓库组成

| 仓库                                                                                      | 作用                                               | 当前目录                   |
| ----------------------------------------------------------------------------------------- | -------------------------------------------------- | -------------------------- |
| [game-arpg](https://github.com/Aniratman/game-arpg)                                       | 游戏项目、ARPG 业务、Creator 资产和组合根          | 仓库根目录                 |
| [cocos-game-framework-runtime](https://github.com/Aniratman/cocos-game-framework-runtime) | 运行时内核、通用模块与 Creator/Web/微信/抖音适配器 | `assets/scripts/framework` |
| [cocos-game-framework-tools](https://github.com/Aniratman/cocos-game-framework-tools)     | Excel 导表、资产编号、校验和 AI 指令工具链         | `tools/framework`          |

两个子仓库通过 Git submodule 固定提交，根目录 npm workspace 负责统一安装依赖。禁止在 `assets` 目录下生成 `node_modules`。

## 文档导航

| 文档                                             | 用途                                    |
| ------------------------------------------------ | --------------------------------------- |
| [设计规格](docs/design/ArpgFramework.md)         | 当前架构、模块、配置、Bundle 和验收设计 |
| [工程规则](docs/ai/SourceRules.md)               | 依赖、类型、配置和验证的唯一规则源      |
| [架构说明](docs/ai/Architecture.md)              | 仓库组成、分层和启动数据流              |
| [工作流](docs/ai/Workflow.md)                    | 开发、配置和 Creator 验证步骤           |
| [配表规范](configs/tables/README.md)             | 多 Sheet 工作簿和 Schema 约定           |
| [设计符合性](docs/qa/DesignConformanceIssues.md) | 当前关闭状态和残余风险                  |
| [微信验收](docs/qa/WechatAcceptance.md)          | 自动构建证据和人工待办                  |

首版任务拆分和历史交付依据见 [实施计划](docs/superpowers/plans/README.md)。

## 快速开始

### 1. 初始化仓库

```powershell
git submodule update --init --recursive
npm ci
```

### 2. 使用 Creator 打开工程

使用 Cocos Creator 3.8.8 打开仓库根目录。首次打开后等待 Creator 完成资源导入，并确认生成 `temp/tsconfig.cocos.json`。VS Code 通过 `.vscode/settings.json` 使用 workspace 的 TypeScript 5.7.3。

### 3. 执行基础验证

```powershell
npm run verify:all
npm run verify:bundles
```

### 4. 导出配置

Excel 是玩法数据的唯一来源。修改 `configs/tables` 后执行：

```powershell
npm run config:check
npm run config:export
npm run project:generate
```

禁止手工修改 `assets/bundles/config-*` 和 `assets/scripts/generated/config` 中的生成文件。

### 5. 构建 Web 与微信小游戏

在 `local/cocos-paths.json` 中配置 Creator 路径，或设置 `COCOS_CREATOR_PATH`：

```json
{
    "creator": "D:/CocosCreator/Creator/3.8.8/CocosCreator.exe"
}
```

然后执行：

```powershell
npm run build:web
npm run build:wechat
npm run build:douyin
```

微信和抖音构建会检查本次产物。可以用 `npm run verify:bundles` 重新检查现有微信构建。

## 工程结构

```text
game-arpg/
├─ assets/
│  ├─ bundles/
│  │  ├─ config-common/
│  │  ├─ config-arpg/
│  │  ├─ arpg-common/
│  │  ├─ arpg-ui/
│  │  └─ arpg-world/
│  ├─ scenes/Boot.scene
│  └─ scripts/
│     ├─ framework/              # 运行时子模块
│     ├─ features/arpg/          # ARPG 垂直切片
│     ├─ project/                # 项目组合根
│     └─ generated/config/       # 导表生成类型
├─ configs/
│  ├─ bundles/
│  ├─ identity/
│  └─ tables/
│     ├─ shared/
│     └─ arpg/
├─ tools/
│  ├─ framework/                # 工具链子模块
│  └─ project/                  # 本项目构建脚本
├─ tests/
├─ docs/
├─ import-map.json
├─ tsconfig.json
└─ tsconfig.test.json
```

运行时和工具链的依赖边界、名称规范和模块扩展说明见 [docs/ai/Architecture.md](docs/ai/Architecture.md)。

## 设计边界

- `framework/kernel` 不依赖 Creator、DOM 或微信全局对象。
- 游戏逻辑通过公开入口访问框架，不使用深层路径导入。
- Creator 资产脚本使用项目 `import-map.json` 的显式别名，不使用通配别名或 `db://` 静态导入。
- 高频战斗对象统一使用全局对象池，并记录容量、活跃数和空闲数。
- 玩法数据、任务、引导和本地化内容以 Excel 为源，核心逻辑不得新增业务数值。
- Cocos 和微信 API 只能出现在适配器边界内。

## 常用命令

`npm run verify:generated` 只读检查表格和项目清单产物是否与源文件一致。
`npm run verify:asset-codes` 只读检查资产编码登记表，更新登记表使用 `npm run asset:allocate`。
发布前运行 `npm run verify:all`，再运行目标平台构建。

| 命令                       | 用途                                   |
| -------------------------- | -------------------------------------- |
| `npm run verify`           | 格式、ESLint、类型检查和单元测试       |
| `npm run verify:all`       | 完整验证并检查配置、分配 AssetCode     |
| `npm run verify:bundles`   | 检查微信构建产物预算                   |
| `npm run config:check`     | 校验 Excel 配置                        |
| `npm run config:export`    | 生成 JSON、类型和 Bundle manifest      |
| `npm run project:generate` | 生成项目 Bundle 计划与模块清单         |
| `npm run asset:allocate`   | 分配并校验资产编号                     |
| `npm run ai:sync`          | 同步 Codex、Claude Code 和 Cursor 指令 |
| `npm run build:web`        | 构建 Web Desktop                       |
| `npm run build:wechat`     | 构建微信小游戏                         |

## 当前状态

启动时，ARPG 内容加载器持有配置 Bundle 的临时租约，表格解码后释放。
首次进入战斗时按项目清单加载 `run` 阶段 Bundle。成功后由当前项目组合持有，后续战斗复用，
组合销毁时统一释放。
远程 Bundle 可通过 `acquire(source, version)` 指定版本。Creator 同时只能按同一个名称注册
一份 Bundle，已有同名来源或版本仍在使用时，加载器会报告冲突。
配置表、UI Prefab 和音频均经 Bundle 加载器读取。ARPG 音频放在
`assets/bundles/arpg-common/audios`，其路径相对于 Bundle 根目录。

当前版本是可运行的 ARPG Roguelike 垂直切片，不是通用框架终版。本轮设计符合性审计项已关闭；微信开发者工具、真机性能和发布验收仍待人工补齐。

Match3、DIY 和 Place 是后续外围玩法，不在首版验收链路中。后续接入时应通过 Bundle 和配置扩展点实现，不提前创建空壳系统。

## 开发约定

- 使用 4 个空格，禁止 Tab。
- 禁止 `any`，未知数据使用 `unknown` 并显式收窄。
- 提交标题使用 Conventional Commits，正文使用中文。
- 行为变更先写测试，再实施最小修改。
- AI 修改前读取 [AGENTS.md](AGENTS.md)、[docs/ai/SourceRules.md](docs/ai/SourceRules.md) 和相关规格文件。

完整设计见 [Cocos ARPG 框架设计](docs/design/ArpgFramework.md)。
