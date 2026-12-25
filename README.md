# Nullager

[English](README.md) | [简体中文](README.zh-CN.md)

Tag-driven villager AI freezer for Minecraft Bedrock Edition, built on the stable `@minecraft/server` `2.2.0` API with no experimental toggles and no resource pack dependency.

Named after `null` and `villager`: mark any trading-hall villager with a command tag or a name tag to strip its AI, pathfinding, entity pushing, and regular damage while preserving trades, professions, and daily restocking, reducing tick load in large server trading halls.

## Capabilities

| Capability | Details |
| --- | --- |
| AI stripping | Moves pathfinding, POI scanning, schedules, panic, strolling, pickup, sharing, and movement into a removable component group |
| Facing alignment | Clears residual velocity on freeze, levels pitch, and faces the triggering player or nearest player within 12 blocks |
| Physics and collision | Disables gravity and entity pushing while keeping block collision so villagers never fall through floors and keeping `collision_box` so trading remains clickable |
| Damage protection | Blocks incoming damage while allowing `void` and `self_destruct` so operators can still remove stuck entities |
| Trade preservation | Leaves `minecraft:villager_v2` identity, profession, biome variant, name, and `economy_trade_table` untouched |
| Automatic restocking | Triggers `minecraft:resupply_trades` twice per Minecraft day on loaded frozen villagers |
| Safe rollback | Uninstalling drops only custom component groups; every villager reverts cleanly to vanilla `minecraft:villager_v2` with trades intact |
| Add-on coexistence | Keeps core metadata components including `type_family`, `variant`, `mark_variant`, `skin_id`, `health`, `nameable`, `offspring`, and `collision_box` intact |

## Usage

### Freeze with a Name Tag

Right-click a villager with an anvil-renamed name tag using any of these forms:

- Exact marker `nullager`, or wrapped as `[nullager]` or `#nullager`
- Explicit trading markers such as `noai`, `freeze`, `frozen`, `stillager`, `stallager`, `交易所`, `冻结`, `锁定`, `固定`, `静止`, `无ai`, `摆摊`, `交易`
- Common Chinese and English enchantment, book, item, and profession keywords such as `修补`, `效率`, `时运`, `精准`, `保护`, `锋利`, `附魔书`, `金胡萝卜`, `图书`, `制箭`, `Mending`, `Efficiency`, `Fortune`, `Silk Touch`, `Trading Hall`, and `Librarian`
- Word-bounded English abbreviations such as `eff5`, `prot IV`, `unb3`, `fort3`, `sharp5`, `loot3`, and `pow5`

Freezing runs immediately on interaction, aligns the villager horizontally toward you, and clears residual velocity.

### Freeze with a Command Tag

```mcfunction
/tag @e[type=villager_v2,r=3] add nullager
```

Remove the tag to restore normal AI and schedules:

```mcfunction
/tag @e[type=villager_v2,r=3] remove nullager
```

### Clear and Unfreeze in Survival

Right-click a tagged or frozen villager with a blank, unrenamed name tag. Nullager clears the custom name, removes the `nullager` command tag, wakes the villager back up, blocks the trade screen from opening for that click, leaves the blank name tag unconsumed, and plays a subtle `random.pop` sound.

## Commands

Commands register under `/nullager` with `CommandPermissionLevel.Any` and `cheatsRequired: false`. Operator checks run inside the script so Realm operators work reliably even when cheats are off.

| Command | Permission | Description |
| --- | --- | --- |
| `/nullager` or `/nullager status` | Any | Show version, trigger tag, scan interval, restock state, and loaded villager counts |
| `/nullager list` | Operator | List loaded villagers with state, name or profession, dimension, and integer coordinates, up to 50 entries |

## Default Configuration

Settings persist in world dynamic properties:

- Trigger tag: `nullager`
- Auto-scan interval: `100` ticks
- Automatic restock: enabled, triggered once in daytime `2000`–`7999` and once in `8000`–`11999`

Frozen state is stored as a component group and persists across chunk reloads and server restarts.

## Compatibility Notes

Nullager only overrides vanilla `minecraft:villager_v2` and retains its standard metadata components. Third-party villager add-ons that attach a separate visual entity on top of vanilla villagers continue to work without file conflicts or load-order requirements.

If a third-party villager add-on offers an option that replaces vanilla `minecraft:villager_v2` with a custom entity, keep that option disabled so Nullager can still manage those villagers and vanilla trade data remains safe.

## Uninstall Behavior

Uninstalling Nullager never corrupts worlds or deletes villagers. Because Bedrock does not expose a persistent `NoAI` flag to behavior packs, previously frozen villagers automatically return to vanilla AI, gravity, and collision once the pack is removed. Enclose trading stalls beforehand if you want them to stay put.

## Installation

1. Import `Nullager_v1.0.0.mcpack` as a behavior pack.
2. Enable it on your world or Realm.
3. No experimental toggles are required. Targets `min_engine_version` `1.26.0` and `@minecraft/server` `2.2.0`.

## Layout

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

## License

Licensed under the **MIT + No Capture License** — `MITNC-1.1`, SPDX identifier `LicenseRef-MITNC-1.1`. See [LICENSE](LICENSE) for full terms.
