/** Usage: node --import tsx tools/sim/completion.mjs [class] [seed] [days] [model|once|twice|twoweekly] [YYYY-MM-DD] [content version] [gear|sparring] */
import { CONTENT, FORGE_V1 } from "@emberbound/game-content";
import {
  ASHEN_KING_ID, ContentIndex, FightCache, MAX_TALENT_POINTS, activeBossAttempt, advanceGame, applyCommand,
  applyPendingBuild, bossProgress, canUseItem, cloneProfile, createProfile, currentSeason, eligibleForgeIds, forgeCeiling, dailyHuntsAt,
  findInstance, masteryRank, previewBulkSalvage, promotionCleared, reservedInstanceIds, seasonTierOpenAt,
  prepareSparringFight, riftUnlocked, riftWindowAt, simulateOffline, TALENT_TIER_LEVELS, talentPoints,
} from "@emberbound/game-core";
import { SLOT_ORDER } from "@emberbound/shared-types";
import { schedule, scoreEquipment } from "./model-player.ts";

const [primary = "warrior", seedArg = "1", daysArg = "150", pattern = "model", startDate = "2026-11-28",
  version = CONTENT.contentVersion, tactic = "gear"] = process.argv.slice(2);
const alternate = { warrior: "mage", mage: "warrior", ranger: "monk", monk: "ranger" }[primary];
const seed = Number(seedArg);
const days = Number(daysArg);
if (!alternate || !Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff || !Number.isSafeInteger(days) || days < 0) {
  throw new Error("Expected a playable class, a uint32 seed, and a nonnegative day limit.");
}

const MIN = 60_000;
const base = Date.parse(startDate + "T00:00:00Z");
if (!Number.isFinite(base) || new Date(base).toISOString().slice(0, 10) !== startDate) throw new Error("Expected a UTC start date in YYYY-MM-DD format.");
const sessions = schedule(days, pattern, base);
const installed = base + sessions[0].startMs;
const content = new ContentIndex(CONTENT).forFightVersion(version);
if (content.snapshot.contentVersion !== version) throw new Error(`Unknown content version: ${version}`);
if (!["gear", "sparring"].includes(tactic) || (tactic === "sparring" && !content.snapshot.sparringRules)) throw new Error("Choose an available equipment tactic.");
if (content.usesMasteryTalents) throw new Error("This completion model requires the character-level skill trees.");
const zones = content.snapshot.zones.filter(z => z.implemented && !z.hidden).sort((a, b) => a.order - b.order);
const kingTiers = content.soloBosses.get(ASHEN_KING_ID).tiers.length;
const profile = createProfile(content, { name: "Simulation", activeClassId: primary, alternateClassId: alternate, masterSeed: seed, nowWallMs: installed });
const cache = new FightCache(4);
const bossCache = new WeakMap();
const milestones = {};
const classes = [primary, alternate];
const arts = [...content.riftArts.values()].filter(art => classes.includes(art.classId));
const riftWins = [];
const catalogs = new Map(classes.map(id => [id, content.snapshot.items.filter(item => canUseItem(item, id) && !item.dungeonId)]));
const skillsTried = new Map(classes.map(id => [id, new Set()]));
const forgeCounts = Object.fromEntries(Object.keys(FORGE_V1.recipes).map(rarity => [rarity, 0]));
const pushFailures = Object.fromEntries(zones.map(z => [z.id, 0]));
const seasonGoals = [...content.seasons.values()].map(season => `${season.boss.id}/${season.boss.tiers.length}`);
const permanentGoals = [...zones.map(z => z.id), `${ASHEN_KING_ID}/${kingTiers}`, "levelCap", "forgeRecipes",
  ...arts.map(art => art.id), ...classes.flatMap(id => [`trial_${id}/1`, `gear/${id}`, `mastery/${id}`, `skills/${id}`,
    ...[...content.hunts.values()].map(h => `${h.boss.id}/${id}`)])];
let now = installed;
let foreground = 0;
const rehearsals = { tests: 0, changes: 0, firstChange: null };

// Visible time is the player's return for an offline clear and the event time during an open session.
function record(key, wall = now, active = foreground) {
  milestones[key] ??= { elapsedMs: wall - installed, foregroundMs: active, level: profile.character.level };
}

