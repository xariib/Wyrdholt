/** Fixed-primary player for the level-40 study. No state outside the save and caller's visit sets. */
import {
  ASHEN_KING_ID, TALENT_TIER_LEVELS, activeBossAttempt, applyCommand, bossProgress, canUseItem,
  currentBuild, dailyHuntsAt, findInstance, forgeCeiling, masteryRank, previewBulkSalvage,
  reservedInstanceIds, resolveHeroStats, riftUnlocked, riftWindowAt,
} from "@emberbound/game-core";
import { SLOT_ORDER } from "@emberbound/shared-types";

function train(profile, content, send, choices) {
  const { activeClassId: classId, level, huntTalentClasses, talents } = profile.character;
  const tree = content.talentTrees.get(classId);
  const path = tree.branches[0];
  const nodes = path.nodes.slice(0, TALENT_TIER_LEVELS.filter(required => level >= required).length);
  if (nodes.length && huntTalentClasses?.includes(classId)) nodes.push(path.hunt[0]);
  const stats = ["attack", "hp", "armor"].flatMap(key =>
    tree.statTracks.find(track => track.ranks[0].stats?.[key]).ranks).slice(0, level);
  const selected = profile.pending?.talents?.[classId] ?? talents?.[classId] ?? [];
  const skill = nodes.some(n => !selected.includes(n.id));
  const stat = stats.some(n => !selected.includes(n.id));
  if (skill || stat) {
    send({ type: "setTalents", classId, talentIds: [...nodes, ...stats].map(n => n.id).sort() });
    if (skill) choices.add("skill");
    if (stat) choices.add("stat");
  }
  if (profile.rift) {
    const rank = art => profile.rift.ranks[art.id] ?? 0;
    const next = [...content.riftArts.values()].filter(art => art.classId === classId)
      .sort((a, b) => rank(a) - rank(b))
      .find(art => art.ranks[rank(art)]?.cost <= profile.rift.shards);
    if (next) {
      send({ type: "attuneRiftArt", artId: next.id, rank: rank(next) + 1 });
      choices.add("art");
    }
  }
  return skill || stat;
}

function reviewGear(profile, content, send, choices, reconsider) {
  const config = content.snapshot.forgeConfig;
  const cap = forgeCeiling(profile, config);
  const protectedIds = reservedInstanceIds(profile);
  for (const id of profile.itemLocks?.lockedInstanceIds ?? []) protectedIds.add(id);
  const retained = new Map(), instances = new Map(), groups = new Map();
  const classId = profile.character.activeClassId;
  // Keep the first copy of every usable base item. Worn, queued, saved and
  // locked copies always stay protected, even when they are duplicates.
  function collect(copy) {
    const item = content.item(copy.baseId);
    if (!canUseItem(item, classId, copy)) return;
    instances.set(copy.id, copy);
    if (!retained.has(item.id)) retained.set(item.id, copy);
    else if (!protectedIds.has(copy.id)) {
      const key = item.rarity + "/" + item.slot;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(copy.id);
    }
  }
  for (const copy of profile.inventory.instances) collect(copy);
  const surplus = [];
  // A newly forged duplicate may be used at the next tier on this visit.
  for (const [tier, rarity] of config.rarities.entries()) {
    const recipe = config.recipes[rarity];
    for (const slot of SLOT_ORDER) {
      const ids = groups.get(rarity + "/" + slot);
      if (!ids) continue;
      let start = 0;
      while (recipe && tier < cap && start + recipe.count <= ids.length && profile.gold >= recipe.gold) {
        const { forge } = send({ type: "forge", input: {
          configVersion: config.version, transactionId: profile.forge?.nextTransactionId ?? 1,
          rarity, slot, instanceIds: ids.slice(start, start + recipe.count),
        } });
        start += recipe.count;
        collect(findInstance(profile, forge.outputInstanceId));
      }
      // Keep at most one future recipe per slot and tier when short on Gold or a zone unlock.
      surplus.push(...ids.slice(start + (recipe?.count ?? 0)));
    }
  }
  if (surplus.length) {
    const quote = previewBulkSalvage(profile, content, surplus);
    if (!quote.ok) throw new Error(quote.error);
    const { rulesVersion, copies, gold } = quote.bulkSalvage;
    send({ type: "bulkSalvage", input: { rulesVersion, copies, expectedGold: gold } });
  }

  const build = currentBuild(profile);
  Object.assign(build.equipment, profile.pending?.equipment);
  if (profile.pending?.talents?.[classId]) {
    build.talentIds = profile.pending.talents[classId];
    if (profile.character.huntTalentClasses?.includes(classId)) build.huntTalentPoint = true;
  }
  if (profile.pending?.riftArts?.[classId]) build.riftArt = profile.pending.riftArts[classId];
  // Same heuristic as model-player.ts. Reuse the instance map for all candidates.
  function score() {
    const stats = resolveHeroStats(content, build, instances);
    const d = stats.display;
    const dps = d.attack * (d.attackRateMilli / 1000) * (1 + d.critBp / 10_000 * 0.5);
    const effects = stats.activeEffects.filter(e => e.source === "item").length;
    return dps * Math.sqrt(d.hp * (1 + d.armor / 100)) * (1 + 0.08 * effects);
  }
  const candidates = new Map(), reviewed = [];
  for (const copy of retained.values()) {
    const { slot } = content.item(copy.baseId);
    if (copy.isNew) reviewed.push(copy.id);
    if (!copy.isNew && !reconsider && build.equipment[slot] !== undefined) continue;
    if (!candidates.has(slot)) candidates.set(slot, []);
    candidates.get(slot).push(copy.id);
  }
  for (const slot of SLOT_ORDER) {
    const ids = candidates.get(slot);
    if (!ids) continue;
    const worn = build.equipment[slot];
    let best = worn, bestScore = worn === undefined ? -Infinity : score();
    for (const id of ids) {
      if (id === worn) continue;
      build.equipment[slot] = id;
      const value = score();
      if (value > bestScore) { best = id; bestScore = value; }
    }
    build.equipment[slot] = best;
    if (best !== worn) {
      send({ type: "equip", slot, instanceId: best });
      choices.add("gear");
    }
  }
  if (reviewed.length) send({ type: "markReviewed", instanceIds: reviewed });
}

