/** Fresh-profile, headless solo completion run. Usage: node --import tsx tools/sim/completion.mjs [class] [seed] [days] [model|once|twice] */
import { CONTENT, FORGE_V1 } from "@emberbound/game-content";
import {
  ASHEN_KING_ID, ContentIndex, FightCache, activeBossAttempt, advanceGame, applyCommand,
  bossProgress, canUseItem, createProfile, eligibleForgeIds, forgeCeiling, huntWeekAt,
  masteryRank, promotionCleared, simulateOffline, TALENT_TIER_LEVELS, talentPoints,
} from "@emberbound/game-core";
import { SLOT_ORDER } from "@emberbound/shared-types";
import { schedule, scoreEquipment } from "./model-player.ts";

const [primary = "warrior", seedArg = "1", daysArg = "60", pattern = "model"] = process.argv.slice(2);
const alternate = { warrior: "mage", mage: "warrior", ranger: "monk", monk: "ranger" }[primary];
const seed = Number(seedArg);
const days = Number(daysArg);
if (!alternate || !Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff || !Number.isSafeInteger(days) || days < 0) {
  throw new Error("Expected a playable class, a uint32 seed, and a nonnegative day limit.");
}

const MIN = 60_000;
const base = Date.UTC(2026, 10, 28);
const sessions = schedule(days, pattern);
const installed = base + sessions[0].startMs;
const content = new ContentIndex(CONTENT);
const zones = CONTENT.zones.filter(z => z.implemented && !z.hidden).sort((a, b) => a.order - b.order);
const kingTiers = content.soloBosses.get(ASHEN_KING_ID).tiers.length;
const profile = createProfile(content, { name: "Simulation", activeClassId: primary, alternateClassId: alternate, masterSeed: seed, nowWallMs: installed });
const cache = new FightCache(4);
const bossCache = new WeakMap();
const milestones = {};
let now = installed;
let foreground = 0;

// Visible time is the player's return for an offline clear and the event time during an open session.
function record(key, wall, active) {
  milestones[key] ??= { elapsedMs: wall - installed, foregroundMs: active, level: profile.character.level };
}

function command(action) {
  const result = applyCommand(profile, content, action, { contentTimeMs: now, forgeConfig: FORGE_V1 });
  if (!result.ok) throw new Error(`${action.type}: ${result.error}`);
  return result;
}

function equip(classId) {
  const equipment = { ...profile.equipment, ...profile.pending?.equipment };
  const candidates = new Map();
  for (const copy of profile.inventory.instances) {
    const item = content.item(copy.baseId);
    if (canUseItem(item, classId) && !candidates.has(item.id)) candidates.set(item.id, copy.id);
  }
  for (const slot of SLOT_ORDER) {
    const current = equipment[slot];
    let best = current;
    let bestScore = current === undefined ? -Infinity : scoreEquipment(profile, content, equipment);
    for (const [baseId, id] of candidates) {
      if (content.item(baseId).slot !== slot || id === current) continue;
      const value = scoreEquipment(profile, content, { ...equipment, [slot]: id });
      if (value > bestScore) {
        best = id;
        bestScore = value;
      }
    }
    if (best !== current) {
      command({ type: "equip", slot, instanceId: best });
      equipment[slot] = best;
    }
  }
}

function reviewBuild(classId) {
  const level = profile.character.level;
  const tree = content.talentTrees.get(classId);
  const points = talentPoints(level, profile.character.huntTalentClasses?.includes(classId));
  const tiers = TALENT_TIER_LEVELS.filter(required => level >= required).length;
  const ids = tree.branches.flatMap(branch => branch.nodes.slice(0, tiers).map(node => node.id)).slice(0, points).sort();
  const selected = profile.pending?.talents?.[classId] ?? profile.character.talents?.[classId] ?? [];
  if (selected.join() !== ids.join()) command({ type: "setTalents", classId, talentIds: ids });
  equip(classId);
  const ceiling = forgeCeiling(profile, FORGE_V1);
  const classIds = new Set(profile.inventory.instances
    .filter(copy => canUseItem(content.item(copy.baseId), classId))
    .map(copy => copy.id));
  let forged = false;
  for (const rarity of FORGE_V1.rarities.slice(0, Math.max(0, ceiling))) {
    const recipe = FORGE_V1.recipes[rarity];
    for (const slot of SLOT_ORDER) {
      const eligible = eligibleForgeIds(profile, content, slot, rarity).filter(id => classIds.has(id));
      for (let i = 0; i + recipe.count <= eligible.length && profile.gold >= recipe.gold; i += recipe.count) {
        const input = { slot, rarity, transactionId: profile.forge?.nextTransactionId ?? 1,
          configVersion: FORGE_V1.version, instanceIds: eligible.slice(i, i + recipe.count) };
        const result = command({ type: "forge", input });
        classIds.add(result.forge.outputInstanceId);
        forged = true;
      }
    }
  }
  if (forged) equip(classId);
}

