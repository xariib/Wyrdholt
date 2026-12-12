import type { ContentSnapshot, ItemDef, MasteryTrackDef, TalentTreeDef, TechniqueDef, ZoneDef } from "@emberbound/shared-types";
import { FORGE_V1 } from "./forge";

const evolutions: Record<string, [string, string, string, Record<string, number>]> = {
  mastery_monk: ["Unbroken Combo", "Every third hit adds 125% Attack.", "combo_strike", { potencyBp: 12500 }],
  mastery_warrior: ["Severing Wounds", "Bleeding Strikes can stack seven times.", "bleeding_strikes", { maxStacks: 7 }],
  mastery_ranger: ["Virulent Burst", "At six Poison stacks, Venom Burst deals six seconds of their combined tick damage.", "venom_burst", { potencyBp: 60000 }],
  mastery_mage: ["Wildfire Surge", "Wildfire strikes every second attack.", "wildfire", { every: 2 }],
};
function extendTrack(track: MasteryTrackDef): MasteryTrackDef {
  const [name, description, mechanicId, set] = evolutions[track.id]!;
  const evolution: TechniqueDef = { id: track.id + "_ascendant", name, description, unlockRank: 25, patch: [{ mechanicId, set }] };
  return { ...track, maxRank: 25, milestones: [...track.milestones, 25], techniques: [...track.techniques, evolution],
    xp: { steps: [...track.xp.steps!, 690000, 790000, 890000, 990000, 1090000] } };
}

export function promotedGear(item: ItemDef): ItemDef[] {
  if (!item.classId || (!item.signature && !item.huntId && item.rarity !== "legendary")) return [];
  const tiers = FORGE_V1.rarities.slice(FORGE_V1.rarities.indexOf(item.rarity) + 1);
  return tiers.map((rarity, index) => ({
    ...item, id: item.id + "_" + rarity, promotionBase: item.id, rarity,
    name: rarity[0]!.toUpperCase() + rarity.slice(1) + " " + item.name,
    stats: Object.fromEntries(Object.entries(item.stats).map(([stat, value]) => [stat, Math.ceil(value * (100 + 20 * (index + 1)) / 100)])),
  }));
}

function expanded(zone: ZoneDef, elite: string, pack: string): ZoneDef {
  const old = zone.stages;
  const order = [0,1,2,3,4,5,6,7,8,4,5,2,7,6,4,8,7,5,8,9];
  return { ...zone, stages: order.map((from, index) => {
    const stage = old[from]!;
    if (index === 9 || index === 14) return { ...stage, index, level: old[8]!.level,
      enemies: index === 9 ? [pack, elite, pack] : [elite, stage.enemies[0]!],
      hpBudget: Math.round(stage.hpBudget * (index === 9 ? 1.15 : 1.35)) };
    return { ...stage, index, hpBudget: stage.role === "normal" ? Math.round(stage.hpBudget * 0.62) : stage.hpBudget };
  }) };
}

