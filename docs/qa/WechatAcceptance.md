# 微信小游戏验收记录

- 验收日期：2026-12-01
- 引擎：Cocos Creator 3.8.8
- 目标平台：微信小游戏
- 发布状态：自动化构建通过，人工平台验收未完成

## 自动化结果

- `npm run verify:all` 通过。
- 运行时子模块和工具链子模块验证通过。
- Cocos Creator `wechatgame` 构建成功。
- 主包 3.06 MB，预算 3.60 MB。
- 共 5 个分包：
    - `config-common`
    - `config-arpg`
    - `arpg-common`
    - `arpg-ui`
    - `arpg-world`

Creator 本机可能输出窗口恢复、GPU 磁盘缓存或构建统计确认警告；当前未阻断构建和 Bundle 校验。

## Web 运行时走查

已完成主菜单、战斗、普通怪清场、Boss、奖励三选一、结算和背包流程走查。

截图：

- `outputs/qa/web-runtime-main-menu.png`
- `outputs/qa/web-runtime-battle.png`
- `outputs/qa/web-runtime-rewards.png`
- `outputs/qa/web-runtime-settlement.png`
- `outputs/qa/web-runtime-inventory.png`

## 未完成项

- 在微信开发者工具导入 `build/wechatgame`，检查 Console、分包加载和前后台切换。
- 验证低端 Android 与 iPhone 真机性能。
- 验证安全区、内存告警恢复、音频中断恢复和弱网分包加载。

上述证据补齐前，不标记为正式微信发布验收通过。
