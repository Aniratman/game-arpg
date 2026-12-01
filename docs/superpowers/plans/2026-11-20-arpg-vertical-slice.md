# ARPG 垂直切片与微信集成实现计划

> **面向自动执行者：** 必须使用 `superpowers:subagent-driven-development`（推荐）或 `superpowers:executing-plans` 按任务逐项执行。

**目标：** 在 Cocos Creator 3.8.8 与微信小游戏中交付可完整游玩的三层 ARPG Roguelike 垂直切片。

**架构：** ARPG 业务模块只消费运行时公共端口。战斗、房间、掉落和构筑逻辑保持引擎无关，Cocos 组件负责节点、输入、音频和 UI 同步。所有玩法内容由 Excel 驱动，Asset Bundle 仅承载资源。

**技术栈：** Cocos Creator 3.8.8、TypeScript 严格模式、Vitest、微信开发者工具。

**规格：** `docs/superpowers/specs/2026-11-20-cocos-arpg-framework-design.md`

## 全局约束

- 使用 Cocos Creator 3.8.8 和微信小游戏。
- 禁止 `any`、`I/E/T` 前缀和 Tab。
- 使用 4 个空格缩进。
- Bundle 内禁止业务脚本。
- 高频战斗对象必须使用对象池。
- 业务代码只导入框架公共端口。
- 事件名使用 `domain:action`。
- 所有玩法数值来自 Excel。
- 主包预算不超过 3.6 MB。
- 首版不实现联网、账号、支付、云存档、排行榜或热更新。
- 提交使用 Conventional Commits，scope 可选；子模块先提交，游戏仓库后更新 gitlink。

---

### 任务 1：Cocos 适配器与项目装配

**文件：**

- 新建：`game-arpg/assets/scripts/cocos/CocosSaveStorage.ts`
- 新建：`game-arpg/assets/scripts/cocos/CocosBundleLoader.ts`
- 新建：`game-arpg/assets/scripts/cocos/CocosNodePool.ts`
- 新建：`game-arpg/assets/scripts/cocos/CocosInputSource.ts`
- 新建：`game-arpg/assets/scripts/cocos/CocosAudioBackend.ts`
- 新建：`game-arpg/assets/scripts/cocos/CocosUiPresenter.ts`
- 新建：`game-arpg/assets/scripts/project/manifest.ts`
- 新建：`game-arpg/assets/scripts/project/ProjectComposition.ts`
- 测试：`game-arpg/tests/game/adapters/BundleLoadPlan.test.ts`

**接口：** 所有 Creator 适配器，`createProjectModules(context): GameModule[]`。

- [x] **步骤 1：写失败的 Bundle 顺序测试**

```ts
it('先加载配置，再加载 UI 和世界资源', () => {
    const plan = createBundleLoadPlan();
    expect(plan.map((entry) => entry.name)).toEqual([
        'config-common',
        'arpg-common',
        'arpg-ui',
        'arpg-world',
    ]);
});
```

- [x] **步骤 2：确认失败**

执行：`npm test -- tests/game/adapters/BundleLoadPlan.test.ts`

- [x] **步骤 3：用 Creator 导入现有目录**

通过 Cocos Dashboard 将 `F:\programs\AIFrameWork\game-arpg` 导入为 3.8.8 工程，让 Creator 生成 `settings`、`temp`、`library` 和 `.meta`。禁止手写或手改 Creator 生成的 `.meta`。

- [x] **步骤 4：实现窄职责适配器**

`CocosSaveStorage` 封装 `sys.localStorage`。`CocosBundleLoader` 管理加载、引用计数和释放。`CocosNodePool` 适配 `Node`/`Prefab`。`CocosInputSource` 输出待处理输入。`CocosAudioBackend` 封装 `AudioSource`。`CocosUiPresenter` 按 `UiRoute` 打开页面。

`ProjectComposition` 在启动阶段显式构造服务并注入依赖，不提供字符串键服务查找。

- [x] **步骤 5：运行测试并在 Creator 中确认无脚本错误**

```powershell
npm test -- tests/game/adapters/BundleLoadPlan.test.ts
```

打开 Creator 预览，Console 无错误后提交生成的 `.meta`。

- [x] **步骤 6：提交**

