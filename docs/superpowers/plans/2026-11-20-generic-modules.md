# 通用运行时模块实现计划

> **面向自动执行者：** 必须使用 `superpowers:subagent-driven-development`（推荐）或 `superpowers:executing-plans` 按任务逐项执行。

**目标：** 实现规格中定义的设置、生命周期、本地化、输入、音频、页面流、用户资产、规则、奖励、任务、引导和红点模块。

**架构：** 每个模块拆分生命周期类、公共端口、SPI 和内部服务。业务只依赖公共端口，不直接访问 `Repository`、`Registry` 等内部实现。测试位于游戏仓库，导入运行时公共入口。

**技术栈：** TypeScript 严格模式、Vitest、对象池、Excel 生成配置。

**规格：** `docs/superpowers/specs/2026-11-20-cocos-arpg-framework-design.md`

## 全局约束

- Cocos Creator 3.8.8 和微信小游戏。
- 禁止 `any`、`I/E/T` 前缀和 Tab。
- 使用 4 个空格缩进。
- 预期业务失败返回 `OperationResult`。
- 长异步任务接受 `CancelToken`。
- 模块事件只广播事实，命令通过公共端口执行。
- 所有状态变更必须可由测试复现。
- 资源、监听器和异步任务必须支持确定性释放。
- 提交使用 Conventional Commits，格式为 `type(scope): subject`；公共入口和跨模块变更可使用对应模块 scope。

---

### 任务 1：设置模块

**文件：**

- 新建：`cocos-game-framework-runtime/modules/settings/SettingsModule.ts`
- 新建：`cocos-game-framework-runtime/modules/settings/SettingsService.ts`
- 新建：`cocos-game-framework-runtime/modules/settings/SettingsRegistry.ts`
- 新建：`cocos-game-framework-runtime/modules/settings/SettingsToken.ts`
- 新建：`cocos-game-framework-runtime/modules/settings/index.ts`
- 测试：`game-arpg/tests/runtime/modules/settings/SettingsService.test.ts`

**接口：** `SettingToken<T>`，`SettingsService.get/set/observe`，事件 `settings:changed`。

- [x] **步骤 1：写失败校验测试**

```ts
const volume = new SettingToken<number>('audio.master', 0.8, {
    validate: (value) => value >= 0 && value <= 1,
});

it('拒绝非法设置且不修改内存值', async () => {
    const service = createSettingsService();
    service.registry.register(volume);
    const result = await service.set(volume, 2);
    expect(result.ok).toBe(false);
    expect(service.get(volume)).toBe(0.8);
});
```

- [x] **步骤 2：确认失败**

执行：`npm test -- tests/runtime/modules/settings/SettingsService.test.ts`

- [x] **步骤 3：实现类型化设置注册与提交**

拒绝重复键和非法值。先写入存储，成功后再更新内存并通知观察者。对外只暴露只读查询，不返回内部 Map。

- [x] **步骤 4：运行测试**

执行：`npm test -- tests/runtime/modules/settings`

预期：默认值、校验、写入回滚、观察者和重复注册测试通过。

- [x] **步骤 5：提交**

```powershell
git -C cocos-game-framework-runtime add modules/settings
git -C cocos-game-framework-runtime commit -m "feat: add settings module"
git add assets/scripts/framework tests/runtime/modules/settings
git commit -m "test: cover settings module"
```

---

### 任务 2：应用生命周期模块

**文件：**

- 新建：`cocos-game-framework-runtime/modules/app-lifecycle/AppLifecycleModule.ts`
- 新建：`cocos-game-framework-runtime/modules/app-lifecycle/AppLifecycleService.ts`
- 新建：`cocos-game-framework-runtime/modules/app-lifecycle/AppLifecycleState.ts`
- 新建：`cocos-game-framework-runtime/modules/app-lifecycle/PauseToken.ts`
- 新建：`cocos-game-framework-runtime/modules/app-lifecycle/index.ts`
- 测试：`game-arpg/tests/runtime/modules/app-lifecycle/AppLifecycleService.test.ts`

