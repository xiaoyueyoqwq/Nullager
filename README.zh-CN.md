# Nullager

[English](README.md) | [简体中文](README.zh-CN.md)

面向 Minecraft 基岩版的标签驱动村民 AI 冻结行为包，仅使用稳定版 `@minecraft/server` `2.2.0` API，无需实验性开关，无资源包依赖。

名称取自 `null` 与 `villager`：通过命令标签或命名牌标记交易所村民，即可剥离其 AI、寻路、实体推动与常规伤害，同时完整保留交易、职业与每日补货，优化服务器大型交易所的性能问题。

## 功能特性

| 功能 | 说明 |
| --- | --- |
| AI 剥离 | 将寻路、兴趣点扫描、日程调度、恐慌、闲逛、拾取与分享物品、移动等组件移入可卸载的组件组 |
| 朝向回正 | 冻结瞬间清空残留速度、水平回正俯仰角，并朝向触发玩家或 12 格内最近玩家 |
| 物理与碰撞 | 关闭重力与实体推动，保留方块碰撞防止穿地掉落，保留 `collision_box` 以保证右键交易可用 |
| 伤害免疫 | 免疫常规伤害，仅放行 `void` 与 `self_destruct`，便于管理员清理卡住的实体 |
| 交易保留 | 不改动 `minecraft:villager_v2` 实体标识、职业、群系外观、名称和 `economy_trade_table` |
| 自动补货 | 每个游戏日自动两次为已加载的冻结村民触发 `minecraft:resupply_trades` |
| 安全回退 | 卸载行为包仅丢弃自定义组件组，所有村民自动回退至原版 `minecraft:villager_v2`，交易完整保留 |
| 插件共存 | 保留 `type_family`、`variant`、`mark_variant`、`skin_id`、`health`、`nameable`、`offspring` 与 `collision_box` 等核心元数据组件 |

## 使用方法

### 命名牌冻结

使用铁砧改名的命名牌右键村民即可立即冻结，支持以下任意形式：

- 精准标记 `nullager`，或在自定义名字中包含 `[nullager]` 或 `#nullager`
- 显式控制词，例如 `noai`、`freeze`、`frozen`、`stillager`、`stallager`、`交易所`、`冻结`、`锁定`、`固定`、`静止`、`无ai`、`摆摊`、`交易`
- 常见中英文附魔、交易物与职业关键词，例如 `修补`、`效率`、`时运`、`精准`、`保护`、`锋利`、`附魔书`、`金胡萝卜`、`图书`、`制箭`、`Mending`、`Efficiency`、`Fortune`、`Silk Touch`、`Trading Hall`、`Librarian`
- 带单词边界校验的英文简写，例如 `eff5`、`prot IV`、`unb3`、`fort3`、`sharp5`、`loot3`、`pow5`

交互后村民会立即冻结，水平转向你并清空残留速度。

### 命令标签冻结

```mcfunction
/tag @e[type=villager_v2,r=3] add nullager
```

移除标签即可恢复原版 AI 与日程调度：

```mcfunction
/tag @e[type=villager_v2,r=3] remove nullager
```

### 生存模式清空与唤醒

手持空白未改名的命名牌右键已命名、已打标或已冻结的村民，即可清空头顶名字、移除 `nullager` 命令标签并唤醒村民。该操作会拦截当次交易界面弹出、不消耗空白命名牌，并播放一声轻脆的 `random.pop` 音效作为反馈。

## 命令

所有命令注册在 `/nullager` 下，权限级别为 `Any` 且 `cheatsRequired: false`；管理员权限在脚本内校验，在 Realm 关闭作弊的情况下也可正常识别 OP。

| 命令 | 权限 | 说明 |
| --- | --- | --- |
| `/nullager` 或 `/nullager status` | 任意玩家 | 查看版本、触发标签、扫描间隔、补货开关与已加载村民数量 |
| `/nullager list` | 管理员 | 列出已加载村民的状态、名字或职业、维度与整数坐标，最多显示 50 条 |

## 默认配置

配置项持久化保存在世界动态属性中：

- 触发标签：`nullager`
- 自动扫描间隔：`100` tick
- 自动补货：开启，每个游戏日于 `2000`–`7999` 与 `8000`–`11999` 各触发一次

冻结态以组件组形式保存，跨区块加载与重启服务器后依然生效。

## 兼容性说明

Nullager 仅覆写原版 `minecraft:villager_v2` 并保留其标准元数据组件。对于在原版村民外额外挂载外观代理实体的第三方村民增强包，双方无文件冲突，也不依赖包栈加载顺序。

若第三方包提供会将原版 `minecraft:villager_v2` 替换为自定义实体的性能模式，请保持该模式关闭，以免 Nullager 无法接管这些村民并避免原版交易数据重置。

## 卸载说明

卸载 Nullager 不会损坏存档，也不会删除任何村民。由于基岩版未向行为包开放持久化 `NoAI` 字段，卸包后原先冻结的村民会自动恢复原版 AI、重力与碰撞；如需防止村民离开，请提前围闭交易所。

## 安装方式

1. 导入 `Nullager_v1.0.0.mcpack` 作为行为包。
2. 在世界或 Realm 中启用。
3. 无需开启任何实验性开关。目标最低引擎版本 `1.26.0`，依赖 `@minecraft/server` `2.2.0`。

## 目录结构

```text
Nullager/
├── manifest.json
├── pack_icon.png
├── entities/
│   └── villager_v2.json
├── scripts/
│   └── main.js
├── README.md
└── README.zh-CN.md
```

## 许可协议

本项目采用 **MIT + No Capture License**，版本 `MITNC-1.1`，SPDX 标识 `LicenseRef-MITNC-1.1`。完整条款见 [LICENSE](LICENSE)。