```powershell
git add assets/scripts/cocos assets/scripts/project tests/game/adapters settings package.json package-lock.json
git commit -m "feat: add Cocos adapters and composition"
```

---

### 任务 2：微信平台适配器

**文件：**

- 新建：`game-arpg/assets/scripts/platform/WechatPlatformModule.ts`
- 新建：`game-arpg/assets/scripts/platform/WechatLifecycleAdapter.ts`
- 新建：`game-arpg/assets/scripts/platform/WechatMemoryAdapter.ts`
- 新建：`game-arpg/assets/scripts/platform/WechatSafeArea.ts`
- 新建：`game-arpg/assets/scripts/platform/WechatPlatformService.ts`
- 测试：`game-arpg/tests/game/platform/WechatAdapter.test.ts`

**接口：** 前后台事件、内存告警、安全区域；`wx` 只能出现在该目录。

- [x] **步骤 1：写失败的生命周期测试**

```ts
it('把微信 hide/show 转换为应用生命周期', () => {
    const lifecycle = createMemoryAppLifecycle();
    const adapter = new WechatLifecycleAdapter(lifecycle);
    adapter.onHide();
    expect(lifecycle.state).toBe('Background');
    adapter.onShow();
    expect(lifecycle.state).toBe('Running');
});
```

- [x] **步骤 2：确认失败**

执行：`npm test -- tests/game/platform`

- [x] **步骤 3：实现平台边界**

通过窄 `WechatApi` 注入真实或测试实现。只在该模块注册 `onHide`、`onShow`、`onMemoryWarning`。编辑器环境返回安全默认值，不直接访问 `wx`。

- [x] **步骤 4：运行测试并提交**

```powershell
npm test -- tests/game/platform
git add assets/scripts/platform tests/game/platform
git commit -m "feat: add WeChat platform adapter"
```

---

### 任务 3：垂直切片 Excel 内容

**文件：**

- 新建：`game-arpg/configs/tables/shared/config/System.xlsx`
- 新建：`game-arpg/configs/tables/shared/asset/AssetDefinition.xlsx`
- 新建：`game-arpg/configs/tables/shared/asset/AssetContainer.xlsx`
- 新建：`game-arpg/configs/tables/shared/asset/AssetPolicy.xlsx`
- 新建：`game-arpg/configs/tables/arpg/combat/Weapon.xlsx`
- 新建：`game-arpg/configs/tables/arpg/combat/Skill.xlsx`
- 新建：`game-arpg/configs/tables/arpg/combat/Buff.xlsx`
- 新建：`game-arpg/configs/tables/arpg/dungeon/Room.xlsx`
- 新建：`game-arpg/configs/tables/arpg/dungeon/Floor.xlsx`
- 新建：`game-arpg/configs/tables/arpg/dungeon/Enemy.xlsx`
- 新建：`game-arpg/configs/tables/arpg/equipment/Equipment.xlsx`
- 新建：`game-arpg/configs/tables/arpg/loot/LootTable.xlsx`
- 新建：`game-arpg/configs/tables/arpg/loot/Relic.xlsx`
- 新建：`game-arpg/configs/identity/AssetCodeRegistry.json`
- 测试：`game-arpg/tests/game/content/VerticalSliceContent.test.ts`

**接口：** 1 名角色、3 种武器、2 个主动技能、1 个闪避、6 种敌人、1 个 Boss、12 件装备、12 个遗物、3 层地牢。

- [x] **步骤 1：写失败的内容数量测试**

```ts
it('导出批准的垂直切片内容数量', async () => {
    const config = await loadGeneratedConfigForTests();
    expect(config.getTable('arpg.combat.Weapon')).toHaveLength(3);
    expect(config.getTable('arpg.dungeon.Enemy')).toHaveLength(6);
    expect(config.getTable('arpg.equipment.Equipment')).toHaveLength(12);
    expect(config.getTable('arpg.loot.Relic')).toHaveLength(12);
});
```

- [x] **步骤 2：确认失败**

执行：`npm test -- tests/game/content`

- [x] **步骤 3：创建表头、Schema 和完整内容**

武器 ID 为 `weapon.sword.iron`、`weapon.bow.short`、`weapon.staff.ember`。普通敌人为 slime、skeleton-warrior、skeleton-archer、bat、mage-orb、shield-guard。Boss 为 dungeon-warden。创建 12 件唯一装备、12 个唯一遗物和 3 层地牢，每层 4 至 6 个房间。所有资产记录永久 `AssetKey` 和 `AssetCode`。

