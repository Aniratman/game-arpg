# 配表与校验工具链实现计划

> **面向自动执行者：** 必须使用 `superpowers:subagent-driven-development`（推荐）或 `superpowers:executing-plans` 按任务逐项执行。

**目标：** 建立可复用的 Excel 导表、资产编号分配、命名/架构检查和 Bundle 预算工具链。

**架构：** 工具链位于 `cocos-game-framework-tools`，项目 Excel 与 Schema 位于游戏仓库。工具按文件夹命名空间发现配置，以 Zod 校验 Schema、用 ExcelJS 读取内容，并生成确定性 JSON、类型和清单。

**技术栈：** Node.js、TypeScript 严格模式、ExcelJS、Zod、Prettier API、Vitest。

**规格：** `docs/superpowers/specs/2026-11-20-cocos-arpg-framework-design.md`

## 全局约束

- Cocos Creator 3.8.8 和微信小游戏。
- 禁止 `any`、`I/E/T` 前缀和 Tab。
- 使用 4 个空格缩进。
- Excel 是玩法内容的唯一来源。
- 导表结果必须确定、可复现。
- 工具依赖不得进入游戏运行时。
- 资产编号必须有永久映射，不能按行号或哈希生成。
- 命令行必须可供 Codex、Claude Code 和 CI 非交互执行。
- 提交使用 Conventional Commits，并由工具链校验 type、可选 scope 和 subject。

---

### 任务 1：工具仓库与命名空间解析

**文件：**

- 新建：`cocos-game-framework-tools/package.json`
- 新建：`cocos-game-framework-tools/tsconfig.json`
- 新建：`cocos-game-framework-tools/vitest.config.ts`
- 新建：`cocos-game-framework-tools/.prettierrc.json`
- 新建：`cocos-game-framework-tools/.editorconfig`
- 新建：`cocos-game-framework-tools/src/config/discover/TableNamespace.ts`
- 新建：`cocos-game-framework-tools/src/cli/index.ts`
- 测试：`cocos-game-framework-tools/tests/config/TableNamespace.test.ts`

**接口：** `parseTableNamespace(relativePath, sheetName): TableNamespace`。

- [x] **步骤 1：写失败的命名空间测试**

```ts
it('从文件夹和 Sheet 生成稳定表键', () => {
    expect(parseTableNamespace('arpg/combat/Skill.xlsx', 'Skill')).toEqual({
        namespace: 'arpg.combat',
        sheetName: 'Skill',
        tableKey: 'arpg.combat.Skill',
        sourcePath: 'arpg/combat/Skill.xlsx',
        outputPath: 'arpg/combat/Skill.json',
    });
});
```

- [x] **步骤 2：确认失败**

执行：`npm test -- tests/config/TableNamespace.test.ts`

- [x] **步骤 3：初始化工具工程**

初始化 Git 仓库并安装 `typescript`、`tsx`、`vitest`、`exceljs`、`zod`、`prettier`、`@types/node`。实现路径分隔符归一化，拒绝 `..` 和空命名空间，保留 Sheet 大驼峰。

- [x] **步骤 4：运行测试并提交工具仓库**

```powershell
npm test -- tests/config/TableNamespace.test.ts
npm run verify
git init -b main cocos-game-framework-tools
git -C cocos-game-framework-tools add .
git -C cocos-game-framework-tools commit -m "feat: initialize toolchain"
```

- [x] **步骤 5：挂载工具链子模块**

```powershell
git -c protocol.file.allow=always submodule add ../cocos-game-framework-tools tools/framework
git add .gitmodules tools/framework
git commit -m "chore: mount framework toolchain"
```

---

### 任务 2：文件夹发现与 Bundle 映射

**文件：**

- 新建：`cocos-game-framework-tools/src/config/discover/BundleMap.ts`
- 新建：`cocos-game-framework-tools/src/config/discover/ConfigDiscovery.ts`
- 新建：`cocos-game-framework-tools/src/config/discover/TableSetManifest.ts`
- 测试：`cocos-game-framework-tools/tests/config/ConfigDiscovery.test.ts`