/** Repeated Farm, challenge retries and duplicate drops are not new choices. */
export function decide(profile, content, now, remainingMs, attempted, choices) {
  const { adventure, character, uniqueEncounters } = profile;
  if (adventure.activity === "push" || activeBossAttempt(profile) || uniqueEncounters?.active
    || uniqueEncounters?.preparation || remainingMs <= 0) return;
  const send = command => {
    const result = applyCommand(profile, content, command, { contentTimeMs: now, forgeConfig: content.snapshot.forgeConfig });
    if (!result.ok) throw new Error(`${command.type}: ${result.error}`);
    return result;
  };
  const changed = train(profile, content, send, choices);
  const review = () => `bag/${profile.inventory.nextInstanceId}/${forgeCeiling(profile, content.snapshot.forgeConfig)}`;
  if (changed || !attempted.has(review())) {
    reviewGear(profile, content, send, choices, changed);
    attempted.add(review());
  }
  const next = content.snapshot.zones.find(z => z.implemented && !z.hidden
    && adventure.zones[z.id]?.unlocked && !adventure.zones[z.id].cleared);
  if (next && !attempted.has(next.id)) {
    const fresh = adventure.zones[next.id].bestStage === 0;
    send({ type: "startPush", zoneId: next.id });
    attempted.add(next.id);
    if (fresh) choices.add("zone");
    return;
  }
  if (remainingMs >= content.snapshot.config.maxFightMs) {
    const day = riftWindowAt(now).index;
    for (const hunt of dailyHuntsAt(content, now)) {
      const { id, unlockZoneId } = hunt.boss;
      if (attempted.has(id) || !(hunt.rift ? riftUnlocked(profile) : adventure.zones[unlockZoneId]?.cleared)) continue;
      const progress = bossProgress(profile, id);
      if (progress?.huntCompletedDay === day) continue;
      const fresh = !progress?.attemptCount;
      send({ type: "startBoss", bossId: id, tier: 1, autoPush: false });
      attempted.add(id);
      if (fresh) choices.add("hunt");
      return;
    }
    const cls = character.activeClassId;
    const promotion = content.promotions.get(cls);
    const bosses = [content.soloBosses.get(ASHEN_KING_ID)];
    if (character.level >= promotion.level && masteryRank(content, cls, character.masteryXp[cls] ?? 0) >= promotion.mastery) {
      bosses.push(promotion.boss);
    }
    for (const boss of bosses) {
      const progress = bossProgress(profile, boss.id);
      const tier = (progress?.highestClearedTier ?? 0) + 1;
      const key = boss.id + "/" + tier;
      if (attempted.has(key) || tier > boss.tiers.length || !adventure.zones[boss.unlockZoneId]?.cleared) continue;
      const fresh = progress?.lastResult?.tier !== tier;
      send({ type: "startBoss", bossId: boss.id, tier, autoPush: false });
      attempted.add(key);
      if (fresh) choices.add("tier");
      return;
    }
  }
  if (adventure.activity === "idle") {
    const zones = content.snapshot.zones.filter(z => z.implemented && !z.hidden);
    const farm = zones.findLast(z => adventure.zones[z.id]?.cleared) ?? zones[0];
    send({ type: "startFarm", zoneId: farm.id });
  }
}
