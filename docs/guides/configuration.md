# 配表与资源路由

当前项目正式采用“多 Sheet 工作簿”作为 Excel 源文件组织方式：

- 一个工作簿可以包含同一业务域下的多张配置表。
- 每个 Sheet 名使用 PascalCase，并映射为 `<目录命名空间>.<Sheet名>`。
- 配表目录的每段名称以小写英文字母开头，后续可用英文字母和数字，如 `arpg` 或 `match3`。
- 第 1 至 3 行依次填写字段、类型、说明。第 4 行起填写数据。
- 工作簿名称用于文件组织。TableKey 由目录与 Sheet 名组成。
- 普通表使用唯一字符串主键 `id`，`UiRoute` 用 `key`，`AudioRoute` 用 `cueId`。

Schema 与工作簿同目录、同名，例如 `configs/tables/arpg/combat/Combat.xlsx` 对应 `Combat.schema.json`。一个工作簿的多个 Sheet 在同一份 Schema 的 `tables` 中按表键配置。简单表可以省略 Schema。旧版集中目录中的 Schema 需要先移到所属工作簿旁边。

集中枚举在 Excel 类型行直接配置为 `enum:<Name>` 或 `enum:<Name>[]`。成员定义写在工作簿同级 Schema 的顶层 `enums`，同一项目只定义一次，可在其他表中引用。运行 `npm run config:schema:init` 可以生成同级 Schema 和缺失的枚举骨架。

第三行字段说明必须使用中文。导出器会将其作为 JSDoc 附加到生成类型字段。

默认语言必须在 `setting.localization.locale` 的 `defaultValue` 中指定，不能依赖 `Locale` Sheet 的行顺序。

`object` 字段在 Excel 中使用 JSON 字符串。对象字段必须提供嵌套 `properties` Schema；导出器会校验必填字段、枚举、引用和数值范围，避免无约束 JSON 进入运行时。

外键直接写在类型行，例如 `ref:arpg.combat.Weapon` 或 `ref:arpg.dungeon.Enemy[]`。新增或修改基础字段时只更新 Excel；存在高级约束时再同步 Schema。运行 `npm run config:schema:init` 可以生成缺失的 Schema 和枚举骨架。

## 常量表

在对应 Sheet 的 Schema 中声明 `constants`。Excel 每行使用唯一 `id`，指定的类型列填写 `string`、`number`、`bool`、`string[]`、`number[]` 或 `bool[]`。导表按该类型转换值列，并输出以 `id` 为键的 JSON 对象。

数组可写为 JSON（如 `[1,2,3]`）或逗号分隔的值（如 `TRUE,FALSE`），空白单元格导出为 `[]`。元素包含逗号时用 JSON 字符串数组（如 `["北京,上海","广州"]`）。导出的 TypeScript 类型为只读数组，数值范围和 `inField` 选项按元素校验。

- [System.xlsx](../../configs/tables/shared/config/System.xlsx) 使用 `"constants": { "typeField": "kind", "valueField": "value" }`。可直接读取 `system['system.player-move-speed']`，生成的 TypeScript 类型为 `number`。
- [SettingDefinition.xlsx](../../configs/tables/shared/settings/SettingDefinition.xlsx) 使用 `type` 和 `defaultValue`，额外通过 `metadata` 保留 `minValue`、`maxValue`、`options`。例如 `settings['setting.gameplay.vibration'].defaultValue` 是布尔值，`inField` 引用的选项列也按同一类型转换。

## 按玩法命名空间配表

生成器始终用工作簿目录组织 TypeScript 命名空间。例如，`arpg.combat.Weapon` 的配置类型为
`Arpg.Combat.WeaponConfig`。不同玩法使用同名 Sheet 时，
各自的类型保留在所属命名空间，已有类型的路径保持稳定。

在 ARPG 内容模块中，通过类型导入使用生成的命名空间：

```ts
import type { Arpg } from '../../../generated/config/ConfigTypes';

type WeaponConfig = Arpg.Combat.WeaponConfig;
```

需要按完整表键取类型时，可使用 `ConfigTableRegistry['arpg.combat.Weapon']`。
这些声明只参与类型检查，实际配置由运行时读取导出的 JSON。

UI 和音频路由也可分别放在不同玩法的命名空间。运行时组合根加载所属配置 Bundle 中的路由 JSON。生成的 `UiRouteKeyByTable` 和 `AudioCueKeyByTable` 可按完整表键取得本玩法的键类型。

## UI 路由和资源路径

在 [UiRoute.xlsx](../../configs/tables/arpg/ui/UiRoute.xlsx) 编辑 `key`、`bundle`、`prefab` 和
`allowDuplicate`。`prefab` 填 Bundle 内的相对加载路径，省略 `.prefab` 后缀。
`config:check` 校验路由键与 Prefab 引用。`config:export` 生成运行时路由 JSON 和路由键类型。
页面专属默认参数放在各自的业务表，通过路由 `key` 关联。

## 音频路由

在各玩法的音频工作簿编辑 `cueId`、`bundle`、`path`、`maxConcurrent` 和 `volumeGroup`。
`AudioRoute.xlsx` 按玩法放在 [ARPG](../../configs/tables/arpg/audio/AudioRoute.xlsx)、
[三消](../../configs/tables/match3/audio/AudioRoute.xlsx) 和 [放置工坊](../../configs/tables/idle/audio/AudioRoute.xlsx) 的配表目录。
`cueId` 是播放时传给音频服务的事件键。`path` 填 Bundle 内的相对加载路径，
省略文件扩展名。`maxConcurrent` 是同一音效的并发播放上限，`volumeGroup` 记录分组标识，目前播放只应用全局音量。导表校验事件键和资源路径，并生成运行时 JSON
和 `AudioCueKey` 类型。

## 验证示例中的三消规则

[Match3.xlsx](../../configs/tables/match3/gameplay/Match3.xlsx) 的 `Match3Rules` Sheet 只配置一行，包含
`columns`、`rows`、`colors`、`moves` 和 `pointsPerTile`。导出目标是 `config-match3`。
Schema 在导表时校验整数和取值范围，使用 `integer: true`、`min` 和 `max` 声明这些约束。场景启动时还会校验 Bundle 中的实际规则数据。

## 导表流程

从仓库根目录依次执行 `npm run config:check` 和 `npm run config:export`。
重命名或删除 Sheet 后，重新导表会移除对应的旧 JSON 和 Creator 资源元文件。
移动 Prefab、音频或 Bundle 目录后也应重新校验。监听命令 `npm run config:watch` 只监听 Excel 配置目录。