**接口：** `acquirePause(reason)`、`enterBackground`、`enterForeground`、`transition`。

- [x] **步骤 1：写失败的暂停栈测试**

```ts
it('只有全部暂停令牌释放后才恢复', () => {
    const service = createAppLifecycle();
    const modal = service.acquirePause('modal');
    const guide = service.acquirePause('guide');
    modal.dispose();
    expect(service.isPaused()).toBe(true);
    guide.dispose();
    expect(service.isPaused()).toBe(false);
});
```

- [x] **步骤 2：确认失败**

执行：`npm test -- tests/runtime/modules/app-lifecycle`

- [x] **步骤 3：实现状态机和暂停令牌**

状态流转为 `Boot/Loading/Running/Paused/Background/Shutdown`。令牌释放幂等，非法状态转换返回失败结果。后台切换只广播一次事件。

- [x] **步骤 4：运行测试**

执行：`npm test -- tests/runtime/modules/app-lifecycle`

- [x] **步骤 5：提交**

```powershell
git -C cocos-game-framework-runtime add modules/app-lifecycle
git -C cocos-game-framework-runtime commit -m "feat: add app lifecycle"
git add assets/scripts/framework tests/runtime/modules/app-lifecycle
git commit -m "test: cover app lifecycle"
```

---

### 任务 3：本地化模块

**文件：**

- 新建：`cocos-game-framework-runtime/modules/localization/LocalizationModule.ts`
- 新建：`cocos-game-framework-runtime/modules/localization/LocalizationService.ts`
- 新建：`cocos-game-framework-runtime/modules/localization/LocaleRegistry.ts`
- 新建：`cocos-game-framework-runtime/modules/localization/MessageFormatter.ts`
- 新建：`cocos-game-framework-runtime/modules/localization/LocalizationProvider.ts`
- 新建：`cocos-game-framework-runtime/modules/localization/index.ts`
- 测试：`game-arpg/tests/runtime/modules/localization/LocalizationService.test.ts`

**接口：** `translate`、`setLocale`、`observe`，SPI `LocalizationProvider`。

- [x] **步骤 1：写失败的回退与插值测试**

```ts
it('从 en-US 回退到 zh-CN 并替换参数', () => {
    const service = createLocalization({
        'zh-CN': { 'battle.score': '得分 {score}' },
        'en-US': {},
    });
    service.setLocale('en-US');
    expect(service.translate('battle.score', { score: 12 })).toBe('得分 12');
});
```

- [x] **步骤 2：确认失败**

执行：`npm test -- tests/runtime/modules/localization`

- [x] **步骤 3：实现回退链与安全格式化**

按配置回退语言查找文本。参数替换单次解析，禁止 `eval`，缺失参数返回诊断。语言切换后通知观察者并返回可释放订阅。

- [x] **步骤 4：运行测试**

执行：`npm test -- tests/runtime/modules/localization`

- [x] **步骤 5：提交**

```powershell
git -C cocos-game-framework-runtime add modules/localization
git -C cocos-game-framework-runtime commit -m "feat: add localization"
git add assets/scripts/framework tests/runtime/modules/localization
git commit -m "test: cover localization"
```

---

### 任务 4：输入模块

**文件：**

- 新建：`cocos-game-framework-runtime/modules/input/InputModule.ts`
- 新建：`cocos-game-framework-runtime/modules/input/InputService.ts`
- 新建：`cocos-game-framework-runtime/modules/input/InputContextStack.ts`
- 新建：`cocos-game-framework-runtime/modules/input/InputSnapshot.ts`
- 新建：`cocos-game-framework-runtime/modules/input/InputSource.ts`
- 新建：`cocos-game-framework-runtime/modules/input/index.ts`
- 测试：`game-arpg/tests/runtime/modules/input/InputService.test.ts`

**接口：** `pushContext`、`acquireBlock`、`getSnapshot`，只读 `InputSnapshot`。

