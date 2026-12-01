# 设计符合性状态

- 更新日期：2026-12-01
- 审计范围：Cocos Creator 3.8.8、微信小游戏、ARPG 垂直切片、运行时框架、Excel 工具链和 AI 工作流
- 当前结论：本轮 P0、P1、P2 设计符合性问题均已关闭

## 已关闭问题

### P0：配置驱动与框架复用

- P0-01：Bundle 映射由 `configs/bundle-map.json` 提供。
- P0-02：Bundle 计划和模块清单由 `configs/project-manifest.json` 生成。
- P0-03：Creator 与微信适配器进入运行时子模块的 `adapters`。
- P0-04：固定步长、统一事件总线和模块上下文已接入。
- P0-05：战斗高频节点使用全局对象池和容量统计。
- P0-06：玩法数值、固定 ID 和玩家可见文本已迁入 Excel。

### P1：运行时与工具链完整度

- P1-01：引导阻塞策略来自 Excel。
- P1-02：本地化语言、文本和回退链来自 Excel。
- P1-03：用户资产包含容器、叠加和唯一实例持久化。
- P1-04：UI Flow 提供加载状态闭环。
- P1-05：任务、红点、规则和设置完成事件、持久化和迁移闭环。
- P1-06：配置导出包含表键、强类型 ID 和表注册表。
- P1-07：运行时复用生成的配置接口。
- P1-08：命名、架构、AssetCode 和 Bundle 校验命令已接入。
- P1-09：多 Sheet Excel 规范、Schema 目录和配置校验已落地。

### P2：资源结构与文档口径

- P2-01：移除未落地的关卡 Bundle 策略。
- P2-02：文档使用实际场景、Prefab 和页面目录。
- P2-03：旧目录树已由现行设计取代。
- P2-04：AI 指令统一从 `docs/ai/SourceRules.md` 生成。
- P2-05：历史计划保留为交付依据，并明确不得覆盖当前设计和验收状态。

## 当前残余风险

- 微信开发者工具、低端 Android 和 iPhone 真机验收仍需人工完成，见 `docs/qa/WechatAcceptance.md`。
- Match3、DIY、Place 等外围玩法不在首版范围。
- 账号、支付、排行榜、广告、云存档、完整 ECS 和多人同步不在首版范围。
- 当前垂直切片不等同于所有项目可直接使用的通用框架终版。

## 验证基线

```powershell
npm run verify:all
npm --prefix assets/scripts/framework run verify
npm --prefix tools/framework run verify
npm run verify:bundles
```

涉及配置、Bundle、Creator 资产或平台适配时，还必须执行 Creator 构建并检查 Console。