- [x] **步骤 4：分配编号、校验并导出**

```powershell
npm run asset:allocate -- --scope shared/asset
npm run config:check
npm run config:export
npm test -- tests/game/content/VerticalSliceContent.test.ts
```

- [x] **步骤 5：提交**

```powershell
git add configs assets/bundles/config-common assets/bundles/config-arpg assets/scripts/generated/config tests/game/content
git commit -m "feat: add vertical slice config content"
```

---

### 任务 4：本局与地牢领域

**文件：**

- 新建：`game-arpg/assets/scripts/features/arpg/domain/run/RunState.ts`
- 新建：`game-arpg/assets/scripts/features/arpg/domain/run/RunCoordinator.ts`
- 新建：`game-arpg/assets/scripts/features/arpg/domain/dungeon/DungeonGenerator.ts`
- 新建：`game-arpg/assets/scripts/features/arpg/domain/dungeon/RoomGraph.ts`
- 新建：`game-arpg/assets/scripts/features/arpg/application/RunSystem.ts`
- 新建：`game-arpg/assets/scripts/features/arpg/application/DungeonSystem.ts`
- 测试：`game-arpg/tests/game/arpg/DungeonGenerator.test.ts`

**接口：** `RunSystem.start/complete`、`DungeonSystem.enterRoom/markCleared`。

- [x] **步骤 1：写失败的种子复现测试**

```ts
it('同一运行种子生成相同房间图', () => {
    const first = generateDungeon({ seed: 42, floorId: 'floor-1' });
    const second = generateDungeon({ seed: 42, floorId: 'floor-1' });
    expect(first.roomIds).toEqual(second.roomIds);
    expect(first.roomTypes).toEqual(second.roomTypes);
});
```

- [x] **步骤 2：确认失败**

执行：`npm test -- tests/game/arpg/DungeonGenerator.test.ts`

- [x] **步骤 3：实现房间图和本局状态**

只使用配置中的房间权重、数量范围与 Boss 规则。保证起点和 Boss 可达。状态为 Created/Running/Ended/Disposed，并广播地牢事件。

- [x] **步骤 4：运行测试并提交**

```powershell
npm test -- tests/game/arpg
git add assets/scripts/features/arpg tests/game/arpg
git commit -m "feat: add run and dungeon domain"
```

---

### 任务 5：属性、伤害和碰撞

**文件：**

- 新建：`assets/scripts/features/arpg/domain/combat/AttributeSet.ts`
- 新建：`assets/scripts/features/arpg/domain/combat/StatModifier.ts`
- 新建：`assets/scripts/features/arpg/domain/combat/DamageCalculator.ts`
- 新建：`assets/scripts/features/arpg/domain/combat/SpatialHash.ts`
- 新建：`assets/scripts/features/arpg/domain/combat/CombatWorld.ts`
- 新建：`assets/scripts/features/arpg/application/AttributeSystem.ts`
- 新建：`assets/scripts/features/arpg/application/CombatSystem.ts`
- 测试：`tests/game/arpg/DamageCalculator.test.ts`
- 测试：`tests/game/arpg/SpatialHash.test.ts`

**接口：** `calculateDamage`、`SpatialHash.query`、`CombatSystem.tick`。

- [x] **步骤 1：写失败的伤害顺序测试**

```ts
it('按配置顺序应用倍率、固定值、暴击和防御', () => {
    const result = calculateDamage({
        base: 10,
        ratio: 1.5,
        flat: 2,
        criticalMultiplier: 2,
        defenseMultiplier: 0.5,
        isCritical: true,
    });
    expect(result.amount).toBe(16);
});
```

- [x] **步骤 2：确认失败**

执行：`npm test -- tests/game/arpg/DamageCalculator.test.ts`

- [x] **步骤 3：实现属性来源和空间哈希**

每个修正器记录来源 ID、来源类型和优先级。移除来源时精确回滚。伤害阶段只使用配置参数。空间哈希返回稳定顺序结果，固定帧内不创建临时数组。

- [x] **步骤 4：运行测试并提交**