- [x] **步骤 1：写失败的上下文优先级测试**

```ts
it('弹窗上下文阻塞游戏移动输入', () => {
    const service = createInputService();
    const gameplay = service.pushContext('gameplay', 10);
    const modal = service.pushContext('modal', 100);
    service.setActionValue('move.x', 0.7);
    service.setActionValue('move.y', -0.2);
    expect(service.getSnapshot().actions.get('move')).toEqual({ x: 0, y: 0 });
    modal.dispose();
    expect(service.getSnapshot().actions.get('move')).toEqual({ x: 0.7, y: -0.2 });
    gameplay.dispose();
});
```

- [x] **步骤 2：确认失败**

执行：`npm test -- tests/runtime/modules/input`

- [x] **步骤 3：实现快照和上下文栈**

每个逻辑帧只生成一次不可变快照。输入回调只写待处理状态，不直接修改当前快照。上下文和阻塞令牌释放幂等。

- [x] **步骤 4：运行测试**

执行：`npm test -- tests/runtime/modules/input`

- [x] **步骤 5：提交**

```powershell
git -C cocos-game-framework-runtime add modules/input
git -C cocos-game-framework-runtime commit -m "feat: add input module"
git add assets/scripts/framework tests/runtime/modules/input
git commit -m "test: cover input module"
```

---

### 任务 5：音频模块

**文件：**

- 新建：`cocos-game-framework-runtime/modules/audio/AudioModule.ts`
- 新建：`cocos-game-framework-runtime/modules/audio/AudioService.ts`
- 新建：`cocos-game-framework-runtime/modules/audio/AudioBus.ts`
- 新建：`cocos-game-framework-runtime/modules/audio/AudioHandle.ts`
- 新建：`cocos-game-framework-runtime/modules/audio/AudioBackend.ts`
- 新建：`cocos-game-framework-runtime/modules/audio/index.ts`
- 测试：`game-arpg/tests/runtime/modules/audio/AudioService.test.ts`

**接口：** `play`、`stop`、`pauseAll`、`resumeAll`，SPI `AudioBackend`。

- [x] **步骤 1：写失败的并发上限测试**

```ts
it('超过并发上限时拒绝播放', async () => {
    const service = createAudioService(new MemoryAudioBackend());
    service.configureCue('hit', { maxConcurrent: 1, volumeGroup: 'sfx' });
    expect((await service.play('hit')).ok).toBe(true);
    expect((await service.play('hit')).ok).toBe(false);
});
```

- [x] **步骤 2：确认失败**

执行：`npm test -- tests/runtime/modules/audio`

- [x] **步骤 3：实现总线、播放句柄和后端边界**

音量与设置模块同步。后端只接收播放、停止、暂停和音量请求。微信和 Creator API 不进入该模块。

- [x] **步骤 4：运行测试**

执行：`npm test -- tests/runtime/modules/audio`

- [x] **步骤 5：提交**

```powershell
git -C cocos-game-framework-runtime add modules/audio
git -C cocos-game-framework-runtime commit -m "feat: add audio module"
git add assets/scripts/framework tests/runtime/modules/audio
git commit -m "test: cover audio module"
```

---

### 任务 6：页面流模块

**文件：**

- 新建：`cocos-game-framework-runtime/modules/ui-flow/UIFlowModule.ts`
- 新建：`cocos-game-framework-runtime/modules/ui-flow/NavigationService.ts`
- 新建：`cocos-game-framework-runtime/modules/ui-flow/NotificationService.ts`
- 新建：`cocos-game-framework-runtime/modules/ui-flow/ScreenRouter.ts`
- 新建：`cocos-game-framework-runtime/modules/ui-flow/ModalStack.ts`
- 新建：`cocos-game-framework-runtime/modules/ui-flow/UiRoute.ts`
- 新建：`cocos-game-framework-runtime/modules/ui-flow/index.ts`
- 测试：`game-arpg/tests/runtime/modules/ui-flow/NavigationService.test.ts`

