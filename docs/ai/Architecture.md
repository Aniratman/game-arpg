# 架构说明

项目分为可复用运行时、可复用工具链和游戏项目三部分。

- `assets/scripts/framework`：Git 子模块，可通过公开入口安装到其他 Cocos 项目。
- `tools/framework`：Git 子模块，负责 Excel、AssetCode、质量和 Bundle 工具。
- `assets/scripts/features/arpg`：首个 ARPG Roguelike 垂直切片。

系统之间通过 `EventBus` 和类型化服务端口通信。领域层不得导入 `cc`。Creator、微信、音频、输入和页面加载能力位于适配器层。

现行设计见 `docs/design/ArpgFramework.md`。首版详细实施计划保留在 `docs/superpowers/plans`，用于追溯交付过程。

运行时数据流：

1. Boot 组合根启动通用模块。
2. `ArpgContentLoader` 从 `config-common` 与 `config-arpg` 读取导表结果。
3. 领域系统创建局内状态、房间、敌人、技能和掉落。
4. 视图协调器从对象池获取节点并同步领域快照。
5. Gameplay 事件进入任务、引导、红点和奖励模块。