```powershell
npm test -- tests/game/arpg/DamageCalculator.test.ts tests/game/arpg/SpatialHash.test.ts
git add assets/scripts/features/arpg tests/game/arpg
git commit -m "feat: add attributes and combat collision"
```

---

### 任务 6：武器、技能与冷却

**文件：**

- 新建：`assets/scripts/features/arpg/domain/skill/SkillDefinition.ts`
- 新建：`assets/scripts/features/arpg/domain/skill/SkillInstance.ts`
- 新建：`assets/scripts/features/arpg/domain/skill/SkillExecutor.ts`
- 新建：`assets/scripts/features/arpg/application/SkillSystem.ts`
- 测试：`tests/game/arpg/SkillSystem.test.ts`

**接口：** `SkillSystem.cast`、冷却状态、`skill:cast` 事件。

- [x] **步骤 1：写失败的冷却测试**

```ts
it('冷却未结束前禁止再次释放', () => {
    const skills = createSkillSystem({ skillId: 'slash', cooldown: 1.5 });
    expect(skills.cast('slash', 0).ok).toBe(true);
    expect(skills.cast('slash', 0.5).ok).toBe(false);
    expect(skills.cast('slash', 1.5).ok).toBe(true);
});
```

- [x] **步骤 2：确认失败**

执行：`npm test -- tests/game/arpg/SkillSystem.test.ts`

- [x] **步骤 3：实现技能释放**

校验资源、冷却、目标范围和拥有者状态。近战扇形、投射物和范围技能通过配置处理器执行。闪避共用冷却生命周期。

- [x] **步骤 4：运行测试并提交**

```powershell
npm test -- tests/game/arpg/SkillSystem.test.ts
git add assets/scripts/features/arpg tests/game/arpg
git commit -m "feat: add skills and weapons"
```

---

### 任务 7：敌人 AI、波次与生成

**文件：**

- 新建：`assets/scripts/features/arpg/domain/enemy/EnemyStateMachine.ts`
- 新建：`assets/scripts/features/arpg/domain/enemy/EnemyBrain.ts`
- 新建：`assets/scripts/features/arpg/domain/enemy/TargetSelector.ts`
- 新建：`assets/scripts/features/arpg/application/SpawnSystem.ts`
- 测试：`tests/game/arpg/EnemyBrain.test.ts`

**接口：** `EnemyBrain.tick`、`SpawnSystem.spawnRoom/clearRoom`，领域层不直接创建节点。

- [x] **步骤 1：写失败的状态转换测试**

```ts
it('进入攻击范围后从追击切换到攻击', () => {
    const brain = createBrain({ chaseRange: 5, attackRange: 1.5 });
    brain.setDistance(1);
    brain.tick(1 / 60);
    expect(brain.state).toBe('Attack');
});
```

- [x] **步骤 2：确认失败**

执行：`npm test -- tests/game/arpg/EnemyBrain.test.ts`

- [x] **步骤 3：实现 AI 与波次预算**

AI 使用配置范围、概率和冷却，随机数来自本局随机流。SpawnSystem 只发事件，Cocos 表现层消费事件。

- [x] **步骤 4：运行测试并提交**

```powershell
npm test -- tests/game/arpg/EnemyBrain.test.ts
git add assets/scripts/features/arpg tests/game/arpg
git commit -m "feat: add enemy AI and spawning"
```

---

### 任务 8：装备、掉落与奖励选择

**文件：**

- 新建：`assets/scripts/features/arpg/domain/equipment/EquipmentSystem.ts`
- 新建：`assets/scripts/features/arpg/domain/loot/LootRoller.ts`
- 新建：`assets/scripts/features/arpg/application/RewardSelectionSystem.ts`
- 新建：`assets/scripts/features/arpg/application/ArpgAssetRewardHandler.ts`
- 测试：`tests/game/arpg/LootRoller.test.ts`
- 测试：`tests/game/arpg/EquipmentSystem.test.ts`

**接口：** 装备修正器、掉落结果、遗物候选；金币和物品统一通过奖励与用户资产模块。

- [x] **步骤 1：写失败的装备回滚测试**

```ts
it('卸下装备后只移除该装备提供的属性', () => {
    const attributes = createAttributes({ attack: 10 });
    const equipment = createEquipmentSystem(attributes);
    equipment.equip('weapon.sword.iron', 'instance-1');
    expect(attributes.get('attack')).toBe(16);
    equipment.unequip('weapon.sword.iron');
    expect(attributes.get('attack')).toBe(10);
});
```