**接口：** `NavigationService.push/replace/back/openModal/closeModal`、`NotificationService.toast`。

- [x] **步骤 1：写失败的串行导航测试**

```ts
it('串行完成页面跳转并正确返回', async () => {
    const navigation = createNavigation();
    const token = new CancelSource().token;
    await Promise.all([
        navigation.push('MainMenu', undefined, token),
        navigation.push('Inventory', undefined, token),
    ]);
    expect(navigation.getScreenStack()).toEqual(['MainMenu', 'Inventory']);
    await navigation.back();
    expect(navigation.getScreenStack()).toEqual(['MainMenu']);
});
```

- [x] **步骤 2：确认失败**

执行：`npm test -- tests/runtime/modules/ui-flow`

- [x] **步骤 3：实现路由队列与弹窗栈**

页面跳转 FIFO 串行执行，拒绝未知路由和禁止重复的页面。弹窗持有输入阻塞令牌，关闭后恢复焦点。`UiRoute` 保存 Bundle 和预制体 ID，不保存节点路径。

- [x] **步骤 4：运行测试**

执行：`npm test -- tests/runtime/modules/ui-flow`

- [x] **步骤 5：提交**

```powershell
git -C cocos-game-framework-runtime add modules/ui-flow
git -C cocos-game-framework-runtime commit -m "feat: add ui flow"
git add assets/scripts/framework tests/runtime/modules/ui-flow
git commit -m "test: cover ui flow"
```

---

### 任务 7：用户资产身份与查询

**文件：**

- 新建：`cocos-game-framework-runtime/modules/user-asset/AssetKey.ts`
- 新建：`cocos-game-framework-runtime/modules/user-asset/AssetCode.ts`
- 新建：`cocos-game-framework-runtime/modules/user-asset/AssetCodeLayout.ts`
- 新建：`cocos-game-framework-runtime/modules/user-asset/AssetCodeCodec.ts`
- 新建：`cocos-game-framework-runtime/modules/user-asset/AssetDefinitionRegistry.ts`
- 新建：`cocos-game-framework-runtime/modules/user-asset/AssetQueryService.ts`
- 新建：`cocos-game-framework-runtime/modules/user-asset/index.ts`
- 测试：`game-arpg/tests/runtime/modules/user-asset/AssetCodeCodec.test.ts`
- 测试：`game-arpg/tests/runtime/modules/user-asset/AssetDefinitionRegistry.test.ts`

**接口：** `AssetCodeCodec.pack/unpack/validate`、`AssetQueryService.getDefinition/getInstance/getOwnedInstances`。

- [x] **步骤 1：写失败的无符号位域测试**

```ts
it('版本 1 的 AssetCode 可往返编解码', () => {
    const codec = new AssetCodeCodec(AssetCodeLayout.Version1);
    const code = codec.pack({ layoutVersion: 1, domain: 2, kind: 10, serial: 0x0123 });
    expect(code).toBe(0x12280123);
    expect(codec.unpack(code)).toEqual({
        layoutVersion: 1,
        domain: 2,
        kind: 10,
        serial: 0x0123,
    });
});
```

- [x] **步骤 2：确认失败**

执行：`npm test -- tests/runtime/modules/user-asset/AssetCodeCodec.test.ts`

- [x] **步骤 3：实现编解码与只读索引**

所有位运算使用 `>>>` 和最终 `>>> 0`。拒绝越界字段和未知布局。注册表建立 `Map<AssetCode, AssetDefinition>`、`Map<AssetKey, AssetCode>` 与分类索引。

- [x] **步骤 4：运行测试**

执行：`npm test -- tests/runtime/modules/user-asset`

- [x] **步骤 5：提交**

```powershell
git -C cocos-game-framework-runtime add modules/user-asset
git -C cocos-game-framework-runtime commit -m "feat: add asset identity"
git add assets/scripts/framework tests/runtime/modules/user-asset
git commit -m "test: cover asset identity"
```