**接口：** `ConfigDiscovery.discover(root)`、`BundleMap.resolve(namespace)`。

- [x] **步骤 1：写失败的路径映射测试**

```ts
it('arpg 文件夹优先映射到 config-arpg', () => {
    const map = new BundleMap({
        rules: [
            { match: 'shared/**', bundle: 'config-common', phase: 'boot' },
            { match: 'arpg/**', bundle: 'config-arpg', phase: 'run' },
        ],
    });
    expect(map.resolve('arpg/combat')).toEqual({ bundle: 'config-arpg', phase: 'run' });
});
```

- [x] **步骤 2：确认失败**

执行：`npm test -- tests/config/ConfigDiscovery.test.ts`

- [x] **步骤 3：实现确定性目录遍历**

按 ordinal 顺序遍历目录，忽略隐藏目录、`~$`、`schema` 和 `identity`。解析可选 `TableSet.json`，按路径具体度再按声明顺序应用规则。拒绝重复清单和无匹配 Bundle。

- [x] **步骤 4：运行测试**

执行：`npm test -- tests/config`

- [x] **步骤 5：提交**

```powershell
git -C cocos-game-framework-tools add src/config/discover tests/config
git -C cocos-game-framework-tools commit -m "feat: discover configuration folders"
```

---

### 任务 3：Excel 表头和行读取

**文件：**

- 新建：`cocos-game-framework-tools/src/config/excel/WorkbookReader.ts`
- 新建：`cocos-game-framework-tools/src/config/excel/WorkbookRows.ts`
- 新建：`cocos-game-framework-tools/tests/support/WorkbookFixture.ts`
- 测试：`cocos-game-framework-tools/tests/config/WorkbookReader.test.ts`

**接口：** `WorkbookReader.read(path)`，返回 Sheet 的字段名、类型名、注释和数据行。

- [x] **步骤 1：写失败的工作簿读取测试**

```ts
it('读取前三行定义和后续数据', async () => {
    const path = await createWorkbookFixture({
        Skill: [
            ['id', 'damageRatio'],
            ['string', 'number'],
            ['技能 ID', '伤害倍率'],
            ['slash', 1.2],
        ],
    });
    const sheets = await new WorkbookReader().read(path);
    expect(sheets[0]?.rows).toEqual([{ id: 'slash', damageRatio: 1.2 }]);
});
```

- [x] **步骤 2：确认失败**

执行：`npm test -- tests/config/WorkbookReader.test.ts`

- [x] **步骤 3：实现 ExcelJS 读取**

拒绝空 Sheet、重复字段、表头长度不一致和数据前置。忽略完整空行，保留 Excel 行号用于诊断。此阶段不做类型转换。

- [x] **步骤 4：运行测试**

执行：`npm test -- tests/config/WorkbookReader.test.ts`

- [x] **步骤 5：提交**

```powershell
git -C cocos-game-framework-tools add src/config/excel tests/config/WorkbookReader.test.ts tests/support
git -C cocos-game-framework-tools commit -m "feat: read Excel workbooks"
```

---

### 任务 4：Schema 和类型化单元格转换

**文件：**

- 新建：`cocos-game-framework-tools/src/config/schema/TableSchema.ts`
- 新建：`cocos-game-framework-tools/src/config/schema/FieldSchema.ts`
- 新建：`cocos-game-framework-tools/src/config/validate/CellConverter.ts`
- 新建：`cocos-game-framework-tools/src/config/validate/RowValidator.ts`
- 测试：`cocos-game-framework-tools/tests/config/CellConverter.test.ts`

**接口：** `CellConverter.convert`、`RowValidator.validate`。

- [x] **步骤 1：写失败的类型转换测试**