- [x] **步骤 2：确认失败**

执行：`npm test -- tests/game/arpg/EquipmentSystem.test.ts`

- [x] **步骤 3：实现装备与奖励接入**

装备槽引用 `InstanceId`。所有奖励调用 `RewardService`，禁止业务模块自行维护金币字段。掉落使用本局随机流。

- [x] **步骤 4：运行测试并提交**

```powershell
npm test -- tests/game/arpg/LootRoller.test.ts tests/game/arpg/EquipmentSystem.test.ts
git add assets/scripts/features/arpg tests/game/arpg
git commit -m "feat: add equipment and loot"
```

---

### 任务 9：战斗表现与对象池

**文件：**

- 新建：`assets/scripts/features/arpg/runtime/ActorView.ts`
- 新建：`assets/scripts/features/arpg/runtime/ProjectileView.ts`
- 新建：`assets/scripts/features/arpg/runtime/DamageTextView.ts`
- 新建：`assets/scripts/features/arpg/runtime/EffectView.ts`
- 新建：`assets/scripts/features/arpg/runtime/CombatViewCoordinator.ts`
- 新建：`assets/scripts/features/arpg/runtime/BattleSceneController.ts`
- 测试：`tests/game/arpg/ViewPoolPolicy.test.ts`

**接口：** 领域事件到池化表现的双向隔离，View 不修改战斗权威状态。

- [x] **步骤 1：写失败的池化测试**

```ts
it('每次投射物事件都从对象池获取视图', () => {
    const coordinator = createViewCoordinatorWithFakePool();
    coordinator.onProjectileSpawned(fakeProjectile());
    coordinator.onProjectileSpawned(fakeProjectile());
    expect(coordinator.createdNodeCount).toBe(0);
    expect(coordinator.poolAcquireCount).toBe(2);
});
```

- [x] **步骤 2：确认失败**

执行：`npm test -- tests/game/arpg/ViewPoolPolicy.test.ts`

- [x] **步骤 3：实现单向同步和重置**

回收时重置动画、Sprite、监听器、位置和缩放。房间退出时释放全部非活跃视图并输出池统计。

- [x] **步骤 4：在 Creator 中验证**

打开 `Boot.scene`，确认无缺失组件或 Console 错误，完成一次短战斗预览。

- [x] **步骤 5：提交**

```powershell
git add assets/scripts/features/arpg/runtime assets/prefabs assets/scenes tests/game/arpg
git commit -m "feat: add pooled combat views"
```

---

### 任务 10：启动、主菜单、战斗与结算页面

**文件：**

- 新建：`assets/scenes/Boot.scene`
- 新建：`assets/scenes/MainMenu.scene`
- 新建：`assets/bundles/arpg-world/scenes/battle.prefab`
- 新建：`assets/bundles/arpg-ui/prefabs/screens/MainMenu.prefab`
- 新建：`assets/bundles/arpg-ui/prefabs/screens/Settlement.prefab`
- 新建：`assets/bundles/arpg-ui/prefabs/screens/Inventory.prefab`
- 新建：`assets/scripts/features/arpg/ui/UiKeys.ts`
- 新建：`assets/scripts/features/arpg/ui/ArpgUiPresenter.ts`
- 测试：`tests/game/arpg/UiRoutes.test.ts`

**接口：** `NavigationService`、`LocalizationService`、`RedDotService` 的 ARPG 页面实现。

- [x] **步骤 1：写失败的路由测试**

```ts
it('注册首版全部页面', () => {
    expect([...UiRouteKeys]).toEqual([
        'MainMenu',
        'Battle',
        'Inventory',
        'Settlement',
        'RewardSelection',
    ]);
});
```

- [x] **步骤 2：确认失败**

执行：`npm test -- tests/game/arpg/UiRoutes.test.ts`

- [x] **步骤 3：创建场景和页面**

启动场景只放加载器。战斗场景位于 `arpg-world`，UI 预制体位于 `arpg-ui`。加入安全区、虚拟摇杆、攻击、技能和闪避按钮。

- [x] **步骤 4：Creator 预览完整流程**

从 `Boot.scene` 进入主菜单、开始本局、打开背包、选择遗物并进入结算。验证返回和弹窗输入阻塞。