---

### 任务 8：用户资产容器与实例

**文件：**

- 新建：`cocos-game-framework-runtime/modules/user-asset/AssetInstance.ts`
- 新建：`cocos-game-framework-runtime/modules/user-asset/AssetInstanceRepository.ts`
- 新建：`cocos-game-framework-runtime/modules/user-asset/AssetContainer.ts`
- 新建：`cocos-game-framework-runtime/modules/user-asset/AssetContainerService.ts`
- 新建：`cocos-game-framework-runtime/modules/user-asset/AssetPolicyRegistry.ts`
- 测试：`game-arpg/tests/runtime/modules/user-asset/AssetContainerService.test.ts`

**接口：** `add/remove/move/split/merge/lock`、`getInstance`。

- [x] **步骤 1：写失败的拆分合并测试**

```ts
it('拆分后合并保持总数量不变', async () => {
    const service = createContainerService();
    await service.add('bag', 'currency.gold', 10);
    await service.split('bag', 'currency.gold', 4);
    expect(service.count('bag', 'currency.gold')).toBe(6);
    await service.merge('bag', 'currency.gold');
    expect(service.count('bag', 'currency.gold')).toBe(10);
});
```

- [x] **步骤 2：确认失败**

执行：`npm test -- tests/runtime/modules/user-asset`

- [x] **步骤 3：实现配置化容器策略**

容量、堆叠、合并和容器准入通过 `AssetPolicyRegistry` 解析，禁止按 ARPG 资产名硬编码。唯一资产使用不透明实例 ID。

- [x] **步骤 4：运行测试**

执行：`npm test -- tests/runtime/modules/user-asset`

- [x] **步骤 5：提交**

```powershell
git -C cocos-game-framework-runtime add modules/user-asset
git -C cocos-game-framework-runtime commit -m "feat: add asset containers"
git add assets/scripts/framework tests/runtime/modules/user-asset
git commit -m "test: cover asset containers"
```

---

### 任务 9：用户资产事务与紧凑存档

**文件：**

- 新建：`cocos-game-framework-runtime/modules/user-asset/AssetOperation.ts`
- 新建：`cocos-game-framework-runtime/modules/user-asset/AssetTransaction.ts`
- 新建：`cocos-game-framework-runtime/modules/user-asset/AssetSaveCodec.ts`
- 新建：`cocos-game-framework-runtime/modules/user-asset/UserAssetModule.ts`
- 测试：`game-arpg/tests/runtime/modules/user-asset/AssetTransaction.test.ts`
- 测试：`game-arpg/tests/runtime/modules/user-asset/AssetSaveCodec.test.ts`

**接口：** `AssetTransaction.prepare/commit/rollback`、`AssetSaveCodec.encode/decode`。

- [x] **步骤 1：写失败的回滚测试**

```ts
it('任一步失败时回滚全部资产变更', async () => {
    const assets = createUserAssets({ gold: 10, potion: 2 });
    const transaction = assets.begin('reward-1');
    transaction.remove('bag', 'currency.gold', 5);
    transaction.remove('bag', 'item.potion', 3);
    const result = await transaction.commit();
    expect(result.ok).toBe(false);
    expect(assets.count('bag', 'currency.gold')).toBe(10);
    expect(assets.count('bag', 'item.potion')).toBe(2);
});
```

- [x] **步骤 2：确认失败**

执行：`npm test -- tests/runtime/modules/user-asset/AssetTransaction.test.ts`

- [x] **步骤 3：实现事务和二进制存档**

先准备全部读写操作，再统一提交。失败时逆序回滚。幂等键只在提交成功后记录。存档使用整数编码、varint 和 Base64URL，不保存 `"0x..."` 字符串。

- [x] **步骤 4：运行测试**

执行：`npm test -- tests/runtime/modules/user-asset`

- [x] **步骤 5：提交**

