# Excel 源表规范

当前项目正式采用“多 Sheet 工作簿”作为 Excel 源文件组织方式：

- 一个工作簿可以包含同一业务域下的多张配置表。
- 每个 Sheet 名使用 PascalCase，并映射为 `<目录命名空间>.<Sheet名>`。
- 每张表仍使用固定的四行结构：字段、类型、说明、数据。
- 工作簿命名只用于文件组织，不参与 TableKey。

Schema 位于命名空间下的 `schema/` 目录，文件名使用 `<Workbook>.schema.json`。Schema 可以声明枚举、外键、复合唯一键和 Schema 覆盖检查；`npm run config:check` 与 `npm run config:export` 都会执行这些校验。

新增或修改字段时，必须同时更新 Excel、对应 Schema、导出 JSON 和生成类型。
