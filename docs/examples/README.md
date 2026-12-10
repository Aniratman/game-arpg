# 验证示例

ARPG、三消和放置工坊都运行在当前 Creator 集成工程中，用来验证框架与工具链的接入。首次运行见[快速开始](../getting-started.md)。

## 玩法选择

启动 [Boot.scene](../../assets/scenes/Boot.scene)，使用 [LauncherController](../../assets/scripts/boot/LauncherController.ts) 切换到三个独立场景。各场景也可从 Creator 单独预览。

## ARPG

从 [Arpg.scene](../../assets/scenes/Arpg.scene) 启动。建议走查主菜单、进入战斗、奖励选择、结算和重开。

1. [ArpgBootController](../../assets/scripts/features/arpg/runtime/ArpgBootController.ts) 创建项目组合根。
2. [ArpgContentLoader](../../assets/scripts/features/arpg/content/ArpgContent.ts) 从 `config-common` 和 `config-arpg` 读取玩法数据及 UI、音频路由。
3. [ArpgComposition](../../assets/scripts/features/arpg/composition/ArpgComposition.ts) 按项目清单装配与启动模块。战斗进入时按计划加载 `arpg-common`、`arpg-ui` 等资源。
4. 战斗使用固定步长和对象池。玩法事件触发任务、引导、红点和奖励模块。退出时停止消费者并释放资源租约。

## 三消

在 Creator 中打开 [Match3.scene](../../assets/scenes/Match3.scene) 单独预览。

1. [Match3Composition](../../assets/scripts/features/match3/composition/Match3Composition.ts) 从 `config-match3` 加载 [Match3.xlsx](../../configs/tables/match3/gameplay/Match3.xlsx) 的导表结果。
2. [Match3Board](../../assets/scripts/features/match3/domain/Match3Board.ts) 使用框架随机流处理生成、交换、消除和补充。
3. 完成一局后用 `SaveService` 记录最高分，再用重开入口开始下一局。三消的存档键为 `match3:best`。

## 放置工坊

在 [IdleWorkshop.scene](../../assets/scenes/IdleWorkshop.scene) 中等待工坊产出，领取后使用余额升级。
[Idle.xlsx](../../configs/tables/idle/gameplay/Idle.xlsx) 配置生产节奏、升级成本、等级上限和离线计产上限。
[IdleWorkshopComposition](../../assets/scripts/features/idle/composition/IdleWorkshopComposition.ts) 从
`config-idle` 读取规则，复用应用生命周期和平台适配，从本地存档恢复余额、等级及已结算时间。

## 音效验证

ARPG 开战、三消匹配成功和放置工坊领取产出时，各播放一条由本玩法的 Excel 路由配置的音效。
示例音频统一存放在 `example-audio` Bundle，各场景按音效键加载对应片段并在退出时释放。

## 覆盖范围

| 能力                                      | 验证入口                              |
| ----------------------------------------- | ------------------------------------- |
| 模块装配、固定步长、对象池和 UI、音频路由 | ARPG                                  |
| Excel 导表、Bundle 资源读取和本地存档     | ARPG、三消、放置工坊                  |
| 随机流                                    | ARPG、三消                            |
| 脱离 ARPG 内容单独启动                    | 三消、放置工坊                        |
| 前后台切换、离线补算和重复领取防护        | 放置工坊                              |
| 微信小游戏构建与发布证据                  | [ARPG 平台验收](../release/wechat.md) |

三消目前使用场景内界面。独立 Creator 工程接入和新构建的小游戏真机结果仍需单独验证。