```ts
it('转换 bool、int 数组并拒绝非法整数', () => {
    const converter = new CellConverter();
    expect(converter.convert({ type: 'bool' }, 'TRUE')).toEqual({ ok: true, value: true });
    expect(converter.convert({ type: 'int[]' }, '1,2,3')).toEqual({ ok: true, value: [1, 2, 3] });
    expect(converter.convert({ type: 'int' }, 'oops').ok).toBe(false);
});
```

- [x] **步骤 2：确认失败**

执行：`npm test -- tests/config/CellConverter.test.ts`

- [x] **步骤 3：实现字段类型**

支持 `int`、`number`、`string`、`bool`、`enum`、`string[]`、`int[]`、`ref` 和 `asset`。拒绝 NaN、Infinity、空必填值和非法数组。第二行类型必须与 Schema 一致。

- [x] **步骤 4：运行测试**

执行：`npm test -- tests/config`

- [x] **步骤 5：提交**

```powershell
git -C cocos-game-framework-tools add src/config/schema src/config/validate tests/config
git -C cocos-game-framework-tools commit -m "feat: validate typed cells"
```

---

### 任务 5：主键与跨文件夹引用

**文件：**

- 新建：`cocos-game-framework-tools/src/config/validate/TableIndex.ts`
- 新建：`cocos-game-framework-tools/src/config/validate/ReferenceValidator.ts`
- 新建：`cocos-game-framework-tools/src/config/validate/ValidationReport.ts`
- 测试：`cocos-game-framework-tools/tests/config/ReferenceValidator.test.ts`

**接口：** `ReferenceValidator.validate(tables)`、`TableIndex.get(tableKey, id)`。

- [x] **步骤 1：写失败的跨表引用测试**

```ts
it('跨文件夹缺少引用时返回精确行号', () => {
    const report = validateTables([
        table('arpg.combat.Skill', [{ id: 'slash', buffId: 'missing' }], {
            buffId: 'ref:arpg.combat.Buff',
        }),
        table('arpg.combat.Buff', [{ id: 'burn' }]),
    ]);
    expect(report.ok).toBe(false);
    expect(report.issues[0]).toMatchObject({
        code: 'missing-reference',
        tableKey: 'arpg.combat.Skill',
        rowNumber: 4,
        field: 'buffId',
    });
});
```

- [x] **步骤 2：确认失败**

执行：`npm test -- tests/config/ReferenceValidator.test.ts`

- [x] **步骤 3：实现索引与引用校验**

检查主键非空唯一、引用表存在、引用行存在、Schema 类型匹配和数组引用。诊断顺序按命名空间、Sheet、行号稳定排序。

- [x] **步骤 4：运行测试**

执行：`npm test -- tests/config/ReferenceValidator.test.ts`

- [x] **步骤 5：提交**

```powershell
git -C cocos-game-framework-tools add src/config/validate tests/config/ReferenceValidator.test.ts
git -C cocos-game-framework-tools commit -m "feat: validate cross-folder references"
```

---

### 任务 6：确定性 JSON、类型和清单生成

**文件：**

- 新建：`cocos-game-framework-tools/src/config/generate/TableJsonGenerator.ts`
- 新建：`cocos-game-framework-tools/src/config/generate/ConfigTypeGenerator.ts`
- 新建：`cocos-game-framework-tools/src/config/generate/ConfigManifestGenerator.ts`
- 新建：`cocos-game-framework-tools/src/config/generate/GeneratedFileWriter.ts`
- 测试：`cocos-game-framework-tools/tests/config/ConfigGenerator.test.ts`

**接口：** 生成 `ConfigTypes.ts`、`TableKeys.ts`、`IdTypes.ts`、`TableRegistry.ts`、运行时 JSON 和 `manifest.json`。

- [x] **步骤 1：写失败的确定性输出测试**

```ts
it('相同输入生成完全相同的文件内容', async () => {
    const first = await generateFixture('out-a');
    const second = await generateFixture('out-b');
    expect(await first.readAll()).toEqual(await second.readAll());
});
```

- [x] **步骤 2：确认失败**