function checkProgress() {
  const owned = new Set(profile.inventory.instances.map(copy => copy.baseId));
  for (const art of arts) if (profile.rift?.ranks[art.id] === art.ranks.length) record(art.id);
  for (let l=1;l<=profile.character.level;l++) record(`level/${l}`);
  if (profile.character.level === content.snapshot.config.maxCharacterLevel) record("levelCap");
  if (Object.values(forgeCounts).every(count => count > 0)) record("forgeRecipes");
  for (const id of classes) {
    const tree = content.talentTrees.get(id);
    const tried = skillsTried.get(id);
    const allocated = profile.character.talents?.[id] ?? [];
    for (const node of allocated) tried.add(node);
    const allSkills = tree.branches.flatMap(branch => branch.nodes);
    if (allocated.filter(id=>!id.includes("_stat_")).length === MAX_TALENT_POINTS && allSkills.every(node => tried.has(node.id))) record(`skills/${id}`);
    const track = content.track(content.classDef(id).masteryTrackId);
    if (masteryRank(content, id, profile.character.masteryXp[id]) === track.maxRank) record(`mastery/${id}`);
    if (catalogs.get(id).every(item => owned.has(item.id))) record(`gear/${id}`);
  }
  if (permanentGoals.every(key => milestones[key])) record("permanentComplete");
  if (milestones.permanentComplete && seasonGoals.every(key => milestones[key])) record("complete");
}