function extendPath(path: TalentTreeDef["branches"][number]) {
  const skill = path.nodes.find(n => n.mechanic && "potencyBp" in n.mechanic && n.mechanic.potencyBp > 0)!;
  const mechanic = skill.mechanic!;
  const base = "potencyBp" in mechanic ? mechanic.potencyBp : 0;
  return { ...path, nodes: [...path.nodes, ...[1, 2, 3].map(rank => ({
    id: skill.id + "_focus_" + rank, name: skill.name + " " + ["II", "III", "IV"][rank - 1],
    description: skill.description.replace(base / 100 + "% attack", (base + rank * 1000) / 100 + "% attack") + " Previous rank: " + (base + (rank - 1) * 1000) / 100 + "% Attack.",
    techniqueBonus: { mechanicId: mechanic.id, field: "potencyBp" as const, amount: 1000 },
  }))] };
}
export function extendProgression(prior: ContentSnapshot, version: string): ContentSnapshot {
  const [fields, wood, ashen] = prior.zones;
  const zones = [expanded(fields!, "thornback_boar", "field_wolf"), expanded(wood!, "thornwarden", "hollow_wisp"),
    expanded(ashen!, "ember_warlord", "cinder_imp")];
  const highlands = (id: string, name: string, order: number, boss: string[], elite: string, pack: string, next: string[]): ZoneDef => {
    const base = expanded(ashen!, elite, pack);
    return { ...base, id, name, order, unlocks: next, description: order === 4 ? "A brood of wisps shelters the Hollow Matron. Bring attacks that reach the back line." : "An armored warlord guards the Caldera Drake. Bring sustain for the final pair.",
      stages: base.stages.map(s => ({ ...s, level: s.level + (order - 3) * 6,
        enemies: s.role === "boss" ? boss : s.index === 4 ? [elite] : s.role === "normal" && s.index % 2 ? [pack, elite] : s.enemies,
        hpBudget: Math.round(s.hpBudget * (order === 4 ? 1.8 : 3.2)), dpsBudget100: Math.round(s.dpsBudget100 * (order === 4 ? 1.3 : 1.65)) })),
      cacheLootTableId: order === 5 ? "spire_cache" : base.cacheLootTableId,
      cache: { ...base.cache, gold: order === 5 ? 3500 : order * 400, xp: order * 750, mastery: order * 18, repeatRollChanceBp: order === 5 ? 2500 : 1500 },
      firstClearGold: order * 1500 };
  };
  zones[2] = { ...zones[2]!, unlocks: ["wisp_fen"] };
  zones.push(highlands("wisp_fen", "Wisp Fen", 4, ["hollow_matron", "hollow_wisp", "hollow_wisp"], "thornwarden", "hollow_wisp", ["cinder_spire"]),
    highlands("cinder_spire", "Cinder Spire", 5, ["caldera_drake", "ember_warlord"], "basalt_golem", "ash_hound", []));
  const targets: ItemDef[] = [];
  const sources = [...prior.hunts!.map(h => h.boss), ...prior.soloBosses!, ...prior.longTerm!.seasons.map(s => s.boss), ...prior.longTerm!.promotions.map(p => p.boss),
    ...zones.slice(3).map(z => ({ id: z.id, name: z.name }))];
  for (const [index, source] of sources.entries()) {
    for (const cls of prior.classes.filter(c => c.implemented && c.tier === 1)) {
      if (source.id.startsWith("trial_") && source.id !== "trial_" + cls.id) continue;
      const isZone = zones.some(z => z.id === source.id);
      for (const style of source.id === "hunt_brambleback" || isZone ? ["rend", "sweep"] : [index % 2 ? "rend" : "sweep"]) {
        const base = prior.items.find(i => i.classId === cls.id && i.slot === "weapon" && i.rarity === "epic" && i.id.startsWith(style === "rend" ? "precision" : "tempo"))!;
        const id = source.id + "_" + style + "_" + cls.id;
        const label = source.name + (style === "rend" ? " Rend" : " Sweep");
        const potencyBp = 2600 + index * 100;
        targets.push({ ...base, id, artworkBase: base.id, name: label + " " + ({ warrior: "Sword", monk: "Wraps", mage: "Staff", ranger: "Bow" }[cls.id] ?? "Weapon"),
          stats: { attack: 18 + index, hp: 12 }, tags: ["SIGNATURE", style === "rend" ? "SUSTAINED DAMAGE" : "GROUP DAMAGE"],
          signature: { source: source.id, minTier: isZone ? 15 : 1, baseBp: isZone ? 1800 : 1000, softAfter: isZone ? 3 : 5, riseBp: 700, hardAt: isZone ? 8 : source.id.startsWith("hunt_") ? 16 : 12,
            repeatBaseBp: isZone ? 2400 : 1600, repeatHardAt: isZone ? 6 : source.id.startsWith("hunt_") ? 12 : 9 },
          effect: style === "rend" ? { name: label, description: "Hits apply a 4-second wound for " + potencyBp / 100 + "% Attack per second. Stacks three times.",
            mechanics: [{ kind: "on_hit_dot", id, statusId: id, chanceBp: 10000, potencyBp, tickMs: 1000, durationMs: 4000, maxStacks: 3 }] }
          : { name: label, description: "Every second attack strikes two additional enemies for " + (potencyBp + 5000) / 100 + "% Attack.",
            mechanics: [{ kind: "nth_attack_split", id, every: 2, targets: 2, potencyBp: potencyBp + 5000, damageType: cls.damageType, appliesDots: 0 }] } });
      }
    }
  }
  return { ...prior, previousCatalog: prior, contentVersion: version,
    config: { ...prior.config, maxCharacterLevel: 40, levelXp: { steps: [...prior.config.levelXp.steps!, ...Array.from({ length: 10 }, (_, n) => 20000000 + 1000000 * n)] } },
    rarities: [...prior.rarities, { id: "mythic", name: "Mythic", order: 5, color: "#ff81bc", notable: true }],
    masteryTracks: prior.masteryTracks.map(extendTrack), items: [...prior.items, ...targets, ...[...prior.items, ...targets].flatMap(promotedGear)],
    soloBosses: prior.soloBosses!.map(b => ({ ...b, endless: { hpStep: 1800, dpsStep: 100, goldStep: 1200 } })),
    lootTables: [...prior.lootTables, { id: "spire_cache", dropChanceBp: 10000, maxRarity: "mythic", weights: { epic: 79, legendary: 20, mythic: 1 } }, ...zones.map(z => ({ ...prior.lootTables.find(t => t.id === z.bossLootTableId)!, id: z.id + "_elite", dropChanceBp: 1500 }))],
    zones: [...zones, ...prior.zones.filter(z => z.hidden)],
    hunts: prior.hunts!.map(h => h.rift ? { ...h, rift: { ...h.rift, scaling: [...h.rift.scaling, { level: 40, hpBudget: 60000, dpsBudget100: 6200 }] } } : h),
    talentTrees: prior.talentTrees!.map(tree => ({ ...tree, branches: tree.branches.map(extendPath) as TalentTreeDef["branches"], statTracks: tree.statTracks!.map(t => ({ ...t,
      ranks: Array.from({ length: t.group === "basic" ? 14 : 6 }, (_, i) => ({ ...t.ranks[0]!,
        id: t.ranks[0]!.id.replace(/_1$/, "_" + (i + 1)), name: t.name + " " + (i + 1) })) })) })),
  };
}