- [x] **步骤 5：提交**

```powershell
git add assets/scenes assets/bundles/arpg-ui assets/bundles/arpg-world/scenes assets/scripts/features/arpg/ui tests/game/arpg
git commit -m "feat: add vertical slice screens"
```

---

### 任务 11：任务、引导、多语言和红点内容

**文件：**

- 新建：`configs/tables/arpg/guidance/Quest.xlsx`
- 新建：`configs/tables/arpg/guidance/Guide.xlsx`
- 新建：`configs/tables/shared/localization/Locale.xlsx`
- 新建：`configs/tables/shared/localization/LocalizationEntry.xlsx`
- 新建：`configs/tables/shared/localization/LocalizationAsset.xlsx`
- 新建：`configs/tables/arpg/ui/RedDot.xlsx`
- 新建：`assets/scripts/features/arpg/application/ArpgConditionProvider.ts`
- 新建：`assets/scripts/features/arpg/ui/ArpgGuidePresenter.ts`
- 测试：`tests/game/arpg/GuideFlow.test.ts`
- 测试：`tests/game/arpg/RedDotContent.test.ts`

- [x] **步骤 1：写失败的引导流程测试**

```ts
it('移动和攻击引导完成前阻塞游戏输入', async () => {
    const guide = createArpgGuideFixture();
    guide.start();
    expect(guide.isGameplayBlocked()).toBe(true);
    await guide.completeStep('move');
    expect(guide.isGameplayBlocked()).toBe(true);
    await guide.completeStep('attack');
    expect(guide.isGameplayBlocked()).toBe(false);
});
```

- [x] **步骤 2：确认失败**

执行：`npm test -- tests/game/arpg/GuideFlow.test.ts`

- [x] **步骤 3：创建内容和适配器**

主线任务包含清空第一层、击败精英、击败 Boss 三个目标。新手引导包含移动、攻击、技能、闪避、选择遗物五步。简体中文完整，英文提供测试键和回退验证。红点覆盖背包、装备和可用奖励。

- [x] **步骤 4：导表并运行测试**

```powershell
npm run config:check
npm run config:export
npm test -- tests/game/arpg/GuideFlow.test.ts tests/game/arpg/RedDotContent.test.ts
```

- [x] **步骤 5：提交**

```powershell
git add configs assets/bundles/config-common assets/bundles/config-arpg assets/scripts/generated/config assets/scripts/features/arpg tests/game/arpg
git commit -m "feat: add quest guide localization and red dots"
```

---

### 任务 12：AI 工作流、Prettier 与开发命令

**文件：**

- 新建：`AGENTS.md`
- 新建：`CLAUDE.md`
- 新建：`.cursor/rules/ProjectRules.mdc`
- 新建：`.claude/commands/task-start.md`
- 新建：`.claude/commands/feature-dev.md`
- 新建：`.claude/commands/config-change.md`
- 新建：`.claude/commands/bug-fix.md`
- 新建：`.claude/commands/verify.md`
- 新建：`.claude/commands/bundle-audit.md`
- 新建：`.claude/commands/release-check.md`
- 新建：`docs/ai/SourceRules.md`
- 新建：`docs/ai/Architecture.md`
- 新建：`docs/ai/Workflow.md`
- 新建：`docs/ai/ChangeTemplate.md`
- 新建：`cocos-game-framework-tools/src/ai/InstructionGenerator.ts`
- 新建：`cocos-game-framework-tools/tests/ai/InstructionGenerator.test.ts`
- 测试：`tests/game/workflow/AiInstructionSync.test.ts`

- [x] **步骤 1：写失败的规则一致性测试**

```ts
it('三个 AI 入口包含相同关键约束', async () => {
    const files = ['AGENTS.md', 'CLAUDE.md', '.cursor/rules/ProjectRules.mdc'];
    const contents = await Promise.all(files.map((path) => readText(path)));
    for (const content of contents) {
        expect(content).toContain('禁止 any');
        expect(content).toContain('4 个空格');
        expect(content).toContain('Excel 是唯一玩法内容来源');
        expect(content).toContain('只依赖公共端口');
    }
});
```

- [x] **步骤 2：确认失败**

执行：`npm test -- tests/game/workflow`

- [x] **步骤 3：实现单一规则源和生成器**