```powershell
git -C cocos-game-framework-runtime add modules/user-asset
git -C cocos-game-framework-runtime commit -m "feat: add asset transactions"
git add assets/scripts/framework tests/runtime/modules/user-asset
git commit -m "test: cover asset transactions"
```

---

### 任务 10：规则模块

**文件：**

- 新建：`cocos-game-framework-runtime/modules/rules/RulesModule.ts`
- 新建：`cocos-game-framework-runtime/modules/rules/RuleService.ts`
- 新建：`cocos-game-framework-runtime/modules/rules/ConditionProvider.ts`
- 新建：`cocos-game-framework-runtime/modules/rules/ConditionRegistry.ts`
- 新建：`cocos-game-framework-runtime/modules/rules/ConditionEvaluator.ts`
- 新建：`cocos-game-framework-runtime/modules/rules/index.ts`
- 测试：`game-arpg/tests/runtime/modules/rules/RuleService.test.ts`

**接口：** `RuleService.evaluate/observe/invalidate`、SPI `ConditionProvider`。

- [x] **步骤 1：写失败的组合条件测试**

```ts
it('正确计算 all、any 和 not', () => {
    const rules = createRules({
        levelAtLeastTen: { type: 'compare', provider: 'player.level', operator: 'gte', value: 10 },
    });
    expect(rules.evaluate('levelAtLeastTen')).toBe(true);
    expect(rules.evaluate('not(levelAtLeastTen)')).toBe(false);
});
```

- [x] **步骤 2：确认失败**

执行：`npm test -- tests/runtime/modules/rules`

- [x] **步骤 3：实现条件图**

加载时校验引用和循环。组合节点确定短接，缓存按 revision 失效。缺失提供者和类型错误返回诊断。

- [x] **步骤 4：运行测试**

执行：`npm test -- tests/runtime/modules/rules`

- [x] **步骤 5：提交**

```powershell
git -C cocos-game-framework-runtime add modules/rules
git -C cocos-game-framework-runtime commit -m "feat: add rules module"
git add assets/scripts/framework tests/runtime/modules/rules
git commit -m "test: cover rules module"
```

---

### 任务 11：奖励模块

**文件：**

- 新建：`cocos-game-framework-runtime/modules/reward/RewardModule.ts`
- 新建：`cocos-game-framework-runtime/modules/reward/RewardService.ts`
- 新建：`cocos-game-framework-runtime/modules/reward/RewardResolver.ts`
- 新建：`cocos-game-framework-runtime/modules/reward/RewardTransaction.ts`
- 新建：`cocos-game-framework-runtime/modules/reward/RewardHandler.ts`
- 新建：`cocos-game-framework-runtime/modules/reward/RewardHandlerRegistry.ts`
- 测试：`game-arpg/tests/runtime/modules/reward/RewardService.test.ts`

**接口：** `RewardService.grant`、SPI `RewardHandler`，事件 `reward:granted/reward:failed`。

- [x] **步骤 1：写失败的事务回滚测试**

```ts
it('后续处理器失败时回滚已成功奖励', async () => {
    const state = { gold: 0 };
    const reward = createRewardService([new TestGoldHandler(state), new FailingItemHandler()]);
    const result = await reward.grant({
        idempotencyKey: 'quest-1',
        rewards: [
            { kind: 'gold', amount: 10 },
            { kind: 'item', id: 'potion', amount: 1 },
        ],
    });
    expect(result.ok).toBe(false);
    expect(state.gold).toBe(0);
});
```

- [x] **步骤 2：确认失败**

执行：`npm test -- tests/runtime/modules/reward`

- [x] **步骤 3：实现准备、提交和逆序回滚**

先解析奖励，再准备所有处理器；全部准备成功后按顺序提交，任一失败逆序回滚。幂等键只能在成功后缓存。

- [x] **步骤 4：运行测试**

执行：`npm test -- tests/runtime/modules/reward`

- [x] **步骤 5：提交**

