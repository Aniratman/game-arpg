# 命令参考

从当前集成仓库根目录执行。工具子包直接运行的 CLI 入口见[工具链子包](../../tools/framework)。

## 生成

| 命令                         | 用途                                            |
| ---------------------------- | ----------------------------------------------- |
| `npm run config:check`       | 校验 Excel、Schema、数据引用及 UI、音频资源路径 |
| `npm run config:export`      | 生成配置 Bundle 的 JSON、清单和 TypeScript 类型 |
| `npm run config:watch`       | 监听配表目录并重新导出                          |
| `npm run config:schema:init` | 生成缺失的 Schema 骨架并补齐缺失枚举成员        |
| `npm run project:generate`   | 从项目清单生成模块与 Bundle 装配数据            |
| `npm run asset:allocate`     | 更新资产编码登记表                              |

需要使用自定义资产定义工作簿时，在 `asset:allocate` 和 `verify:asset-codes` 后传入
`-- --asset-workbook <项目相对路径>`。两次命令使用同一张工作簿。

## 验证

| 命令                          | 用途                                       |
| ----------------------------- | ------------------------------------------ |
| `npm run verify`              | 格式、ESLint、类型检查和项目测试           |
| `npm run verify:all`          | 加跑工具链验证以及下列生成物和工程规则检查 |
| `npm run verify:generated`    | 核对 Excel、项目清单与生成物               |
| `npm run verify:naming`       | 校验当前项目的命名约定                     |
| `npm run verify:architecture` | 检查公开入口和依赖边界                     |
| `npm run verify:asset-codes`  | 校验资产编码登记表                         |
| `npm run verify:bundles`      | 检查现有微信小游戏构建的包体预算           |

## 构建

设置 `COCOS_CREATOR_PATH`，或在 `local/cocos-paths.json` 中填写 Creator 可执行文件路径。

```json
{
    "creator": "D:/CocosCreator/Creator/3.8.8/CocosCreator.exe"
}
```

| 命令                   | 产物目录                    |
| ---------------------- | --------------------------- |
| `npm run build:web`    | `build/web-desktop`         |
| `npm run build:wechat` | `build/wechatgame`          |
| `npm run build:douyin` | `build/bytedance-mini-game` |

CLI 从 `Boot.scene.meta` 读取入口场景 UUID。通过 Creator 构建面板发布时，将 `Boot` 选为启动场景，并保留三个玩法场景。

构建完成后检查目标平台运行态。微信小游戏的人工复验步骤见[发布验收](../release/wechat.md)。