执行：`npm test -- tests/config/ConfigGenerator.test.ts`

- [x] **步骤 3：实现确定性写出**

按命名空间和 Sheet 排序，行按主键排序，字段顺序保持声明顺序。统一 LF，TypeScript 经 Prettier 后写入。清单包含表和 Schema 哈希。

- [x] **步骤 4：运行测试**

执行：`npm test -- tests/config/ConfigGenerator.test.ts`

- [x] **步骤 5：提交**

```powershell
git -C cocos-game-framework-tools add src/config/generate tests/config/ConfigGenerator.test.ts
git -C cocos-game-framework-tools commit -m "feat: generate config artifacts"
```

---

### 任务 7：AssetCode 分配与验证

**文件：**

- 新建：`cocos-game-framework-tools/src/asset/AssetCodeLayout.ts`
- 新建：`cocos-game-framework-tools/src/asset/AssetCodeCodec.ts`
- 新建：`cocos-game-framework-tools/src/asset/AssetCodeRegistry.ts`
- 新建：`cocos-game-framework-tools/src/asset/AssetCodeAllocator.ts`
- 测试：`cocos-game-framework-tools/tests/asset/AssetCodeAllocator.test.ts`

**接口：** `AssetCodeAllocator.allocate`、`AssetCodeCodec.pack/unpack`、`verifyAssetCodes`。

- [x] **步骤 1：写失败的稳定编号测试**

```ts
it('保留旧编号并为新资产分配下一个序列号', () => {
    const registry = AssetCodeRegistry.fromJson({
        version: 1,
        assets: [{ key: 'currency.gold', code: 0x12280001, status: 'active' }],
        retired: [],
    });
    const result = allocate(registry, [
        { key: 'currency.gold', domain: 2, kind: 10 },
        { key: 'currency.gem', domain: 2, kind: 10 },
    ]);
    expect(result.codes.get('currency.gold')).toBe(0x12280001);
    expect(result.codes.get('currency.gem')).toBe(0x12280002);
});
```

- [x] **步骤 2：确认失败**

执行：`npm test -- tests/asset`

- [x] **步骤 3：实现永久编号**

保存活动、退役、别名和迁移映射。拒绝编号复用、重复 Key、域/类型不匹配和位域溢出。

- [x] **步骤 4：运行测试**

执行：`npm test -- tests/asset`

- [x] **步骤 5：提交**

```powershell
git -C cocos-game-framework-tools add src/asset tests/asset
git -C cocos-game-framework-tools commit -m "feat: allocate stable asset codes"
```

---

### 任务 8：Prettier、命名和架构校验

**文件：**

- 新建：`cocos-game-framework-tools/src/quality/PrettierVerifier.ts`
- 新建：`cocos-game-framework-tools/src/quality/NamingVerifier.ts`
- 新建：`cocos-game-framework-tools/src/quality/TypePrefixVerifier.ts`
- 新建：`cocos-game-framework-tools/src/architecture/DependencyGraph.ts`
- 新建：`cocos-game-framework-tools/src/architecture/ImportRuleVerifier.ts`
- 新建：`cocos-game-framework-tools/src/git/CommitMessageVerifier.ts`
- 测试：`cocos-game-framework-tools/tests/quality/NamingVerifier.test.ts`
- 测试：`cocos-game-framework-tools/tests/architecture/ImportRuleVerifier.test.ts`
- 测试：`cocos-game-framework-tools/tests/git/CommitMessageVerifier.test.ts`

**接口：** `NamingVerifier`、`TypePrefixVerifier`、`ImportRuleVerifier`、`PrettierVerifier`。

- [x] **步骤 1：写失败的前缀和深层导入测试**

```ts
it('拒绝 I 前缀和跨功能深层导入', async () => {
    const root = await fixture({
        'assets/scripts/features/arpg/domain/ICombat.ts': 'export interface ICombat {}',
        'assets/scripts/features/quest/Service.ts':
            "import { Combat } from '../arpg/domain/Combat';\nexport class Service {}",
    });
    expect((await verifyAll(root)).issues.map((issue) => issue.code)).toEqual([
        'type-prefix',
        'cross-feature-deep-import',
    ]);
});
```

