# 微信小游戏验收记录

## 已自动验证

- Cocos Creator 3.8.8 `wechatgame` 构建成功。
- 主包约 3.03 MB，预算 3.60 MB。
- 共输出 4 个分包：`config-common`、`config-arpg`、`arpg-ui`、`arpg-world`。
- `npm run build:web` 构建成功，并校验 Web 产物在本次运行中刷新。
- 无头 Edge 实际完成主菜单、战斗、普通怪清场、Boss、奖励三选一、结算和背包流程。
- 运行时 Console 无错误。
- HUD、对象池战斗视图、奖励资产入账和结算状态均可实际操作。
- 配置检查、AssetCode 校验、严格类型检查和单元测试通过。

## 运行截图

- `outputs/qa/web-runtime-main-menu.png`
- `outputs/qa/web-runtime-battle.png`
- `outputs/qa/web-runtime-rewards.png`
- `outputs/qa/web-runtime-settlement.png`
- `outputs/qa/web-runtime-inventory.png`

## 未完成

- 尚未在微信开发者工具中导入 `build/wechatgame` 并检查 Console、分包加载和前后台切换。
- 尚未执行低端 Android 与 iPhone 真机测试。
- 尚未验证安全区、内存告警恢复、音频中断恢复和弱网分包加载。

外部证据补齐前，微信发布验收状态保持为“未通过”。