```powershell
git -C cocos-game-framework-runtime add modules/reward
git -C cocos-game-framework-runtime commit -m "feat: add reward module"
git add assets/scripts/framework tests/runtime/modules/reward
git commit -m "test: cover reward module"
```

---

### 任务 12：任务模块

**文件：**

- 新建：`cocos-game-framework-runtime/modules/quest/QuestModule.ts`
- 新建：`cocos-game-framework-runtime/modules/quest/QuestService.ts`
- 新建：`cocos-game-framework-runtime/modules/quest/QuestRepository.ts`
- 新建：`cocos-game-framework-runtime/modules/quest/QuestState.ts`
- 新建：`cocos-game-framework-runtime/modules/quest/index.ts`
- 测试：`game-arpg/tests/runtime/modules/quest/QuestService.test.ts`

**接口：** `activate/advanceObjective/claimReward/getState`。

- [x] **步骤 1：写失败的顺序目标测试**

```ts
it('顺序任务必须完成全部目标', async () => {
    const quests = createQuestService({
        main: {
            objectives: [
                { id: 'kill', event: 'entity:died', count: 2 },
                { id: 'boss', event: 'boss:defeated', count: 1 },
            ],
        },
    });
    await quests.activate('main');
    await quests.advanceObjective('kill', 2);
    expect(quests.getState('main')).toBe(QuestState.Active);
});
```

- [x] **步骤 2：确认失败**

执行：`npm test -- tests/runtime/modules/quest`

- [x] **步骤 3：实现任务状态和目标推进**

状态为 `Inactive/Active/Completed/Rewarded`。顺序任务忽略前置未完成目标，奖励领取使用任务 ID 作为幂等键。

- [x] **步骤 4：运行测试**

执行：`npm test -- tests/runtime/modules/quest`

- [x] **步骤 5：提交**

```powershell
git -C cocos-game-framework-runtime add modules/quest
git -C cocos-game-framework-runtime commit -m "feat: add quest module"
git add assets/scripts/framework tests/runtime/modules/quest
git commit -m "test: cover quest module"
```

---

### 任务 13：引导模块

**文件：**

- 新建：`cocos-game-framework-runtime/modules/guide/GuideModule.ts`
- 新建：`cocos-game-framework-runtime/modules/guide/GuideService.ts`
- 新建：`cocos-game-framework-runtime/modules/guide/GuideStepRunner.ts`
- 新建：`cocos-game-framework-runtime/modules/guide/GuidePresenter.ts`
- 新建：`cocos-game-framework-runtime/modules/guide/index.ts`
- 测试：`game-arpg/tests/runtime/modules/guide/GuideService.test.ts`

**接口：** `start/advance/skip/replay/getState`、SPI `GuidePresenter`。

- [x] **步骤 1：写失败的输入阻塞测试**

```ts
it('引导结束或跳过后恢复输入', () => {
    const input = createInputService();
    const guide = createGuideService({ steps: ['move', 'attack'], input });
    guide.start('new-player');
    expect(input.isBlocked('gameplay')).toBe(true);
    guide.advance('move');
    expect(input.isBlocked('gameplay')).toBe(true);
    guide.skip();
    expect(input.isBlocked('gameplay')).toBe(false);
});
```

- [x] **步骤 2：确认失败**

执行：`npm test -- tests/runtime/modules/guide`

- [x] **步骤 3：实现步骤运行器**

步骤等待条件或输入信号。输入阻塞令牌只获取和释放一次。表现层通过稳定 `UiKey` 工作，不能直接修改引导状态。

- [x] **步骤 4：运行测试**

执行：`npm test -- tests/runtime/modules/guide`

- [x] **步骤 5：提交**

```powershell
git -C cocos-game-framework-runtime add modules/guide
git -C cocos-game-framework-runtime commit -m "feat: add guide module"
git add assets/scripts/framework tests/runtime/modules/guide
git commit -m "test: cover guide module"
```

---

### 任务 14：红点模块

**文件：**