function finished() {
  return !!milestones.permanentComplete && [...content.seasons.values()].every(season =>
    now >= season.endMs || milestones[`${season.boss.id}/${season.boss.tiers.length}`]);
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

function skillPlan(tree, path, tiers, points, stat) {
  if (path.hunt) return [...path.nodes.slice(0,tiers),
    ...(tiers && points>tiers ? [path.hunt[0]] : []),...stat.ranks.slice(0,profile.character.level)].map(node=>node.id).sort();
  const other = tree.branches.find(branch => branch !== path);
  const secondary = stat ? stat.ranks : other.nodes.slice(0, tiers);
  return [...path.nodes.slice(0, tiers), ...secondary].slice(0, points).map(node => node.id).sort();
}

function applySkills(player, tree, ids) {
  const classId = tree.classId;
  const selected = player.pending?.talents?.[classId] ?? player.character.talents?.[classId] ?? [];
  if (selected.join() === ids.join()) return;
  const spend = talentIds => {
    const result = applyCommand(player, content, { type: "setTalents", classId, talentIds }, { contentTimeMs: now });
    if (!result.ok) throw new Error(result.error);
  };
  if (tree.statTracks && selected.some(id => !ids.includes(id))) spend([]);
  spend(ids);
}

function spendSkills(classId, preferSecondPath = false) {
  const level = profile.character.level;
  const tree = content.talentTrees.get(classId);
  const points = talentPoints(level, profile.character.huntTalentClasses?.includes(classId));
  const tiers = TALENT_TIER_LEVELS.filter(required => level >= required).length;
  // Once the first capstone has actually applied, respec to learn the other one too.
  const tried = skillsTried.get(classId);
  const chosen = preferSecondPath ? tree.branches[1] : tree.branches.find(b=>!tried.has(b.nodes.at(-1).id)) ?? tree.branches[0];
  const stat = tree.statTracks?.find(track => !tried.has(track.ranks.at(-1).id)) ?? tree.statTracks?.[0];
  applySkills(profile, tree, skillPlan(tree, chosen, tiers, points, stat));
}

function reviewBuild(classId) {
  // Open up both play styles before buying the higher ranks. A purchase equips the art.
  if (profile.rift) {
    const rank = art => profile.rift.ranks[art.id] ?? 0;
    const choices = arts.filter(art => rank(art) < art.ranks.length)
      .sort((a, b) => rank(a) - rank(b) || Number(b.classId === classId) - Number(a.classId === classId));
    const next = choices.find(art => art.ranks[rank(art)].cost <= profile.rift.shards);
    if (next) {
      const target = rank(next) + 1;
      command({ type: "attuneRiftArt", artId: next.id, rank: target });
      record(`art/${next.id}/${target}`);
    }
  }
  for (const id of classes) spendSkills(id);
  equip(classId);
  const ceiling = forgeCeiling(profile, FORGE_V1);
  // Keep one of every named piece, even when a better variant is already equipped.
  const retained = new Set();
  const materials = new Set();
  function collect(baseId, instanceId) {
    if (retained.has(baseId)) materials.add(instanceId);
    else retained.add(baseId);
  }
  for (const copy of profile.inventory.instances) {
    if (canUseItem(content.item(copy.baseId), classId)) collect(copy.baseId, copy.id);
  }
  if (milestones.forgeRecipes && catalogs.get(classId).every(item => item.huntId || retained.has(item.id))) {
    if (materials.size >= 100) {
      const protectedIds = reservedInstanceIds(profile);
      const surplus = [...materials].filter(id => !protectedIds.has(id));
      const preview = previewBulkSalvage(profile, content, surplus);
      if (!preview.ok) throw new Error(preview.error);
      const { rulesVersion, copies, gold } = preview.bulkSalvage;
      command({ type: "bulkSalvage", input: { rulesVersion, copies, expectedGold: gold } });
    }
    return;
  }
  let forged = false;
  for (const rarity of FORGE_V1.rarities.slice(0, Math.max(0, ceiling))) {
    const recipe = FORGE_V1.recipes[rarity];
    for (const slot of SLOT_ORDER) {
      const eligible = eligibleForgeIds(profile, content, slot, rarity).filter(id => materials.has(id));
      for (let i = 0; i + recipe.count <= eligible.length && profile.gold >= recipe.gold; i += recipe.count) {
        const input = { slot, rarity, transactionId: profile.forge?.nextTransactionId ?? 1,
          configVersion: FORGE_V1.version, instanceIds: eligible.slice(i, i + recipe.count) };
        const result = command({ type: "forge", input });
        collect(result.forge.outputBaseId, result.forge.outputInstanceId);
        forgeCounts[rarity]++;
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

// The practice screen reveals the result before playback ends. Compare the best available
// rarity in each weapon style, then commit one actual equip before starting the ranked fight.
function rehearseKing(classId, tier) {
  const target = { bossId: ASHEN_KING_ID, tier };
  const trial = cloneProfile(profile);
  applyPendingBuild(trial, content);
  const current = trial.equipment.weapon;
  const byStyle = new Map();
  for (const copy of trial.inventory.instances) {
    const item = content.item(copy.baseId);
    if (item.slot !== "weapon" || !canUseItem(item, classId)) continue;
    const style = item.tags.find(tag => ["PRECISION", "TEMPO", "BULWARK"].includes(tag));
    if (!style) continue;
    const rarity = content.rarity(item.rarity).order;
    if (!byStyle.has(style) || byStyle.get(style).rarity < rarity) byStyle.set(style, { id: copy.id, rarity });
  }
  let best, original;
  for (const id of new Set([current, ...[...byStyle.values()].map(pick => pick.id)])) {
    if (id !== current) {
      const result = applyCommand(trial, content, { type: "equip", slot: "weapon", instanceId: id }, { contentTimeMs: now });
      if (!result.ok) throw new Error(result.error);
      applyPendingBuild(trial, content);
    }
    const { outcome, durationMs, enemies } = prepareSparringFight(trial, content, target).summary;
    const score = outcome === "victory" ? durationMs : content.snapshot.config.maxFightMs + enemies[0].hp100;
    const pick = { id, score, outcome, durationMs, enemyHp100: enemies[0].hp100 };
    if (id === current) original = pick;
    if (!best || pick.score < best.score) best = pick;
    rehearsals.tests++;
  }
  if (best.id !== current) {
    command({ type: "equip", slot: "weapon", instanceId: best.id });
    rehearsals.changes++;
    rehearsals.firstChange ??= { elapsedMs: now - installed, classId, tier,
      from: { ...original, weapon: current && findInstance(profile, current).baseId },
      to: { ...best, weapon: findInstance(profile, best.id).baseId } };
  }
}

function decide(attempted, remaining) {
  if (activeBossAttempt(profile) || profile.adventure.activity === "push") return;
  const current = profile.character.activeClassId;
  const other = current === primary ? alternate : primary;
  if (promotionCleared(profile, current)) {
    const owned = new Set(profile.inventory.instances.map(copy => copy.baseId));
    const needsGear = cls => catalogs.get(cls).some(item => (item.minFindLevel ?? 1) <= profile.character.level && !owned.has(item.id));
    if (!promotionCleared(profile, other) || (!needsGear(current) && needsGear(other))) {
      command({ type: "setActiveClass", classId: other });
      if (profile.character.activeClassId !== other) return;
    }
  }
  const id = profile.character.activeClassId;
  const rank = masteryRank(content, id, profile.character.masteryXp[id] ?? 0);
  reviewBuild(id);
  const rift = dailyHuntsAt(content, now).find(h => h.rift);
  if (rift && remaining >= content.snapshot.config.maxFightMs && riftUnlocked(profile) && !attempted.has(rift.boss.id)
    && bossProgress(profile, rift.boss.id)?.huntCompletedDay !== riftWindowAt(now).index
    && (!milestones[`${rift.boss.id}/${id}`] || arts.some(art => !milestones[art.id]))) {
    attempted.add(rift.boss.id);
    command({ type: "startBoss", bossId: rift.boss.id, tier: 1, autoPush: false });
    return;
  }
  const nextZone = zones.find(z => profile.adventure.zones[z.id]?.unlocked && !profile.adventure.zones[z.id]?.cleared);
  if (nextZone && !attempted.has(nextZone.id)) {
    attempted.add(nextZone.id);
    command({ type: "startPush", zoneId: nextZone.id });
    return;
  }
  // Leave enough foreground time to finish a boss fight before the next offline settlement.
  if (remaining < content.snapshot.config.maxFightMs) return;
  const promotion = content.promotions.get(id);
  const bosses = [];
  const season = currentSeason(content, now);
  if (season) {
    const tier = (bossProgress(profile, season.boss.id)?.highestClearedTier ?? 0) + 1;
    if (now >= seasonTierOpenAt(season, tier)) bosses.push(season.boss);
  }
  for (const hunt of dailyHuntsAt(content, now)) {
    if (hunt.rift) continue;
    if (!milestones[`${hunt.boss.id}/${id}`] && bossProgress(profile, hunt.boss.id)?.huntCompletedDay !== riftWindowAt(now).index) bosses.push(hunt.boss);
  }
  if (profile.character.level >= promotion.level && rank >= promotion.mastery) bosses.push(promotion.boss);
  bosses.push(content.soloBosses.get(ASHEN_KING_ID));
  for (const boss of bosses) {
    const tier = (bossProgress(profile, boss.id)?.highestClearedTier ?? 0) + 1;
    const key = `${boss.id}/${tier}`;
    if (tier > boss.tiers.length || !profile.adventure.zones[boss.unlockZoneId]?.cleared || attempted.has(key)) continue;
    attempted.add(key);
    // Deep Fangs pierces boss armor. Mirrorcraft replenishes the Mage's ward during long fights.
    if (tier >= 3 && (id === "ranger" || id === "mage")) spendSkills(id, true);
    if (tactic === "sparring" && boss.id === ASHEN_KING_ID && tier >= 3) rehearseKing(id, tier);
    command({ type: "startBoss", bossId: boss.id, tier, autoPush: false });
    return;
  }
  farm();
}

function adventureEvent(e, wall, active) {
  if (e.type === "runEnded" && e.result.mode === "push" && e.result.kind !== "cleared") pushFailures[e.result.zoneId]++;
  if (e.type !== "zoneCleared" || !e.firstClear) return;
  record(e.zoneId, wall, active);
  const cls = profile.character.activeClassId;
  milestones[e.zoneId].mastery = masteryRank(content, cls, profile.character.masteryXp[cls]);
  milestones[e.zoneId].gear = Object.values(profile.equipment).map(id => findInstance(profile, id).baseId);
}

for (const session of sessions) {
  const start = base + session.startMs;
  if (start > now) {
    simulateOffline(profile, content, start - now, now, { onEvent: e => adventureEvent(e, start, foreground) });
  }
  now = start;
  checkProgress();
  if (finished()) break;
  const attempted = new Set();
  let shouldDecide = true;
  for (let t = 0; t < session.lengthMs; t += 30_000) {
    if (t % (5 * MIN) === 0) { attempted.clear(); shouldDecide = true; }
    if (shouldDecide) decide(attempted, session.lengthMs - t);
    const boss = activeBossAttempt(profile)?.record.encounter.bossId;
    const fighter = profile.character.activeClassId;
    const simBefore = profile.clock.simulatedMs;
    function mark(key) {
      const delta = profile.clock.simulatedMs - simBefore;
      record(key, now + delta, foreground + delta);
    }
    shouldDecide = false;
    advanceGame(profile, content, 30_000, { contentTimeMs: now, offline: false, cache, bossCache,
      onEvent(e) {
        const delta = profile.clock.simulatedMs - simBefore;
        adventureEvent(e, now + delta, foreground + delta);
        if (e.type === "runEnded" && e.result.mode === "push") shouldDecide = true;
      },
      onBossResult(r) {
        if (r.outcome === "victory") {
          mark(`${boss}/${r.tier}`);
          if (r.huntRewardId !== undefined) mark(`${boss}/${fighter}`);
          if (content.hunts.get(boss)?.rift) riftWins.push({ boss, fighter, level: profile.character.level, elapsedMs: now - installed, balance: profile.rift.shards });
        }
        shouldDecide = true;
      },
    });
    foreground += 30_000;
    now += 30_000;
    if (profile.adventure.activity === "idle" && !activeBossAttempt(profile)) farm();
    checkProgress();
    if (finished()) break;
  }
  if (finished()) break;
}

const owned = new Set(profile.inventory.instances.map(copy => copy.baseId));
const collection = Object.fromEntries(classes.map(id => {
  const missing = catalogs.get(id).filter(item => !owned.has(item.id)).map(item => item.id);
  return [id, { owned: catalogs.get(id).length - missing.length, total: catalogs.get(id).length, missing }];
}));

// A controlled post-campaign comparison using only copies the player actually collected.
const weaponTrials = [];
const skillTrials = [];
const artTrials = [];
if (milestones.permanentComplete && content.snapshot.sparringRules?.length) {
  const classId = profile.character.activeClassId;
  const opponents = [[{ bossId: ASHEN_KING_ID, tier: kingTiers }], [{ zoneId: "ashen_mountains", stageIndex: 8 }, "sparring_endurance"]];
  function measure(trial, selection, targets = opponents) {
    return targets.map(([target, rule]) => {
      const { summary } = prepareSparringFight(trial, content, target, rule);
      return { classId, ...selection, target, rule, outcome: summary.outcome, durationMs: summary.durationMs,
        hpLeft: summary.hero.hp100, maxHp: summary.hero.maxHp100, enemyHpLeft: summary.enemies.reduce((sum, enemy) => sum + enemy.hp100, 0) };
    });
  }
  for (const art of arts.filter(art => art.classId === classId)) {
    const trial = cloneProfile(profile), rank = trial.rift.ranks[art.id];
    const selected = applyCommand(trial, content, { type: "attuneRiftArt", artId: art.id, rank }, { contentTimeMs: now });
    if (!selected.ok) throw new Error(selected.error);
    const rifts = [...content.hunts.values()].filter(h => h.rift).map(h => [{ bossId: h.boss.id, tier: 1 }]);
    artTrials.push(...measure(trial, { art: art.name, rank }, [...opponents, ...rifts]));
  }
  for (const style of ["precision", "tempo", "bulwark"]) {
    const weapon = profile.inventory.instances.find(copy => {
      const item = content.item(copy.baseId);
      return item.classId === classId && item.slot === "weapon" && item.rarity === "legendary" && item.id.startsWith(style + "_");
    });
    const trial = cloneProfile(profile);
    const equipped = applyCommand(trial, content, { type: "equip", slot: "weapon", instanceId: weapon.id }, { contentTimeMs: now });
    if (!equipped.ok) throw new Error(equipped.error);
    weaponTrials.push(...measure(trial, { weapon: weapon.baseId }));
  }
  const tree = content.talentTrees.get(classId);
  for (const focus of tree.branches) {
    const trial = cloneProfile(profile);
    applySkills(trial, tree, skillPlan(tree, focus, focus.nodes.length, MAX_TALENT_POINTS, tree.statTracks?.[0]));
    skillTrials.push(...measure(trial, { path: focus.name }));
  }
}
console.log(JSON.stringify({ primary, alternate, seed, pattern, startDate, tactic, rehearsals, contentVersion: version, daysLimit: days,
  elapsedMs: now - installed, foregroundMs: foreground, milestones, complete: !!milestones.complete,
  missingGoals: [...permanentGoals, ...seasonGoals].filter(key => !milestones[key]), collection, forgeCounts, pushFailures,
  highestKingTier: profile.ashenKing?.highestClearedTier ?? 0, fights: profile.stats.fights, riftWins, rift: profile.rift, weaponTrials, skillTrials, artTrials }));
