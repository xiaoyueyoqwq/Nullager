// Nullager - Tag-driven villager AI freezer for Minecraft Bedrock Edition
// Built purely on the stable @minecraft/server 2.2.0 API (no experimental toggles).

import {
    world,
    system,
    CommandPermissionLevel,
    PlayerPermissionLevel,
    CustomCommandParamType,
    CustomCommandStatus,
} from "@minecraft/server";

const VERSION = "1.0.0";
const VILLAGER_TYPE = "minecraft:villager_v2";
const STATE_PROP = "nullager:state";

const DP_TAG = "nullager:tag";
const DP_INTERVAL = "nullager:interval";
const DP_RESTOCK = "nullager:restock";

const DEFAULT_TAG = "nullager";
const DEFAULT_INTERVAL_TICKS = 100; // 5 seconds
const MIN_INTERVAL_TICKS = 20;
const MAX_INTERVAL_TICKS = 12000;
const DEFAULT_RESTOCK = true;
const RESTOCK_CHECK_TICKS = 200; // 10 seconds

const DIMENSIONS = ["overworld", "nether", "the_end"];

const OP_COMMAND_LEVELS = new Set([
    CommandPermissionLevel.GameDirectors,
    CommandPermissionLevel.Admin,
    CommandPermissionLevel.Host,
    CommandPermissionLevel.Owner,
]);

let scanHandle = undefined;
let restockHandle = undefined;
let lastRestockBucket = "";

function getTriggerTag() {
    try {
        const val = world.getDynamicProperty(DP_TAG);
        if (typeof val === "string" && val.trim().length > 0) {
            return val.trim();
        }
    } catch {}
    return DEFAULT_TAG;
}

function getScanInterval() {
    try {
        const val = world.getDynamicProperty(DP_INTERVAL);
        if (typeof val === "number" && Number.isFinite(val)) {
            if (val === 0) return 0;
            return Math.max(MIN_INTERVAL_TICKS, Math.min(MAX_INTERVAL_TICKS, Math.floor(val)));
        }
    } catch {}
    return DEFAULT_INTERVAL_TICKS;
}

function isAutoRestockEnabled() {
    try {
        const val = world.getDynamicProperty(DP_RESTOCK);
        if (typeof val === "boolean") return val;
    } catch {}
    return DEFAULT_RESTOCK;
}

function getSourcePlayer(origin) {
    const entity = origin?.sourceEntity;
    if (!entity || entity.typeId !== "minecraft:player") return null;
    return entity;
}

function isOperator(origin) {
    const player = getSourcePlayer(origin);
    if (!player) return true; // Console / server execution
    try {
        if (player.playerPermissionLevel !== undefined) {
            if (
                (PlayerPermissionLevel && player.playerPermissionLevel === PlayerPermissionLevel.Operator) ||
                player.playerPermissionLevel === 2 ||
                player.playerPermissionLevel === "Operator"
            ) {
                return true;
            }
        }
    } catch {}
    try {
        if (player.commandPermissionLevel !== undefined && OP_COMMAND_LEVELS.has(player.commandPermissionLevel)) {
            return true;
        }
    } catch {}
    return false;
}

function reply(origin, message) {
    const player = getSourcePlayer(origin);
    if (player) {
        try {
            player.sendMessage(message);
        } catch {}
    } else {
        console.log(message.replace(/§./g, ""));
    }
}

function requireOp(origin) {
    if (isOperator(origin)) return true;
    reply(origin, "§c[Nullager] Operator permission required.");
    return false;
}

function getVillagerState(entity) {
    try {
        const state = entity.getProperty(STATE_PROP);
        if (state === "active" || state === "frozen" || state === "unset") {
            return state;
        }
    } catch {}
    return "unset";
}