function farm() {
  const target = zones.findLast(z => profile.adventure.zones[z.id]?.cleared) ?? zones[0];
  command({ type: "startFarm", zoneId: target.id });
}

function decide(attempted, remaining) {
  if (activeBossAttempt(profile) || profile.adventure.activity === "push") return;
  if (promotionCleared(profile, primary) && profile.ashenKing?.highestClearedTier === kingTiers &&
      profile.character.activeClassId === primary) {
    command({ type: "setActiveClass", classId: alternate });
    if (profile.character.activeClassId !== alternate) return; // Queued until the fight ends.
  }
  const id = profile.character.activeClassId;
  const rank = masteryRank(content, id, profile.character.masteryXp[id] ?? 0);
  reviewBuild(id);
  const nextZone = zones.find(z => profile.adventure.zones[z.id]?.unlocked && !profile.adventure.zones[z.id]?.cleared);
  if (nextZone && !attempted.has(nextZone.id)) {
    attempted.add(nextZone.id);
    command({ type: "startPush", zoneId: nextZone.id });
    return;
  }
  // Leave enough foreground time to finish a boss fight before the next offline settlement.
  if (remaining < CONTENT.config.maxFightMs) return;
  const promotion = content.promotions.get(id);
  const bosses = [...content.hunts.values()]
    .filter(h => bossProgress(profile, h.boss.id)?.huntCompletedWeek !== huntWeekAt(now))
    .map(h => h.boss);
  if (profile.character.level >= promotion.level && rank >= promotion.mastery) bosses.push(promotion.boss);
  bosses.push(content.soloBosses.get(ASHEN_KING_ID));
  for (const boss of bosses) {
    const tier = (bossProgress(profile, boss.id)?.highestClearedTier ?? 0) + 1;
    const key = `${boss.id}/${tier}`;
    if (tier > boss.tiers.length || !profile.adventure.zones[boss.unlockZoneId]?.cleared || attempted.has(key)) continue;
    attempted.add(key);
    command({ type: "startBoss", bossId: boss.id, tier, autoPush: false });
    return;
  }
  if (profile.adventure.activity === "idle") farm();
}

for (const session of sessions) {
  const start = base + session.startMs;
  if (start > now) {
    simulateOffline(profile, content, start - now, now, { onEvent(e) {
      if (e.type === "zoneCleared" && e.firstClear) record(e.zoneId, start, foreground);
    } });
  }
  now = start;
  const attempted = new Set();
  let shouldDecide = true;
  for (let t = 0; t < session.lengthMs; t += 30_000) {
    if (t % (5 * MIN) === 0) { attempted.clear(); shouldDecide = true; }
    if (shouldDecide) decide(attempted, session.lengthMs - t);
    const boss = activeBossAttempt(profile)?.record.encounter.bossId;
    const simBefore = profile.clock.simulatedMs;
    function mark(key) {
      const delta = profile.clock.simulatedMs - simBefore;
      record(key, now + delta, foreground + delta);
    }
    shouldDecide = false;
    advanceGame(profile, content, 30_000, { contentTimeMs: now, offline: false, cache, bossCache,
      onEvent(e) {
        if (e.type === "zoneCleared" && e.firstClear) mark(e.zoneId);
        if (e.type === "runEnded" && e.result.mode === "push") shouldDecide = true;
      },
      onBossResult(r) {
        if (r.outcome === "victory") mark(`${boss}/${r.tier}`);
        shouldDecide = true;
      },
    });
    foreground += 30_000;
    now += 30_000;
    if (profile.adventure.activity === "idle" && !activeBossAttempt(profile)) farm();
    if (promotionCleared(profile, alternate)) break;
  }
  if (promotionCleared(profile, alternate)) break;
}

console.log(JSON.stringify({ primary, alternate, seed, pattern, daysLimit: days, elapsedMs: now - installed,
  foregroundMs: foreground, milestones, highestKingTier: profile.ashenKing?.highestClearedTier ?? 0 }));
