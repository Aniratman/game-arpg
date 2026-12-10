# 快速开始

本页用于首次运行当前集成工程。要将运行时和工具链接入自己的项目，见[项目接入指南](guides/project-integration.md)。

## 初始化工程

准备 Git、Node.js 和 Cocos Creator 3.8.8。从仓库根目录初始化子模块并安装依赖。

```powershell
git submodule update --init --recursive
npm ci
```

使用 Creator 打开仓库根目录。首次打开后等待资源导入和 `temp/tsconfig.cocos.json` 生成。

## 预览示例

默认入口是 [Boot.scene](../assets/scenes/Boot.scene)。在 Creator 中预览该场景，可从选择页进入三种玩法。

| 玩法     | 也可直接预览                                              | 建议走查                       |
| -------- | --------------------------------------------------------- | ------------------------------ |
| ARPG     | [Arpg.scene](../assets/scenes/Arpg.scene)                 | 主菜单、战斗、奖励和结算       |
| 三消     | [Match3.scene](../assets/scenes/Match3.scene)             | 交换、消除、存档和重开         |
| 放置工坊 | [IdleWorkshop.scene](../assets/scenes/IdleWorkshop.scene) | 等待产出、领取、升级和离线恢复 |

每个示例验证的框架能力见[示例索引](examples/README.md)。

## 建立验证基线

从仓库根目录运行 `npm run verify:all`，检查代码、测试、工具链和生成物。Creator 运行时验证在场景预览或目标构建中完成。

- 改玩法配置时按[配表指南](guides/configuration.md)导出。
- 验证 Web 或小游戏产物时按[构建命令](reference/commands.md#构建)配置 Creator 路径。