const FREEZE_KEYWORDS = [
    // Explicit markers
    "nullager", "noai", "freeze", "frozen", "stillager", "stallager",
    "交易所", "冻结", "锁定", "固定", "静止", "无ai", "关ai", "摆摊", "商铺", "商店", "交易", "挂机",
    // Chinese enchantments and book trading
    "附魔", "附魔书", "卖书", "换书", "刷书",
    "修补", "经验修补", "耐久", "效率", "时运", "精准", "精准采集", "丝绸",
    "锋利", "亡灵", "亡灵杀手", "节肢", "节肢杀手", "击退", "火焰附加", "抢夺", "横扫", "横扫之刃",
    "保护", "爆炸保护", "火焰保护", "弹射物保护", "摔落", "摔落保护", "羽毛",
    "水下呼吸", "水下速掘", "深海", "深海探索", "冰霜", "冰霜行者", "荆棘", "灵魂疾行", "迅捷潜行",
    "力量", "冲击", "火矢", "无限", "多重", "多重射击", "快速装填", "穿透",
    "引雷", "激流", "忠诚", "穿刺", "海之眷顾", "饵钓",
    "重击", "致密", "破甲", "风爆",
    // Chinese common trading-hall items and professions
    "绿宝石", "书架", "金胡萝卜", "石英", "萤石", "荧石", "红石", "末影珍珠",
    "青金石", "玻璃", "海晶", "陶瓦", "钻石套", "钻甲", "钻剑", "钻镐", "钻斧", "钻锹", "钻锄",
    "煤炭", "铁锭", "药箭",
    "图书", "制箭", "石匠", "盔甲", "武器", "工具", "牧师", "皮匠", "渔夫", "牧羊", "制图", "屠夫", "铁匠",
    // English enchantments, items, and professions
    "mending", "unbreaking", "efficiency", "fortune", "silktouch", "silk touch",
    "sharpness", "smite", "bane of arthropods", "knockback", "fire aspect", "looting", "sweeping",
    "protection", "blast prot", "fire prot", "proj prot", "feather falling",
    "respiration", "aqua affinity", "depth strider", "frost walker", "thorns",
    "soul speed", "swift sneak", "infinity", "multishot", "quick charge", "piercing",
    "channeling", "riptide", "loyalty", "impaling", "luck of the sea", "lure",
    "density", "breach", "wind burst",
    "emerald", "bookshelf", "golden carrot", "glowstone", "ender pearl",
    "redstone", "lapis", "quartz", "terracotta",
    "librarian", "fletcher", "armorer", "toolsmith", "weaponsmith",
    "cartographer", "leatherworker", "cleric", "butcher", "shepherd", "fisherman",
    "trading hall",
];

// Word-boundary matcher for shorter English terms and common abbreviations (e.g. eff5, prot IV, unb3)
const FREEZE_EN_WORD_RE =
    /\b(?:lock|locked|still|idle|hall|shop|stall|trade|trading|enchant|enchanted|prot|eff|unb|fort|sharp|loot|silk|mend|pow|inf|resp|aqua|frost|thorns|punch|flame|power|arrow|arrows|glass|brick|paper|stick|melon|pumpkin|mason|farmer|book|books|diamond)(?:\s*[ivx\d]+)?\b/i;

function shouldFreezeVillager(entity, triggerTag) {
    try {
        if (entity.hasTag(triggerTag)) return true;
    } catch {}
    try {
        const name = entity.nameTag;
        if (typeof name === "string" && name.trim().length > 0) {
            const trimmed = name.trim();
            const lowerName = trimmed.toLowerCase();
            const lowerTag = triggerTag.toLowerCase();
            if (
                lowerName === lowerTag ||
                lowerName.includes(`[${lowerTag}]`) ||
                lowerName.includes(`#${lowerTag}`)
            ) {
                return true;
            }
            for (const kw of FREEZE_KEYWORDS) {
                if (lowerName.includes(kw)) return true;
            }
            if (FREEZE_EN_WORD_RE.test(trimmed)) return true;
        }
    } catch {}
    return false;
}

function findNearestPlayer(entity, maxDistance = 12) {
    try {
        const players = entity.dimension.getPlayers({
            location: entity.location,
            closest: 1,
            maxDistance,
        });
        if (players.length > 0 && players[0].isValid) return players[0];
    } catch {}
    return null;
}

