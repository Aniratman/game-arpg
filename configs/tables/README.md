# Excel 源表规范

当前项目正式采用“多 Sheet 工作簿”作为 Excel 源文件组织方式：

- 一个工作簿可以包含同一业务域下的多张配置表。
- 每个 Sheet 名使用 PascalCase，并映射为 `<目录命名空间>.<Sheet名>`。
- 每张表仍使用固定的四行结构：字段、类型、说明、数据。
- 工作簿命名只用于文件组织，不参与 TableKey。

Schema 位于命名空间级 `configs/tables/<namespace>/schema/<Workbook>.schema.json`，不得放到具体业务子目录。Schema 是可选项，只声明无法从类型行推导的约束，例如数值范围、复合唯一键、枚举成员和嵌套对象结构。简单表可以没有 Schema 文件。

集中枚举在 Excel 类型行直接配置为 `enum:<Name>` 或 `enum:<Name>[]`。成员定义写在对应 `schema/*.schema.json` 的顶层 `enums`，导出器读取 Schema 后校验取值并生成运行时枚举常量。运行 `npm run config:schema:init` 可以根据实际配表值补齐缺失枚举骨架。

第三行字段说明必须使用中文。导出器会将其作为 JSDoc 附加到生成类型字段。

默认语言必须在 `setting.localization.locale` 的 `defaultValue` 中指定，不能依赖 `Locale` Sheet 的行顺序。

`object` 字段在 Excel 中使用 JSON 字符串。对象字段必须提供嵌套 `properties` Schema；导出器会校验必填字段、枚举、引用和数值范围，避免无约束 JSON 进入运行时。

外键直接写在类型行，例如 `ref:arpg.combat.Weapon` 或 `ref:arpg.dungeon.Enemy[]`。新增或修改基础字段时只更新 Excel；存在高级约束时再同步 Schema。运行 `npm run config:schema:init` 可以生成缺失的 Schema 和枚举骨架。