- 新建：`cocos-game-framework-runtime/modules/reddot/RedDotModule.ts`
- 新建：`cocos-game-framework-runtime/modules/reddot/RedDotService.ts`
- 新建：`cocos-game-framework-runtime/modules/reddot/RedDotGraph.ts`
- 新建：`cocos-game-framework-runtime/modules/reddot/RedDotState.ts`
- 新建：`cocos-game-framework-runtime/modules/reddot/RedDotBinding.ts`
- 新建：`cocos-game-framework-runtime/modules/reddot/index.ts`
- 测试：`game-arpg/tests/runtime/modules/reddot/RedDotService.test.ts`

**接口：** `bind/unbind/markRead/refresh`，事件 `reddot:changed`。

- [x] **步骤 1：写失败的聚合测试**

```ts
it('子节点计数聚合到父节点并可标记已读', () => {
    const redDots = createRedDotService([
        { id: 'assets', parentId: null, mode: 'count', aggregation: 'sum' },
        { id: 'assets.weapons', parentId: 'assets', mode: 'count', aggregation: 'sum' },
    ]);
    redDots.setCount('assets.weapons', 3);
    expect(redDots.get('assets')).toEqual({ mode: 'count', count: 3, isNew: true });
    redDots.markRead('assets');
    expect(redDots.get('assets')).toEqual({ mode: 'count', count: 3, isNew: false });
});
```

- [x] **步骤 2：确认失败**

执行：`npm test -- tests/runtime/modules/reddot`

- [x] **步骤 3：实现红点图与批量刷新**

安装时检测父节点循环。节点变化只更新祖先，并在逻辑帧末批量广播。绑定对象可释放，不永久持有 Creator 节点。

- [x] **步骤 4：运行测试**

执行：`npm test -- tests/runtime/modules/reddot`

- [x] **步骤 5：提交**

```powershell
git -C cocos-game-framework-runtime add modules/reddot
git -C cocos-game-framework-runtime commit -m "feat: add red dot module"
git add assets/scripts/framework tests/runtime/modules/reddot
git commit -m "test: cover red dot module"
```

---

### 任务 15：公共模块入口与总验收

**文件：**

- 修改：`cocos-game-framework-runtime/public/index.ts`
- 修改：`game-arpg/import-map.json`
- 修改：`game-arpg/package.json`
- 测试：`game-arpg/tests/runtime/public/ModulePublicExports.test.ts`

**接口：** `@framework/settings`、`@framework/app-lifecycle`、`@framework/localization`、`@framework/input`、`@framework/audio`、`@framework/ui-flow`、`@framework/user-asset`、`@framework/rules`、`@framework/reward`、`@framework/quest`、`@framework/guide`、`@framework/reddot`。

- [x] **步骤 1：写失败的模块导出测试**

```ts
import { installSettings } from '@framework/settings';
import { installUiFlow } from '@framework/ui-flow';
import { installUserAsset } from '@framework/user-asset';
import { installReward } from '@framework/reward';

it('只导出模块安装入口和公共契约', () => {
    expect(installSettings).toBeTypeOf('function');
    expect(installUiFlow).toBeTypeOf('function');
    expect(installUserAsset).toBeTypeOf('function');
    expect(installReward).toBeTypeOf('function');
});
```

- [x] **步骤 2：确认失败**

执行：`npm test -- tests/runtime/public/ModulePublicExports.test.ts`

- [x] **步骤 3：建立显式公共入口和别名**

只导出接口、Token、结果类型和 `installXxx` 工厂。禁止从模块根导出内部仓库、编解码器和注册表。Creator import map 与 Vitest 别名保持一致。

- [x] **步骤 4：运行完整模块验证**

```powershell
npm run format
npm run verify
```

- [x] **步骤 5：提交**

```powershell
git -C cocos-game-framework-runtime add modules public
git -C cocos-game-framework-runtime commit -m "feat: expose generic modules"
git add assets/scripts/framework import-map.json package.json tests/runtime
git commit -m "test: verify generic module public surfaces"
```