function alignVillagerFacing(entity, preferredPlayer = null) {
    if (!entity || !entity.isValid) return;
    const player = preferredPlayer && preferredPlayer.isValid ? preferredPlayer : findNearestPlayer(entity);
    if (!player) {
        try {
            const cur = entity.getRotation();
            entity.setRotation({ x: 0, y: cur.y });
        } catch {}
        return;
    }
    try {
        const dx = player.location.x - entity.location.x;
        const dz = player.location.z - entity.location.z;
        if (dx * dx + dz * dz < 1e-6) {
            const cur = entity.getRotation();
            entity.setRotation({ x: 0, y: cur.y });
            return;
        }
        const yaw = (-Math.atan2(dx, dz) * 180) / Math.PI;
        entity.setRotation({ x: 0, y: yaw });
    } catch {}
}

function reconcileVillager(entity, triggerTag, preferredPlayer = null) {
    if (!entity || !entity.isValid || entity.typeId !== VILLAGER_TYPE) return "skip";
    const shouldFreeze = shouldFreezeVillager(entity, triggerTag);

    const state = getVillagerState(entity);
    if (shouldFreeze) {
        if (state !== "frozen") {
            try {
                const faceTarget = preferredPlayer && preferredPlayer.isValid ? preferredPlayer : findNearestPlayer(entity);
                alignVillagerFacing(entity, faceTarget);
                entity.triggerEvent("nullager:freeze");
                try {
                    entity.clearVelocity();
                } catch {}
                // Re-apply once on next tick so the last AI tick cannot leave the head tilted
                system.run(() => {
                    if (entity.isValid && getVillagerState(entity) === "frozen") {
                        alignVillagerFacing(entity, faceTarget);
                        try {
                            entity.clearVelocity();
                        } catch {}
                    }
                });
                return "froze";
            } catch {
                return "error";
            }
        }
        return "noop_frozen";
    }

    if (state === "frozen") {
        try {
            entity.triggerEvent("nullager:unfreeze");
            return "unfroze";
        } catch {
            return "error";
        }
    }

    if (state === "unset") {
        try {
            entity.triggerEvent("nullager:ensure_active");
            return "activated";
        } catch {
            return "error";
        }
    }

    return "noop_active";
}

function forEachLoadedVillager(fn) {
    for (const dimId of DIMENSIONS) {
        let dim;
        try {
            dim = world.getDimension(dimId);
        } catch {
            continue;
        }
        let entities;
        try {
            entities = dim.getEntities({ type: VILLAGER_TYPE });
        } catch {
            continue;
        }
        for (const entity of entities) {
            if (entity && entity.isValid) {
                fn(entity);
            }
        }
    }
}

function reconcileAllLoaded() {
    const tag = getTriggerTag();
    const stats = {
        froze: 0,
        unfroze: 0,
        activated: 0,
        frozenTotal: 0,
        activeTotal: 0,
        errors: 0,
    };

    forEachLoadedVillager(entity => {
        const res = reconcileVillager(entity, tag);
        if (res === "froze") {
            stats.froze++;
            stats.frozenTotal++;
        } else if (res === "unfroze") {
            stats.unfroze++;
            stats.activeTotal++;
        } else if (res === "activated") {
            stats.activated++;
            stats.activeTotal++;
        } else if (res === "noop_frozen") {
            stats.frozenTotal++;
        } else if (res === "noop_active") {
            stats.activeTotal++;
        } else if (res === "error") {
            stats.errors++;
        }
    });

    return stats;
}

function countLoadedVillagers() {
    let active = 0;
    let frozen = 0;
    let unset = 0;
    forEachLoadedVillager(entity => {
        const s = getVillagerState(entity);
        if (s === "frozen") frozen++;
        else if (s === "active") active++;
        else unset++;
    });
    return { active, frozen, unset, total: active + frozen + unset };
}