```ts
it('拒绝错误 type、未知 scope 和模糊摘要', () => {
    const verifier = new CommitMessageVerifier(ALLOWED_SCOPES);
    expect(verifier.validate('wip(kernel): update')).toMatchObject({
        ok: false,
        code: 'invalid-type',
    });
    expect(verifier.validate('feat(unknown): add feature')).toMatchObject({
        ok: false,
        code: 'invalid-scope',
    });
    expect(verifier.validate('feat(kernel): changes')).toMatchObject({
        ok: false,
        code: 'vague-subject',
    });
});
```

- [x] **步骤 2：确认失败**

执行：`npm test -- tests/quality tests/architecture`

- [x] **步骤 3：用 TypeScript AST 实现规则**

检查 TypeScript 文件、导出声明、事件、预制体/贴图、存档键和模块根导出。禁止 `I`、`E`、`T`、`Interface`、`Enum`、`Type` 前缀或后缀。依赖方向通过 AST 导入关系验证。

提交信息校验解析 Conventional Commits，限制 type 和 scope 白名单，拒绝 `update`、`fix bug`、`changes`、`wip` 等模糊摘要。提供 `verify:commit-message` 命令，并用 `commitlint` 配置生成同一规则。

- [x] **步骤 4：运行测试**

执行：`npm test -- tests/quality tests/architecture`

- [x] **步骤 5：提交**

```powershell
git -C cocos-game-framework-tools add src/quality src/architecture src/git tests/quality tests/architecture tests/git
git -C cocos-game-framework-tools commit -m "feat: verify quality and architecture"
```

---

### 任务 9：Bundle 预算审计与 CLI 整合

**文件：**

- 新建：`cocos-game-framework-tools/src/bundle/BundleInventory.ts`
- 新建：`cocos-game-framework-tools/src/bundle/BundleBudget.ts`
- 新建：`cocos-game-framework-tools/src/bundle/DuplicateAssetVerifier.ts`
- 新建：`cocos-game-framework-tools/src/cli/CommandDispatcher.ts`
- 修改：`cocos-game-framework-tools/src/cli/index.ts`
- 修改：`game-arpg/package.json`
- 测试：`cocos-game-framework-tools/tests/bundle/BundleBudget.test.ts`
- 测试：`cocos-game-framework-tools/tests/cli/CommandDispatcher.test.ts`

**接口：** `config:check`、`config:export`、`config:watch`、`asset:allocate`、`verify:asset-codes`、`verify:architecture`、`verify:commit-message`、`verify:bundles`、`verify:all`。

- [x] **步骤 1：写失败的预算测试**

```ts
it('主包超预算时校验失败', () => {
    const report = checkBudget(
        { main: 4 * 1024 * 1024, subpackages: new Map(), duplicates: [] },
        3.6 * 1024 * 1024,
    );
    expect(report.ok).toBe(false);
    expect(report.issues[0]?.code).toBe('main-package-over-budget');
});
```

- [x] **步骤 2：确认失败**

执行：`npm test -- tests/bundle tests/cli`

- [x] **步骤 3：实现预算和 CLI**

读取构建产物和 `game.json`，报告主包、分包、重复资源和缺失 Bundle。命令失败返回退出码 1，并输出稳定错误码和文件路径。游戏 `package.json` 通过 `tools/framework` 调用命令。

- [x] **步骤 4：运行完整工具链验证**

```powershell
npm run format
npm run verify
```

- [x] **步骤 5：提交**

```powershell
git -C cocos-game-framework-tools add src tests
git -C cocos-game-framework-tools commit -m "feat: add bundle and CLI verification"
git add package.json package-lock.json tools/framework
git commit -m "chore: connect project toolchain commands"
```