`SourceRules.md` 是唯一规则源。生成器读取规则源和目标清单，使用 LF 写入 Codex、Claude Code 和 Cursor 入口。命令文件列出必须阅读的文件、测试和校验命令，并要求提交遵循 Conventional Commits、先提交子模块再更新游戏仓库 gitlink。

- [x] **步骤 4：运行测试并提交**

```powershell
npm test -- tests/game/workflow
git -C cocos-game-framework-tools add src/ai tests/ai
git -C cocos-game-framework-tools commit -m "feat: generate AI instruction targets"
git add AGENTS.md CLAUDE.md .cursor .claude docs/ai tests/game/workflow
git commit -m "docs: add AI workflow"
```

---

### 任务 13：微信构建、纹理压缩与分包预算

**文件：**

- 新建：`configs/bundles/config-common.json`
- 新建：`configs/bundles/config-arpg.json`
- 新建：`configs/bundles/arpg-common.json`
- 新建：`configs/bundles/arpg-world.json`
- 新建：`configs/bundles/arpg-ui.json`
- 新建：`configs/bundles/arpg-stage-01.json`
- 新建：`tools/project/BuildWechat.ts`
- 修改：`package.json`
- 测试：`tests/game/build/WechatBudget.test.ts`

- [x] **步骤 1：写失败的 Bundle 策略测试**

```ts
it('所有首版 Bundle 都有加载阶段和体积预算', () => {
    const policies = loadBundlePolicies('configs/bundles');
    expect([...policies.keys()]).toEqual([
        'arpg-common',
        'arpg-stage-01',
        'arpg-ui',
        'arpg-world',
        'config-arpg',
        'config-common',
    ]);
});
```

- [x] **步骤 2：确认失败**

执行：`npm test -- tests/game/build/WechatBudget.test.ts`

- [x] **步骤 3：配置 Creator Bundle 与微信压缩**

在 Project Settings 中将目标目录标记为 Bundle。微信平台下除主包外使用“小游戏分包”压缩类型，并配置纹理压缩预设。业务脚本留在主包。

- [x] **步骤 4：实现构建脚本并验证预算**

`BuildWechat.ts` 从忽略的 `local/cocos-paths.json` 读取 Creator 路径，执行非调试微信构建，再调用 `verify:bundles`。主包超 3.6 MB 或分包超预算时失败。

```powershell
npm run build:wechat
```

- [x] **步骤 5：提交**

```powershell
git add configs/bundles tools/project package.json
git commit -m "build: add WeChat bundle configuration"
```

---

### 任务 14：编辑器、微信与真机验收

**文件：**

- 新建：`docs/qa/WechatAcceptance.md`
- 新建：`tools/project/CollectBuildReport.ts`
- 新建：`tests/game/build/AcceptanceReport.test.ts`
- 修改：`package.json`

**接口：** 生成包含构建、预算、三层通关和真机结果的验收记录。

- [ ] **步骤 1：写失败的验收报告测试**

```ts
it('缺少构建证据时验收失败', () => {
    const report = createAcceptanceReport({
        build: false,
        bundleBudget: true,
        gameplayThreeFloors: true,
        deviceChecks: true,
    });
    expect(report.ok).toBe(false);
    expect(report.missing).toEqual(['build']);
});
```

- [ ] **步骤 2：确认失败**

执行：`npm test -- tests/game/build/AcceptanceReport.test.ts`

- [ ] **步骤 3：运行自动验收门禁**

```powershell
npm run format
npm run verify
npm run config:export
npm run verify:all
```

预期：格式、类型、命名、架构、配置、测试、Creator 构建和 Bundle 预算全部通过。

- [ ] **步骤 4：执行真实运行验收**

在 Cocos Creator 3.8.8 中完成一整局三层地牢。在微信开发者工具验证冷启动、触控、前后台和 Bundle 加载。在低端 Android、主流 Android 和 iPhone 上各连续运行三局，检查内存、安全区和音频恢复。

- [ ] **步骤 5：记录证据并提交**

将 Creator 构建结果、微信包体、开发者工具结果和真机观察写入 `docs/qa/WechatAcceptance.md`。任何证据缺失都不得标记验收完成。

```powershell
git add docs/qa tools/project package.json
git commit -m "test: record WeChat acceptance evidence"
```