function restockFrozenVillagers() {
    let count = 0;
    forEachLoadedVillager(entity => {
        if (getVillagerState(entity) !== "frozen") return;
        try {
            entity.triggerEvent("minecraft:resupply_trades");
            count++;
        } catch {}
    });
    return count;
}

function restartScanLoop() {
    if (scanHandle !== undefined) {
        try {
            system.clearRun(scanHandle);
        } catch {}
        scanHandle = undefined;
    }

    const interval = getScanInterval();
    if (interval > 0) {
        scanHandle = system.runInterval(() => {
            reconcileAllLoaded();
        }, interval);
    }
}

function startRestockLoop() {
    if (restockHandle !== undefined) return;
    restockHandle = system.runInterval(() => {
        if (!isAutoRestockEnabled()) return;
        let day;
        let timeOfDay;
        try {
            day = world.getDay();
            timeOfDay = world.getTimeOfDay();
        } catch {
            return;
        }
        // Restock twice per Minecraft day: morning (2000-7999) and afternoon (8000-11999)
        let slot = -1;
        if (timeOfDay >= 2000 && timeOfDay < 8000) slot = 0;
        else if (timeOfDay >= 8000 && timeOfDay < 12000) slot = 1;
        if (slot === -1) return;

        const bucket = `${day}:${slot}`;
        if (bucket === lastRestockBucket) return;
        lastRestockBucket = bucket;
        restockFrozenVillagers();
    }, RESTOCK_CHECK_TICKS);
}

const PROFESSION_NAMES = {
    0: "unemployed",
    1: "farmer",
    2: "fisherman",
    3: "shepherd",
    4: "fletcher",
    5: "librarian",
    6: "cartographer",
    7: "cleric",
    8: "armorer",
    9: "weaponsmith",
    10: "toolsmith",
    11: "butcher",
    12: "leatherworker",
    13: "mason",
    14: "nitwit",
};

const LIST_LIMIT = 50;

function getVillagerProfession(entity) {
    try {
        const variant = entity.getComponent("minecraft:variant")?.value;
        if (typeof variant === "number" && PROFESSION_NAMES[variant]) {
            return PROFESSION_NAMES[variant];
        }
    } catch {}
    return "villager";
}

function handleStatus(origin) {
    const tag = getTriggerTag();
    const interval = getScanInterval();
    const restock = isAutoRestockEnabled();
    const counts = countLoadedVillagers();
    const intervalLabel = interval === 0 ? "disabled" : `${interval} ticks (${(interval / 20).toFixed(1)}s)`;

    reply(
        origin,
        [
            `§a[Nullager]§r §7v${VERSION}`,
            `  §7Trigger tag:§r §b${tag}`,
            `  §7Auto-scan:§r §f${intervalLabel}`,
            `  §7Auto-restock:§r ${restock ? "§aenabled" : "§cdisabled"}`,
            `  §7Loaded villagers:§r §f${counts.total} §7(§b${counts.frozen} frozen§7, §a${counts.active} active§7, §e${counts.unset} unset§7)`,
        ].join("\n"),
    );
}

function handleList(origin) {
    const rows = [];
    forEachLoadedVillager(entity => {
        const state = getVillagerState(entity);
        const badge = state === "frozen" ? "§b[FROZEN]" : state === "active" ? "§a[ACTIVE]" : "§e[UNSET]";
        const loc = entity.location;
        const x = Math.floor(loc.x);
        const y = Math.floor(loc.y);
        const z = Math.floor(loc.z);
        const dimId = entity.dimension.id.replace("minecraft:", "");
        const prof = getVillagerProfession(entity);
        let label = prof;
        try {
            if (typeof entity.nameTag === "string" && entity.nameTag.trim().length > 0) {
                label = `${entity.nameTag.trim()} §7(${prof})`;
            }
        } catch {}
        rows.push(`  ${badge}§r §f${label}§r §7@ ${dimId} (${x}, ${y}, ${z})`);
    });

    if (rows.length === 0) {
        reply(origin, "§a[Nullager]§r §7No loaded villagers found.");
        return;
    }

    const shown = rows.slice(0, LIST_LIMIT);
    const lines = [`§a[Nullager]§r Loaded villagers (§f${rows.length}§r):`, ...shown];
    if (rows.length > LIST_LIMIT) {
        lines.push(`  §7... and ${rows.length - LIST_LIMIT} more`);
    }
    reply(origin, lines.join("\n"));
}

// Reconcile villagers as soon as their chunk loads
world.afterEvents.entityLoad.subscribe(ev => {
    const entity = ev?.entity;
    if (!entity || entity.typeId !== VILLAGER_TYPE) return;
    reconcileVillager(entity, getTriggerTag());
});

// Clear name tag, trigger tag, and frozen state when using a blank name tag on a tagged/frozen villager
world.beforeEvents.playerInteractWithEntity.subscribe(ev => {
    const target = ev?.target;
    if (!target || target.typeId !== VILLAGER_TYPE) return;
    const item = ev?.itemStack;
    if (!item || item.typeId !== "minecraft:name_tag") return;
    if (typeof item.nameTag === "string" && item.nameTag.trim().length > 0) return;

    const triggerTag = getTriggerTag();
    let hasName = false;
    let hasCmdTag = false;
    try {
        hasName = typeof target.nameTag === "string" && target.nameTag.length > 0;
    } catch {}
    try {
        hasCmdTag = target.hasTag(triggerTag);
    } catch {}
    const isFrozen = getVillagerState(target) === "frozen";

    if (!hasName && !hasCmdTag && !isFrozen) return;

    ev.cancel = true;
    const player = ev?.player;
    system.run(() => {
        if (!target.isValid) return;
        if (hasName) {
            try {
                target.nameTag = "";
            } catch {}
        }
        if (hasCmdTag) {
            try {
                target.removeTag(triggerTag);
            } catch {}
        }
        const res = reconcileVillager(target, triggerTag);
        if (player && player.isValid) {
            try {
                player.playSound("random.pop", {
                    volume: 0.7,
                    pitch: res === "unfroze" ? 1.25 : 0.95,
                });
            } catch {}
        }
    });
});

// React immediately when a player uses a renamed name tag on a villager
world.afterEvents.playerInteractWithEntity.subscribe(ev => {
    const target = ev?.target;
    if (!target || target.typeId !== VILLAGER_TYPE) return;
    const item = ev?.itemStack;
    if (!item || item.typeId !== "minecraft:name_tag") return;
    if (typeof item.nameTag !== "string" || item.nameTag.trim().length === 0) return;
    system.run(() => {
        reconcileVillager(target, getTriggerTag(), ev?.player ?? null);
    });
});

world.afterEvents.worldLoad.subscribe(() => {
    reconcileAllLoaded();
    restartScanLoop();
    startRestockLoop();
});

// Register native custom commands (Realms-safe: Any + cheatsRequired=false + script OP check)
system.beforeEvents.startup.subscribe(({ customCommandRegistry }) => {
    customCommandRegistry.registerEnum("nullager:action", [
        "status",
        "list",
    ]);

    customCommandRegistry.registerCommand(
        {
            name: "nullager:nullager",
            description: "Inspect Nullager status and loaded villagers",
            permissionLevel: CommandPermissionLevel.Any,
            optionalParameters: [
                { type: CustomCommandParamType.Enum, name: "nullager:action" },
            ],
            cheatsRequired: false,
        },
        (origin, action) => {
            const act = action === undefined || action === null ? "status" : String(action).toLowerCase();
            system.run(() => {
                if (act === "list") {
                    if (requireOp(origin)) handleList(origin);
                } else {
                    handleStatus(origin);
                }
            });
            return { status: CustomCommandStatus.Success };
        },
    );
});

// Handle /reload safely if worldLoad doesn't re-fire
system.run(() => {
    try {
        reconcileAllLoaded();
        restartScanLoop();
        startRestockLoop();
    } catch {}
});

console.log(`[Nullager] v${VERSION} ready.`);
