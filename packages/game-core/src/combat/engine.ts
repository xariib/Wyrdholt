import type { CombatEvent, ContentConfig, DamageType, ElderClock, ElderId, FightOutcome, FinisherId, MechanicDef, UniqueEnemyBehavior } from "@emberbound/shared-types";
import type { HeroStats } from "../character/stats";
import type { EnemyInit } from "../encounter/budget";
import { BP, HP_SCALE, mulDivFloor, mulDivRound } from "../math/fixed";
import { Prng } from "../math/prng";
import { ElderPlan } from "./elder";
import { MANA_SURGE } from "./manaSurge";
import type { RuleEffects } from "../rules/modifiers";

/**
 * Deterministic, event-driven combat simulation.
 *
 * TIME: integer milliseconds on a simulation clock starting at 0. The loop
 * jumps from one scheduled moment to the next (attacks, DoT ticks, status
 * expiries). No wall-clock, no frame rate, no floats.
 *
 * ORDER AT THE SAME MOMENT (documented tie-break rules):
 *   1. DoT ticks        (actors: hero, e0, e1, e2; statuses in application order)
 *   2. Status expiries, then scheduled Brood hatch
 *   3. Elder Arms (all due modifiers, Inferno tick, then canonical burst order)
 *      Attacks (hero and companions with their finishers, then enemies by index)
 *   4. Surviving boss phases (weave, Sproutling channel or boss pulse)
 *   5. Manual Channel Mana, when a living Adventure hero has submitted it
 * A DoT tick that lands exactly on its expiry time still happens.
 *
 * RNG DRAW ORDER per normal damage instance: variance, then crit.
 * Finisher and boss pulse hits use fixed power without consuming either roll.
 * Chance rolls only consume randomness when 0 < chance < 100%.
 * Mechanics run in definition order: class techniques, then item effects by slot.
 *
 * C2 mechanics (Warrior, Ranger):
 * - execute / armor_pierce modify every direct hero hit (no RNG draws).
 * - on_damaged_retaliate runs after an enemy basic attack damages the hero. Its damage
 *   never triggers on-hit effects or another retaliation, so it cannot loop.
 * - nth_attack_split and retaliation may apply the class's own on-hit DoTs (appliesDots);
 *   they never trigger other on-hit mechanics.
 * - stack_burst consumes a hero DoT line on the struck target.
 *
 * C2 Mage ward:
 * - ward: the hero starts every fight with a ward (share of max HP); every Nth hero attack
 *   adds a share of attack, up to a cap. Enemy hits and DoT ticks on the hero drain the ward
 *   after armor and minimum damage, then HP. Draws no randomness. Without a ward mechanic the
 *   fight, its events and its summary are exactly as before (no ward fields at all).
 *
 * The build is fixed at fight start. The optional player's input is timestamped
 * in the record. Recomputing it preserves all events up to the button press.
 */

export interface FightInput {
  /** Optional clocks relative to t=0, pinned alongside the build. */
  elder?: readonly ElderClock[];
  surgeAtMs?: number;
  /** Unique fights escape before any event scheduled at this instant. */
  escapeAtMs?: number;
  seed: number;
  hero: HeroStats;
  /** Optional companions act after the lead, in snapshot order. */
  companions?: readonly HeroStats[];
  /** HP at fight start (x100). null = full. Clamped to [1, max]. */
  startHp100: number | null;
  enemies: EnemyInit[];
  effects: RuleEffects;
  config: ContentConfig;
}

export interface EventSink {
  /** When false, the engine skips building event objects (offline catch-up). */
  readonly recording: boolean;
  push(event: CombatEvent): void;
}

export class ArraySink implements EventSink {
  readonly recording = true;
  readonly events: CombatEvent[] = [];
  push(event: CombatEvent): void {
    this.events.push(event);
  }
}

export const NULL_SINK: EventSink = {
  recording: false,
  push() {
    /* discard */
  },
};

export interface FightCounters {
  heroAttacks: number;
  heroHits: number;
  enemyAttacks: number;
  crits: number;
  damageDealt100: number;
  damageTaken100: number;
  healing100: number;
  overheal100: number;
  damageBasic100: number;
  damageClass100: number;
  damageItem100: number;
  damageDot100: number;
  procs: Record<string, number>;
  /** Damage absorbed by the hero's ward (C2). Present only when the kit has a ward. */
  absorbed100?: number;
}

export interface ActorFinal {
  id: string;
  hp100: number;
  maxHp100: number;
  alive: boolean;
  statuses: { status: string; stacks: number; until: number }[];
}

export interface FightSummary {
  /** Effective damage by Elder Arms, part of damageDealt100. */
  elderDamage100?: number;
  /** Remaining Guardian shield to restore if the same window spans fights. */
  guardianLeft100?: number;
  outcome: FightOutcome;
  durationMs: number;
  hero: ActorFinal;
  party?: ActorFinal[];
  enemies: ActorFinal[];
  counters: FightCounters;
  eventCount: number;
  rngDraws: number;
}

type SourceKind = "basic" | "class" | "item" | "enemy" | "elder";

interface StatusState {
  statusId: string;
  kind: "dot" | "haste" | "marker";
  stacks: number;
  maxStacks: number;
  perStack100: number;
  tickMs: number;
  nextTickAt: number;
  expiresAt: number;
  hasteBp: number;
  sourceKind: SourceKind;
  seq: number;
  ownerId?: string;
}

interface ActorState {
  studyCombat?: HeroStats["studyCombat"];
  healingBp?: number;
  behavior?: UniqueEnemyBehavior;
  id: string;
  isHero: boolean;
  hp100: number;
  maxHp100: number;
  attack100: number;
  armor: number;
  attackRateMilli: number;
  critBp: number;
  damageType: DamageType;
  nextAttackAt: number;
  alive: boolean;
  statuses: StatusState[];
}

interface HeroRuntime extends ActorState {
  finisher?: {
    id: FinisherId;
    potencyBp: number;
    primed: boolean;
    transfer: boolean;
    transferredTo?: string;
    bank100: number;
    fortress?: { until: number; remaining100: number; strikes: number };
  };
  guard?: { rule: Extract<MechanicDef, { kind: "periodic_guard" }>; readyAt: number };
  lastStand?: Extract<MechanicDef, { kind: "survive_strike" }>;
  overhealWard?: Extract<MechanicDef, { kind: "overheal_ward" }>;
  previousTarget?: string;
  consecutive?: number;
  breach?: string;
  absorbedCharges?: number;
  healingBank?: number;
  mechanics: readonly MechanicDef[];
  sources: readonly ("class" | "item")[];
  executes: Extract<MechanicDef, { kind: "execute" }>[];
  pierceBp: number;
  hasWard: boolean;
  ward100: number;
  wardCap100: number;
  readyAt: number[];
  hitCount: number;
  attackCount: number;
}

const NEVER = Number.MAX_SAFE_INTEGER;

export function simulateFight(input: FightInput, sink: EventSink): FightSummary {
  const { hero: heroStats, config: cfg, effects } = input;
  const rng = new Prng(input.seed);
  const rec = sink.recording;
  let eventCount = 0;
  const emit = (event: CombatEvent): void => {
    eventCount += 1;
    sink.push(event);
  };

  const counters: FightCounters = {
    heroAttacks: 0,
    heroHits: 0,
    enemyAttacks: 0,
    crits: 0,
    damageDealt100: 0,
    damageTaken100: 0,
    healing100: 0,
    overheal100: 0,
    damageBasic100: 0,
    damageClass100: 0,
    damageItem100: 0,
    damageDot100: 0,
    procs: {},
  };

  const startHp =
    input.startHp100 === null
      ? heroStats.maxHp100
      : Math.min(heroStats.maxHp100, Math.max(1, input.startHp100));

  function initializeHero(stats: HeroStats, id: string, hp100: number): HeroRuntime {
    const actor: HeroRuntime = {
      studyCombat: stats.studyCombat,
      id, isHero: true, hp100, maxHp100: stats.maxHp100, attack100: stats.attack100, healingBp: stats.healingBp,
      armor: stats.armor, attackRateMilli: stats.attackRateMilli, critBp: stats.critBp, damageType: stats.damageType,
      nextAttackAt: cfg.heroFirstAttackMs, alive: true, statuses: [], mechanics: stats.mechanics, sources: stats.mechanicSources,
      executes: [], pierceBp: 0, hasWard: false, ward100: 0, wardCap100: 0,
      readyAt: stats.mechanics.map(() => 0), hitCount: 0, attackCount: 0,
    };
    for (const m of stats.mechanics) {
      if (m.kind === "path_finisher") {
        if (actor.finisher) throw Error("Multiple path finishers");
        actor.finisher = { id: m.id, potencyBp: m.potencyBp, primed: false, transfer: false, bank100: 0 };
      }
      if (m.kind==="path_release" && m.alternate) {
        if (m.path==="Dawn Palm") {
          actor.hasWard=true;
          actor.wardCap100=Math.max(actor.wardCap100,mulDivFloor(stats.maxHp100,400,BP));
        }
        if (m.path==="Breaker") actor.breach=m.id;
      }
      if (m.kind === "periodic_guard") actor.guard = { rule: m, readyAt: 0 };
      if (m.kind === "survive_strike") actor.lastStand = m;
      if (m.kind === "health_threshold" && m.wardBp) {
        actor.hasWard = true;
        actor.wardCap100 = Math.max(actor.wardCap100, mulDivFloor(stats.maxHp100, m.wardBp, BP));
      }
      if (m.kind === "overheal_ward") {
        actor.overhealWard = m;
        actor.hasWard = true;
        actor.wardCap100 = Math.max(actor.wardCap100, mulDivFloor(stats.maxHp100, m.capBp, BP));
      }
      if (m.kind === "execute") actor.executes.push(m);
      if (m.kind === "armor_pierce") actor.pierceBp = Math.min(BP, actor.pierceBp + m.pierceBp);
      if (m.kind !== "ward") continue;
      actor.hasWard = true;
      actor.ward100 += mulDivFloor(stats.maxHp100, m.startBp, BP);
      actor.wardCap100 = Math.max(actor.wardCap100, mulDivFloor(stats.maxHp100, m.capBp, BP));
    }
    actor.ward100 = Math.min(actor.ward100, actor.wardCap100);
    if (actor.hasWard) counters.absorbed100 = 0;
    return actor;
  }

  const hero = initializeHero(heroStats, "hero", startHp);
  const elder = input.elder?.length ? new ElderPlan(input.elder, hero.maxHp100) : undefined;
  const heroes = [hero, ...(input.companions ?? []).map((stats, index) => initializeHero(stats, `hero${index + 1}`, stats.maxHp100))];

  const enemies: ActorState[] = input.enemies.map((e) => ({
    behavior: e.behavior,
    id: e.id,
    isHero: false,
    hp100: e.maxHp100,
    maxHp100: e.maxHp100,
    attack100: e.hitDamage100,
    armor: e.armor,
    attackRateMilli: e.attackRateMilli,
    critBp: 0,
    damageType: e.damageType,
    nextAttackAt: 0,
    alive: true,
    statuses: [],
  }));
  // The pending brood stays outside all attack, splash and tick selection lists.
  const cocoon = input.enemies[0]?.cocoon;
  const matron = cocoon ? {
    boss: enemies[0]!, brood: enemies[1]!, egg: enemies.pop()!, rule: cocoon,
    dormant: true, warning: false, ward100: 0, weaveSpent: false, weaveEndAt: NEVER,
  } : undefined;
  let nextHatch = cocoon ? cocoon.hatchMs - cocoon.tellMs : NEVER;
  const actors: ActorState[] = [...heroes, ...enemies];
  const asHero = (actor: ActorState): HeroRuntime | undefined => actor.isHero ? actor as HeroRuntime : undefined;
  let statusSeq = 0;
  let t = 0;

  const bump = (id: string): void => {
    counters.procs[id] = (counters.procs[id] ?? 0) + 1;
  };

  const hasteOf = (actor: ActorState): number => {
    let total = 0;
    for (const s of actor.statuses) if (s.kind === "haste") total += s.hasteBp;
    return total;
  };

  const intervalOf = (actor: ActorState): number =>
    Math.max(
      cfg.minAttackIntervalMs,
      mulDivRound(1_000_000, BP, actor.attackRateMilli * (BP + hasteOf(actor))),
    );

  // Keep the fraction of this attack already earned when Surge starts or ends.
  const rescaleHeroWindup = (oldInterval: number): void => {
    if (hero.nextAttackAt <= t) return;
    hero.nextAttackAt = t + Math.max(1, mulDivRound(hero.nextAttackAt - t, intervalOf(hero), oldInterval));
  };

  for (const e of enemies) {
    e.nextAttackAt = intervalOf(e) + cfg.enemyStaggerMs * (enemies.indexOf(e) + 1);
  }

  if (rec) {
    for (const ally of heroes) {
      emit({ t: 0, type: "spawn", actor: ally.id, hp: ally.hp100, max: ally.maxHp100 });
      if (ally.hasWard) emit({ t: 0, type: "ward", tgt: ally.id, amt: ally.ward100, via: "start", ward: ally.ward100, cap: ally.wardCap100 });
    }
    for (const [i, e] of input.enemies.entries()) {
      emit({ t: 0, type: "spawn", actor: e.id, archetype: e.archetypeId, hp: e.maxHp100, max: e.maxHp100, slot: i });
    }
    if (matron) emit({ t: 0, type: "status", tgt: matron.egg.id, status: "matron_egg", stacks: 1, until: matron.rule.hatchMs });
  }

  const firstAliveEnemy = (): ActorState | null => {
    for (const e of enemies) if (e.alive) return e;
    return null;
  };

  const forms = input.enemies[0]?.kingForms;
  const king = forms ? { actor: enemies[0]!, form: 1, rule: forms } : undefined;
  function exposed(actor: ActorState, amount: number): number {
    return king?.actor === actor && king.form === 3 ? mulDivRound(amount, king.rule.exposedBp, BP) : amount;
  }
  function kingInterval(actor: ActorState): number {
    const interval = intervalOf(actor);
    return king?.actor === actor && king.form === 2
      ? Math.max(cfg.minAttackIntervalMs, mulDivRound(interval, king.rule.intervalBp, BP)) : interval;
  }
  function endForm(reason: "phase_change" | "boss_down" | "defeat" | "timeout"): void {
    if (rec && king && king.form > 1) emit({ t, type: "status_end", tgt: king.actor.id,
      status: king.form === 2 ? "king_haste" : "king_exposed", reason });
  }
  function checkKing(actor: ActorState): void {
    if (!king || actor !== king.actor || king.form === 3) return;
    const old = kingInterval(actor);
    if (king.form === 1 && actor.hp100 * 3 <= actor.maxHp100 * 2) {
      king.form = 2;
      if (rec) emit({ t, type: "status", tgt: actor.id, status: "king_haste", stacks: 1, until: cfg.maxFightMs });
      bump("king_haste");
    }
    if (king.form === 2 && actor.hp100 * 3 <= actor.maxHp100) {
      endForm("phase_change");
      king.form = 3;
      if (rec) emit({ t, type: "status", tgt: actor.id, status: "king_exposed", stacks: 1, until: cfg.maxFightMs });
      bump("king_exposed");
    }
    // Keep progress toward the next strike. Crossing both thresholds at
    // once leaves the interval unchanged. A due attack stays due now.
    const next = kingInterval(actor);
    if (old !== next && actor.nextAttackAt > t) {
      actor.nextAttackAt = t + Math.max(1, mulDivRound(actor.nextAttackAt - t, next, old));
    }
  }
  const aliveOr = (preferred: ActorState): ActorState | null => (preferred.alive ? preferred : firstAliveEnemy());
  const otherAlive = (target: ActorState): ActorState | null => {
    const start = enemies.indexOf(target);
    for (let step = 1; step < enemies.length; step += 1) {
      const candidate = enemies[(start + step) % enemies.length];
      if (candidate && candidate.alive && candidate !== target) return candidate;
    }
    return null;
  };

  // The Sproutling channel uses fixed times on the fight clock. Haste, delayed
  // attacks and the status expiry pass cannot move its tell or resolve it early.
  const rootHeal = input.enemies[1]?.rootHeal;
  const root = rootHeal ? { boss: enemies[0]!, caster: enemies[1]!, rule: rootHeal, index: 0, casting: false } : undefined;
  let nextRootAt = root ? root.rule.pulseTimesMs[0]! - root.rule.telegraphMs : NEVER;
  function endChannel(reason: "pulse" | "caster_down" | "boss_down" | "defeat" | "timeout"): void {
    if (!root) return;
    if (root.casting && rec) emit({ t, type: "status_end", status: "root_pulse", src: root.caster.id,
      tgt: root.caster.id, pulse: root.index + 1, reason });
    root.casting = false;
    nextRootAt = NEVER;
  }

  const endWindup = (ally: HeroRuntime, reason: FightOutcome | "release"): void => {
    const f = ally.finisher;
    if (!f?.primed) return;
    f.primed = false;
    if (rec) emit({ t, type: "status_end", src: ally.id, tgt: ally.id, status: f.id, reason });
  };

  function absorbCocoon(target: ActorState, amount: number): number {
    if (!matron || target !== matron.boss || matron.ward100 <= 0) return amount;
    const spent = Math.min(amount, matron.ward100);
    matron.ward100 -= spent;
    if (rec && matron.ward100 === 0) emit({ t, type: "status_end", tgt: target.id, status: "matron_cocoon", reason: "broken" });
    return amount - spent;
  }
  function finishWeave(reason: "woven" | "boss_down" | "brood_down" | "defeat" | "timeout"): void {
    if (!matron || matron.weaveSpent) return;
    matron.weaveSpent = true;
    matron.weaveEndAt = NEVER;
    if (rec) emit({ t, type: "status_end", tgt: matron.boss.id, status: "matron_weave", reason });
    if (reason === "brood_down") bump("matron_prevented");
    if (reason !== "woven") return;
    const { boss, rule } = matron;
    matron.ward100 = mulDivFloor(boss.maxHp100, rule.hpBp, BP);
    if (rec) {
      emit({ t, type: "status", tgt: boss.id, status: "matron_cocoon", stacks: 1, until: cfg.maxFightMs });
      emit({ t, type: "ward", tgt: boss.id, amt: matron.ward100, via: "matron_cocoon", ward: matron.ward100, cap: matron.ward100 });
    }
    bump("matron_cocoon");
  }
  const mantle = input.enemies[0]?.frostMantle;
  const tide = input.enemies[0]?.tidalSurge;
  const lastRoot = input.enemies[0]?.mirrorGuard?.lastRoot;
  // Ascended bursts meet a ward while Aldren channels. A clean strike
  // before the channel or a delayed volley after release bypasses it.
  const rootWard = lastRoot && input.elder?.some(arm => arm.rootWard);
  const pulseRule = lastRoot ?? tide ?? mantle ?? input.enemies[0]?.drakeEruption;
  const pulseId = lastRoot ? "last_root" : tide ? "tidal_surge" : mantle ? "frost_mantle" : "drake_eruption";
  const pulseBoss = enemies[0]!;
  // Change before any strike at the boundary. DoT ticks bypass direct-hit protection.
  const mirror = input.enemies[0]?.mirrorGuard;
  let protectedType = mirror?.first;
  let switchAt = mirror?.periodMs ?? NEVER;
  function showGuard() {
    if (rec && protectedType) emit({ t, type: "status", status: "mirror_" + protectedType,
      src: pulseBoss.id, tgt: pulseBoss.id, until: switchAt, stacks: 1 });
  }
  function endGuard(reason: "unbound" | "switch" | "boss_down" | "timeout" | "defeat") {
    if (switchAt === NEVER) return;
    if (rec) emit({ t, type: "status_end", status: "mirror_" + protectedType,
      src: pulseBoss.id, tgt: pulseBoss.id, reason });
    switchAt = NEVER;
  }
  if (mirror) showGuard();
  let pulseAt = NEVER;
  let pulseSpent = false;
  function finishPulse(reason: "release" | "surge" | "thaw" | "eruption" | "boss_down" | "defeat" | "timeout"): void {
    if (pulseAt === NEVER) return;
    pulseAt = NEVER;
    if (rec) emit({ t, type: "status_end", status: pulseId, src: pulseBoss.id, tgt: pulseBoss.id, reason });
  }

  const kill = (actor: ActorState): void => {
    actor.alive = false;
    actor.statuses = [];
    actor.nextAttackAt = NEVER;
    if (rec) emit({ t, type: "death", actor: actor.id });
    if (actor.isHero) endWindup(actor as HeroRuntime, "defeat");
    if (root && actor === root.caster) endChannel("caster_down");
    if (root && actor === root.boss) endChannel("boss_down");
    if (matron && !matron.weaveSpent) {
      if (actor === matron.boss && matron.weaveEndAt !== NEVER) finishWeave("boss_down");
      else if (matron.boss.alive && !matron.brood.alive && !matron.egg.alive) finishWeave("brood_down");
    }
    if (matron && matron.ward100 && !matron.brood.alive && !matron.egg.alive) {
      if (rec) {
        emit({ t, type: "ward", tgt: matron.boss.id, via: "matron_cocoon", amt: -matron.ward100, ward: 0 });
        emit({ t, type: "status_end", tgt: matron.boss.id, status: "matron_cocoon", reason: "brood_down" });
      }
      matron.ward100 = 0;
    }
    if (mirror && actor === pulseBoss) endGuard("boss_down");
    if (pulseRule && actor === pulseBoss) finishPulse("boss_down");
  };

  /** Guardian absorbs first. It never feeds class ward charges or counterattacks. */
  const absorb = (ally: HeroRuntime, amount: number): number => {
    if (elder?.shield100 && ally === hero) {
      const covered = Math.min(amount, elder.shield100);
      elder.shield100 -= covered;
      amount -= covered;
      counters.absorbed100 = (counters.absorbed100 ?? 0) + covered;
    }
    if (amount <= 0 || ally.ward100 <= 0) return amount;
    const taken = Math.min(ally.ward100, amount);
    ally.ward100 -= taken;
    ally.absorbedCharges = Math.min(3,(ally.absorbedCharges ?? 0)+1);
    if (ally.finisher?.id === "finisher_anvil_heart") {
      ally.finisher.bank100 = Math.min(mulDivFloor(ally.attack100, 3000, BP), ally.finisher.bank100 + taken);
    }
    counters.absorbed100 = (counters.absorbed100 ?? 0) + taken;
    return amount - taken;
  };

  const sourceCounter = (kind: SourceKind, amount: number): void => {
    switch (kind) {
      case "basic":
        counters.damageBasic100 += amount;
        break;
      case "class":
        counters.damageClass100 += amount;
        break;
      case "item":
        counters.damageItem100 += amount;
        break;
      case "elder":
        elder!.damage100 += amount;
        break;
      case "enemy":
        break;
    }
  };

  const dealDamage = (
    src: ActorState,
    tgt: ActorState,
    base100: number,
    damageType: DamageType,
    via: string,
    kind: SourceKind,
    fixedPower = false,
    elderId?: ElderId,
    meteorPierceBp = 0,
  ): number => {
    let dmg = base100;
    if (elder?.eclipseBp && src === hero) {
      const wounded = tgt.hp100 * 2 < tgt.maxHp100 ? elder.duskBp : 0;
      dmg = mulDivRound(dmg, BP + elder.eclipseBp + wounded, BP);
    }
    if (elder?.winterBp && !src.isHero) dmg = mulDivRound(dmg, BP - elder.winterBp, BP);
    if (elder?.umbraMantleBp && tgt === hero && !src.isHero) dmg = mulDivRound(dmg, BP - elder.umbraMantleBp, BP);
    if (elder?.thornwallBp && elder.shield100 && src === hero) dmg = mulDivRound(dmg, BP + elder.thornwallBp, BP);
    if (!fixedPower && cfg.damageVarianceBp > 0) {
      const roll = rng.nextInt(cfg.damageVarianceBp * 2 + 1);
      dmg = mulDivRound(dmg, BP - cfg.damageVarianceBp + roll, BP);
    }
    let crit = 0;
    if (!fixedPower && rng.rollBp(src.critBp)) {
      crit = 1;
      const diamond = src === hero ? elder?.diamondDustBp ?? 0 : 0;
      dmg = mulDivRound(dmg, cfg.critMultiplierBp + (src.studyCombat?.critBonusBp ?? 0) + diamond, BP);
      if (src.isHero) counters.crits += 1;
    }
    const defense = tgt.armor + (mantle && pulseBoss === tgt && pulseAt !== NEVER ? mantle.armor : 0);
    let armor = damageType === "magic" ? mulDivFloor(defense, 1, 2) : defense;
    if (elder?.brittleBp && src === hero) armor -= mulDivFloor(armor, elder.brittleBp, BP);
    if (meteorPierceBp) armor -= mulDivFloor(armor, meteorPierceBp, BP);
    const attacker = asHero(src);
    if (attacker && !elderId) {
      // Execute checks the target of this hit, before the hit lands.
      for (const m of attacker.executes) {
        if (tgt.hp100 * BP <= m.thresholdBp * tgt.maxHp100) {
          dmg = mulDivRound(dmg, BP + m.bonusBp, BP);
          bump(m.id);
        }
      }
      if (attacker.pierceBp > 0) armor -= mulDivFloor(armor, attacker.pierceBp, BP);
      if (attacker.breach && attacker.previousTarget===tgt.id && (attacker.consecutive??0)>=4) {
        armor-=mulDivFloor(armor,3500,BP);
        bump(attacker.breach);
      }
      if (findStatus(tgt, "shattered_armor")) armor -= mulDivFloor(armor, 2500, BP);
    }
    if (mirror && tgt === pulseBoss && damageType === protectedType &&
        (!lastRoot || tgt.hp100 * BP > tgt.maxHp100 * lastRoot.thresholdBp)) {
      dmg = mulDivRound(dmg, BP - mirror.reductionBp, BP);
      bump("mirror_" + protectedType);
    }
    if (rootWard && tgt === pulseBoss && pulseAt !== NEVER) {
      dmg = mulDivRound(dmg, elderId ? 2500 : 6000, BP);
      bump("root_ward");
    }
    const shell = tgt.behavior;
    if (shell?.kind === "shell" && t % shell.cycleMs < shell.closedMs) {
      dmg = mulDivRound(dmg, BP - shell.reductionBp, BP);
      bump("kiln_shell");
    }
    if (damageType==="magic" && tgt.studyCombat?.magicReductionBp) {
      dmg = mulDivRound(dmg, BP - tgt.studyCombat.magicReductionBp, BP);
    }
    const raw = dmg;
    dmg = exposed(tgt, Math.max(cfg.minDamage100, mulDivRound(dmg, 100, 100 + armor)));
    const defender = asHero(tgt);
    if (defender?.guard && t >= defender.guard.readyAt) {
      const { rule } = defender.guard;
      dmg = Math.max(cfg.minDamage100, mulDivRound(dmg, BP - rule.reductionBp, BP));
      defender.guard.readyAt = t + rule.cooldownMs;
      bump(rule.id);
    }
    const f = defender?.finisher;
    const fortress = f?.fortress;
    let blocked = 0;
    if (fortress && fortress.until > t && fortress.strikes > 0) {
      // Leave health damage available for Shieldwall's Riposte when unwarded.
      blocked = Math.min(Math.floor(dmg / 2), fortress.remaining100);
      fortress.remaining100 -= blocked;
      fortress.strikes--;
      counters.absorbed100 = (counters.absorbed100 ?? 0) + blocked;
    }
    const guardian = defender === hero && elder?.shield100;
    const toHp = defender && (defender.hasWard || guardian) ? absorb(defender, dmg - blocked) : absorbCocoon(tgt, dmg - blocked);
    if (defender && f?.id === "finisher_mountain_stance") {
      f.bank100 = Math.min(mulDivFloor(defender.attack100, 1200, BP), f.bank100 + Math.max(0, raw - toHp));
    }
    const before = tgt.hp100;
    tgt.hp100 = Math.max(0, before - toHp);
    let phoenix = false;
    if (defender?.lastStand && tgt.hp100 === 0 && before * BP > tgt.maxHp100 * defender.lastStand.thresholdBp) {
      phoenix = defender.lastStand.id === "relic_phoenixFeather";
      tgt.hp100 = Math.min(before, HP_SCALE);
      bump(defender.lastStand.id);
      defender.lastStand = undefined;
    }
    const effective = before - tgt.hp100;
    if (src.isHero) {
      counters.damageDealt100 += effective;
      sourceCounter(kind, effective);
    } else {
      counters.damageTaken100 += effective;
    }
    if (rec) {
      if (defender?.hasWard || blocked || toHp < dmg) {
        emit({ t, type: "hit", src: src.id, tgt: tgt.id, amt: dmg, eff: effective, crit, via, dmg: damageType, hp: tgt.hp100, abs: dmg - toHp, ward: defender?.ward100 ?? matron!.ward100,
          ...(phoenix && {phoenix:1}), ...(guardian ? { shield100: elder!.shield100 } : {}), ...(elderId ? { elder: elderId } : {}) });
      } else {
        emit({ t, type: "hit", src: src.id, tgt: tgt.id, amt: dmg, eff: effective, crit, via, dmg: damageType, hp: tgt.hp100,
          ...(phoenix && {phoenix:1}), ...(elderId ? { elder: elderId } : {}) });
      }
    }
    checkKing(tgt);
    if (tgt.hp100 === 0) kill(tgt);
    if (elder?.bloodBp && src === hero && hero.alive && hero.hp100 < hero.maxHp100 && effective > 0) {
      const wounded = hero.hp100 * 2 < hero.maxHp100 ? elder.crimsonBp : 0;
      const drain = mulDivFloor(effective, elder.bloodBp + wounded, BP);
      if (drain) heal(hero, drain, "elder_blood");
    }
    if (defender?.alive && f && blocked >= 2 && src.alive) {
      // A pure return can never trigger a second block, hit roll or retaliation.
      dealPureDamage(defender, src, Math.floor(blocked / 2), f.id, "class");
    }
    return crit;
  };

  const gainWard = (hero: HeroRuntime, gain: number, id: string, cap = hero.wardCap100, countProc = true): void => {
    const gained = Math.max(0, Math.min(gain, cap - hero.ward100));
    if (gained === 0) return;
    hero.ward100 += gained;
    if (countProc) bump(id);
    if (rec) emit({ t, type: "ward", tgt: hero.id, amt: gained, via: id, ward: hero.ward100, cap: hero.wardCap100 });
  };

  const heal = (actor: ActorState, amount: number, via: string, cast?: { src: string; pulse: number }): void => {
    if (actor.healingBp) amount = mulDivRound(amount, BP + actor.healingBp, BP);
    const before = actor.hp100;
    // Lifesteal heals missing HP only. Overhealing it cannot charge a second effect.
    if (via === "elder_blood" || via === "elder_guardian") amount = Math.min(amount, actor.maxHp100 - before);
    actor.hp100 = Math.min(actor.maxHp100, before + amount);
    const effective = actor.hp100 - before;
    if (actor.isHero) {
      counters.healing100 += effective;
      counters.overheal100 += amount - effective;
    }
    if (rec) emit({ t, type: "heal", tgt: actor.id, amt: amount, eff: effective, via, hp: actor.hp100, ...cast });
    const ally = asHero(actor);
    if (ally?.finisher?.id === "finisher_ascension") {
      ally.finisher.bank100 = Math.min(mulDivFloor(ally.attack100, 3000, BP), ally.finisher.bank100 + amount - effective);
    }
    if (ally && amount > effective) ally.healingBank = Math.min(mulDivFloor(ally.attack100,3500,BP), (ally.healingBank ?? 0) + Math.floor((amount-effective)/2));
    if (ally?.overhealWard && amount > effective) {
      const rule = ally.overhealWard;
      gainWard(ally, mulDivFloor(amount - effective, rule.potencyBp, BP), rule.id, mulDivFloor(ally.maxHp100, rule.capBp, BP));
    }
  };

  const findStatus = (actor: ActorState, statusId: string, ownerId?: string): StatusState | undefined =>
    actor.statuses.find((s) => s.statusId === statusId && s.ownerId === ownerId);

  /** Direct damage without variance, crit or armor (like a DoT tick), from the hero. */
  const dealPureDamage = (hero: HeroRuntime, tgt: ActorState, amount100: number, via: string, kind: SourceKind): void => {
    amount100 = exposed(tgt, amount100);
    const before = tgt.hp100;
    const toHp = absorbCocoon(tgt, amount100);
    tgt.hp100 = Math.max(0, before - toHp);
    const effective = before - tgt.hp100;
    counters.damageDealt100 += effective;
    sourceCounter(kind, effective);
    if (rec) emit({ t, type: "hit", src: hero.id, tgt: tgt.id, amt: amount100, eff: effective, crit: 0, via, dmg: "pure", hp: tgt.hp100,
      ...(toHp < amount100 ? { abs: amount100 - toHp, ward: matron!.ward100 } : {}) });
    checkKing(tgt);
    if (tgt.hp100 === 0) kill(tgt);
  };

  const removeStatus = (actor: ActorState, status: StatusState): void => {
    actor.statuses = actor.statuses.filter((s) => s !== status);
    if (rec) emit({ t, type: "status_end", tgt: actor.id, status: status.statusId });
  };

  const timedStatus = (actor: ActorState, statusId: string, durationMs: number, kind: SourceKind, hasteBp?: number): void => {
    const existing = findStatus(actor, statusId);
    if (existing) {
      existing.expiresAt = t + durationMs;
      existing.hasteBp = hasteBp ?? 0;
    } else {
      statusSeq += 1;
      actor.statuses.push({
        statusId,
        kind: hasteBp === undefined ? "marker" : "haste",
        stacks: 1,
        maxStacks: 1,
        perStack100: 0,
        tickMs: 0,
        nextTickAt: NEVER,
        expiresAt: t + durationMs,
        hasteBp: hasteBp ?? 0,
        sourceKind: kind,
        seq: statusSeq,
      });
    }
    if (rec) emit({ t, type: "status", tgt: actor.id, status: statusId, stacks: 1, until: t + durationMs,
      ...(hasteBp === undefined ? {} : { haste: hasteBp }) });
  };

  const applyDot = (
    source: ActorState,
    target: ActorState,
    m: Pick<Extract<MechanicDef, { kind: "on_hit_dot" }>, "statusId" | "durationMs" | "tickMs" | "maxStacks">,
    perStack100: number,
    kind: SourceKind,
  ): void => {
    const ownerId = input.companions ? source.id : undefined;
    const existing = findStatus(target, m.statusId, ownerId);
    let stacks = 1;
    if (existing) {
      existing.stacks = Math.min(existing.maxStacks, existing.stacks + 1);
      existing.maxStacks = m.maxStacks;
      existing.perStack100 = perStack100;
      existing.expiresAt = t + m.durationMs;
      stacks = existing.stacks;
    } else {
      statusSeq += 1;
      target.statuses.push({
        statusId: m.statusId,
        kind: "dot",
        stacks: 1,
        maxStacks: m.maxStacks,
        perStack100,
        tickMs: m.tickMs,
        nextTickAt: t + m.tickMs,
        expiresAt: t + m.durationMs,
        hasteBp: 0,
        sourceKind: kind,
        seq: statusSeq,
        ...(ownerId ? { ownerId } : {}),
      });
    }
    if (rec) emit({ t, type: "status", tgt: target.id, status: m.statusId, stacks, until: t + m.durationMs, ...(ownerId ? { src: ownerId } : {}) });
  };

  /** The class's own on-hit DoTs, applied by split shots and retaliation (never item DoTs). */
  const applyClassDots = (hero: HeroRuntime, target: ActorState): void => {
    for (let j = 0; j < hero.mechanics.length; j += 1) {
      const d = hero.mechanics[j];
      if (!d || d.kind !== "on_hit_dot" || hero.sources[j] !== "class") continue;
      if (!target.alive) return;
      if (!rng.rollBp(d.chanceBp)) continue;
      applyDot(hero, target, d, mulDivRound(hero.attack100, d.potencyBp, BP), "class");
      bump(d.id);
    }
  };

  /** Other living enemies after `primary`, in slot order (wrapping), at most `count`. */
  const otherTargets = (primary: ActorState, count: number): ActorState[] => {
    const out: ActorState[] = [];
    const start = enemies.indexOf(primary);
    for (let step = 1; step < enemies.length && out.length < count; step += 1) {
      const candidate = enemies[(start + step) % enemies.length];
      if (candidate && candidate.alive && candidate !== primary) out.push(candidate);
    }
    return out;
  };

  // Called exactly once per basic, after class and equipment effects. Direct
  // damage here never enters the basic attack loop or grants combo progress.
  const finishCombo = (hero: HeroRuntime, target: ActorState, spent: number): void => {
    const f = hero.finisher;
    if (!f?.primed || hero.hitCount % 6 !== 0) return;
    const foe = aliveOr(target);
    if (!foe) return;
    endWindup(hero, "release");
    const { id, potencyBp, transfer, bank100 } = f;
    f.bank100 = 0;
    f.transfer = false;
    bump(id);
    const power = (bp: number) => mulDivRound(hero.attack100, bp, BP);
    const strike = (enemy: ActorState, bp: number, bonus100 = 0) => {
      if (enemy.alive) dealDamage(hero, enemy, power(bp) + bonus100, hero.damageType, id, "class", true);
    };
    const marks = (enemy: ActorState, first: string, second: string) => {
      const owner = input.companions ? hero.id : undefined;
      return (findStatus(enemy, first, owner)?.stacks ?? 0) + (findStatus(enemy, second, owner)?.stacks ?? 0);
    };
    const streak = foe === target ? hero.consecutive ?? 0 : 0;
    const chain = () => [foe, ...otherTargets(foe, 2)];
    switch (id) {
      case "finisher_crimson_harvest": {
        const cuts = Math.min(5, marks(foe, "bleed", "talent_bleed") + spent);
        strike(foe, potencyBp + cuts * 300);
        if (!foe.alive) timedStatus(hero, "harvest_rush", 1200, "class", 800);
        break;
      }
      case "finisher_living_fortress":
        f.fortress = { until: t + 2000, remaining100: mulDivFloor(hero.attack100, 800, BP), strikes: 2 };
        strike(foe, potencyBp);
        break;
      case "finisher_anvil_heart":
        strike(foe, potencyBp, bank100 ? Math.min(power(3000), bank100 + hero.armor * HP_SCALE) : 0);
        break;
      case "finisher_earthshatter":
        timedStatus(foe, "shattered_armor", 1600, "class");
        strike(foe, potencyBp);
        break;
      case "finisher_wildfire": {
        const count = Math.min(3, marks(foe, "burn", "talent_ember_burn") + spent);
        strike(foe, potencyBp + count * 1500);
        if (count) for (const other of otherTargets(foe, 2)) strike(other, 2500);
        break;
      }
      case "finisher_mirror_army": {
        gainWard(hero, power(2000), id, hero.wardCap100, false);
        const cost = Math.min(mulDivFloor(hero.attack100, 800, BP), hero.ward100);
        hero.ward100 -= cost;
        if (rec && cost) emit({ t, type: "ward", tgt: hero.id, amt: -cost, via: id, ward: hero.ward100, cap: hero.wardCap100 });
        const half = Math.floor(cost / 2);
        strike(foe, potencyBp, half);
        const second = aliveOr(foe);
        if (second) strike(second, potencyBp, cost - half);
        break;
      }
      case "finisher_tempest": {
        const foes = chain();
        for (const enemy of foes) strike(enemy, foes.length === 1 ? 6000 : foes.length === 2 ? 5000 : potencyBp);
        break;
      }
      case "finisher_absolute_zero":
        strike(foe, streak >= 5 ? 6000 : potencyBp);
        if (streak >= 5) for (const other of otherTargets(foe, 2)) strike(other, 3000);
        break;
      case "finisher_briar_volley":
        for (const enemy of chain()) {
          const marked = marks(enemy, "poison", "briar_venom") > 0;
          strike(enemy, potencyBp);
          if (marked) strike(enemy, potencyBp);
        }
        break;
      case "finisher_venom_nova": {
        const count = Math.min(6, marks(foe, "poison", "adder_venom") + spent);
        strike(foe, potencyBp + count * 1500);
        if (count) for (const other of otherTargets(foe, 2)) strike(other, count * 500);
        break;
      }
      case "finisher_execution":
        strike(foe, streak < 5 ? potencyBp : foe.hp100 * 100 <= foe.maxHp100 * 35 ? 9500 : 3500);
        break;
      case "finisher_wild_hunt":
        if (transfer || foe !== target) {
          if (foe !== target) f.transferredTo = foe.id;
          strike(foe, 7000);
          const other = otherAlive(foe);
          if (other) strike(other, 3500);
          timedStatus(hero, "hunt_rush", 1500, "class", 1200);
        } else strike(foe, potencyBp);
        break;
      case "finisher_thousand_palms":
        if (streak >= 3 && findStatus(hero, "gale_step")) {
          for (let i = 0; i < 3; i++) strike(foe, 1200);
        } else strike(foe, potencyBp);
        break;
      case "finisher_mountain_stance":
        strike(foe, potencyBp, bank100);
        if (bank100) heal(hero, bank100, id);
        break;
      case "finisher_ascension":
        strike(foe, potencyBp, bank100);
        break;
      case "finisher_final_resonance": {
        const foes = chain();
        for (const enemy of foes) strike(enemy, potencyBp + (foes.length - 1) * 900);
        break;
      }
      default: throw Error("Unknown path finisher");
    }
  };

  const heroAttack = (hero: HeroRuntime): void => {
    const { mechanics, sources, readyAt } = hero;
    const target = firstAliveEnemy();
    if (!target) return;
    const freshTarget = hero.previousTarget !== target.id;
    const changedTarget = freshTarget && hero.previousTarget !== undefined;
    const f = hero.finisher;
    if (f && changedTarget) {
      if (f.transferredTo !== target.id) f.transfer = true;
      delete f.transferredTo;
    }
    let spent = 0;
    hero.consecutive = freshTarget ? 1 : (hero.consecutive ?? 0) + 1;
    hero.previousTarget = target.id;
    hero.attackCount += 1;
    counters.heroAttacks += 1;
    if (rec) emit({ t, type: "attack", src: hero.id, tgt: target.id });
    const basicCrit = dealDamage(hero, target, hero.attack100, hero.damageType, "basic", "basic");
    const basicKilled = !target.alive;
    hero.hitCount += 1;
    counters.heroHits += 1;

    for (let i = 0; i < mechanics.length; i += 1) {
      const m = mechanics[i];
      if (!m) continue;
      const kind: SourceKind = sources[i] ?? "class";
      if (!hero.alive) break;
      switch (m.kind) {
        case "path_release": {
          let amount = 0;
          if (m.alternate) {
            if (m.path==="Hollow Bell" && hero.hitCount%3===0 && enemies.filter(foe=>foe.alive).length>=2) {
              for (const foe of enemies) if (foe.alive) dealDamage(hero,foe,mulDivRound(hero.attack100,9500,BP),hero.damageType,m.id,kind);
              bump(m.id);
            }
            if (m.path==="Trailblazer" && changedTarget && t>=(readyAt[i]??0)) {
              heal(hero,mulDivFloor(hero.maxHp100,200,BP),m.id);
              readyAt[i]=t+5000;
            }
            if (!target.alive) break;
            if (m.path==="Ironbound" && hero.absorbedCharges) {
              const cost=mulDivRound(hero.attack100,1000,BP);
              if (hero.ward100>=cost) {
                hero.absorbedCharges--;
                hero.ward100-=cost;
                if (rec) emit({t,type:"ward",tgt:hero.id,amt:-cost,via:m.id,ward:hero.ward100,cap:hero.wardCap100});
                amount=Math.min(mulDivRound(hero.attack100,4800,BP),hero.armor*HP_SCALE+mulDivRound(hero.attack100,2800,BP));
              }
            }
            if (m.path==="Dawn Palm" && hero.healingBank) {
              gainWard(hero,hero.healingBank,m.id);
              hero.healingBank=0;
              bump(m.id);
            }
            if (m.path==="Stormcall" && hero.hitCount%4===0) amount=mulDivRound(hero.attack100,6500,BP);
            if (m.path==="Frostscript" && hero.consecutive%5===0 && t>=(readyAt[i]??0)) {
              const pack=otherTargets(target,1).length>0;
              if (pack) target.nextAttackAt+=350;
              amount=mulDivRound(hero.attack100,pack?5000:10500,BP);
              readyAt[i]=t+4000;
            }
            if (m.path==="Deadeye" && hero.consecutive%5===0) amount=mulDivRound(hero.attack100,target.hp100*100<=target.maxHp100*35?22000:8000,BP);
            if (m.path==="Trailblazer" && changedTarget) amount=mulDivRound(hero.attack100,9000,BP);
            if (amount>0) {dealDamage(hero,target,amount,hero.damageType,m.id,kind);bump(m.id);}
            break;
          }
          if (m.path === "Stormcall" && hero.hitCount % 4 === 0) {
            const others = enemies.filter(e=>e.alive && e!==target).slice(0,2);
            for (const foe of others) dealDamage(hero,foe,mulDivRound(hero.attack100,5000,BP),"magic",m.id,kind);
            if (others.length) { bump(m.id); break; }
            amount = mulDivRound(hero.attack100,3200,BP);
          }
          if (!target.alive) break;
          if (m.path === "Ironbound" && hero.absorbedCharges === 3) {
            hero.absorbedCharges = 0;
            amount = Math.min(hero.attack100,hero.armor * HP_SCALE + mulDivRound(hero.attack100,6000,BP));
          }
          if (m.path === "Dawn Palm") { amount = hero.healingBank ?? 0; hero.healingBank = 0; }
          if (m.path === "Hollow Bell" && hero.hitCount % 6 === 0) amount = mulDivRound(hero.attack100,9500,BP);
          if (m.path === "Breaker" && hero.consecutive % 4 === 0) amount = mulDivRound(hero.attack100,8000,BP);
          if (m.path === "Deadeye" && hero.consecutive % 5 === 0) amount = mulDivRound(hero.attack100,11000,BP);
          if (m.path === "Frostscript" && hero.consecutive % 5 === 0) amount = mulDivRound(hero.attack100,8500,BP);
          if (m.path === "Trailblazer" && changedTarget) amount = mulDivRound(hero.attack100,9000,BP);
          if (amount > 0) { dealDamage(hero,target,amount,hero.damageType,m.id,kind); bump(m.id); }
          break;
        }
        case "nth_hit_heal": {
          if (m.requiresHpBelowBp !== undefined && hero.hp100 * BP > hero.maxHp100 * m.requiresHpBelowBp) break;
          if (hero.hitCount % m.every === 0 && t >= (readyAt[i] ?? 0)) {
            const count = m.perLivingEnemy ? Math.min(3, enemies.filter(enemy => enemy.alive).length) : 1;
            if (count === 0) break;
            heal(hero, mulDivRound(hero.attack100, m.potencyBp * count, BP), m.id);
            readyAt[i] = t + m.cooldownMs;
            bump(m.id);
          }
          break;
        }
        case "nth_hit_extra_damage": {
          if (m.consecutive ? !target.alive || hero.consecutive % m.every !== 0 : hero.hitCount % m.every !== 0) break;
          if (m.requiresStatus !== undefined && !findStatus(hero, m.requiresStatus)) break;
          const tgt = aliveOr(target);
          if (!tgt) break;
          if (m.requiresTargetDot && !tgt.statuses.some(status => status.kind === "dot")) break;
          if (m.requiresOwnDotStacks && tgt.statuses.reduce((count, status) =>
            count + (status.kind === "dot" && status.ownerId === (input.companions ? hero.id : undefined) ? status.stacks : 0), 0) < m.requiresOwnDotStacks) break;
          if (m.requiresHeroHpAboveBp !== undefined && hero.hp100 * BP <= m.requiresHeroHpAboveBp * hero.maxHp100) break;
          if (m.requiresWard && hero.ward100 <= 0) break;
          if (m.requiresTargetHpBelowBp !== undefined && tgt.hp100 * BP > m.requiresTargetHpBelowBp * tgt.maxHp100) break;
          const armorBonus = m.armorBonus ? Math.min(mulDivRound(hero.armor * HP_SCALE, m.armorBonus.potencyBp, BP),
            mulDivRound(hero.attack100, m.armorBonus.attackCapBp, BP)) : 0;
          if (m.spendMaxHpBp && !target.alive) break;
          const wardSpent = m.spendWardBp ? Math.min(hero.ward100, mulDivRound(hero.attack100, m.spendWardBp, BP),
            m.spendMaxHpBp ? mulDivFloor(hero.maxHp100, m.spendMaxHpBp, BP) : hero.ward100) : 0;
          if (m.spendWardBp && wardSpent <= 0) break;
          hero.ward100 -= wardSpent;
          if (wardSpent && rec) emit({ t, type: "ward", tgt: hero.id, amt: -wardSpent, via: m.id, ward: hero.ward100, cap: hero.wardCap100 });
          dealDamage(hero, tgt, mulDivRound(hero.attack100, m.potencyBp, BP) + armorBonus + wardSpent, m.damageType, m.id, kind);
          bump(m.id);
          break;
        }
        case "nth_hit_haste": {
          if (hero.hitCount % m.every !== 0) break;
          timedStatus(hero, m.statusId, m.durationMs, kind, m.hasteBp);
          bump(m.id);
          break;
        }
        case "on_hit_dot": {
          if (!target.alive || (m.criticalOnly && !basicCrit) || (m.cooldownMs && t < (readyAt[i] ?? 0))) break;
          if (!rng.rollBp(m.chanceBp)) break;
          applyDot(hero, target, m, mulDivRound(hero.attack100, m.potencyBp, BP), kind);
          if (m.cooldownMs) readyAt[i] = t + m.cooldownMs;
          bump(m.id);
          break;
        }
        case "nth_attack_splash": {
          if (hero.attackCount % m.every !== 0) break;
          const alive = enemies.filter((e) => e.alive);
          if (alive.length === 0) break;
          const power = alive.length > 1 && m.packBp ? m.packBp : m.potencyBp;
          for (const e of alive) {
            dealDamage(hero, e, mulDivRound(hero.attack100, power, BP), m.damageType, m.id, kind);
          }
          bump(m.id);
          break;
        }
        case "on_hit_echo": {
          if (!rng.rollBp(m.chanceBp)) break;
          const tgt = aliveOr(target);
          if (!tgt) break;
          dealDamage(hero, tgt, mulDivRound(hero.attack100, m.potencyBp, BP), m.damageType, m.id, kind);
          bump(m.id);
          break;
        }
        case "on_hit_chain": {
          if (!rng.rollBp(m.chanceBp)) break;
          const tgt = otherAlive(target) ?? aliveOr(target);
          if (!tgt) break;
          dealDamage(hero, tgt, mulDivRound(hero.attack100, m.potencyBp, BP), m.damageType, m.id, kind);
          bump(m.id);
          break;
        }
        case "nth_attack_split": {
          if (hero.attackCount % m.every !== 0) break;
          const extra = otherTargets(target, m.targets);
          if (extra.length === 0) break;
          for (const e of extra) {
            if (!e.alive) continue;
            dealDamage(hero, e, mulDivRound(hero.attack100, m.potencyBp, BP), m.damageType, m.id, kind);
            if (m.appliesDots === 1) applyClassDots(hero, e);
          }
          bump(m.id);
          break;
        }
        case "stack_burst": {
          if (!target.alive) break;
          const s = findStatus(target, m.statusId, input.companions ? hero.id : undefined);
          if (!s || s.kind !== "dot" || s.stacks < m.minStacks) break;
          const amount = Math.max(
            cfg.minDamage100,
            mulDivRound(mulDivRound(s.perStack100 * s.stacks, m.potencyBp, BP), effects.dotDamageBp, BP),
          );
          // A preceding burst on this same basic contributes once, like a live stack.
          if (f && ((f.id === "finisher_wildfire" && m.statusId === "talent_ember_burn") ||
            (f.id === "finisher_crimson_harvest" && m.statusId === "talent_bleed") ||
            (f.id === "finisher_venom_nova" && (m.statusId === "adder_venom" || m.statusId === "poison")))) {
            spent += s.stacks;
          }
          removeStatus(target, s);
          dealPureDamage(hero, target, amount, m.id, kind);
          bump(m.id);
          break;
        }
        case "ward": {
          if (hero.attackCount % m.every !== 0) break;
          if (m.onlyWhenEmpty && hero.ward100 > 0) break;
          gainWard(hero, mulDivRound(hero.attack100, m.potencyBp, BP), m.id);
          break;
        }
        case "critical_heal": {
          if (!basicCrit || t < (readyAt[i] ?? 0)) break;
          heal(hero, mulDivRound(hero.attack100, m.potencyBp, BP), m.id);
          readyAt[i] = t + m.cooldownMs;
          bump(m.id);
          break;
        }
        case "opening_strike": {
          if (!freshTarget || !target.alive) break;
          dealDamage(hero, target, mulDivRound(hero.attack100, m.potencyBp, BP), m.damageType, m.id, kind);
          bump(m.id);
          break;
        }
        case "new_target_haste": {
          if (!changedTarget || t < (readyAt[i] ?? 0)) break;
          if (m.cooldownMs) readyAt[i] = t + m.cooldownMs;
          if (m.healMaxHpBp) heal(hero, mulDivFloor(hero.maxHp100, m.healMaxHpBp, BP), m.id);
          timedStatus(hero, m.id, m.durationMs, kind, m.hasteBp);
          bump(m.id);
          break;
        }
        case "weave_heal": {
          if (!target.alive || hero.hitCount % m.every !== 0 || t < (readyAt[i] ?? 0)) break;
          const owner = input.companions ? hero.id : undefined;
          const thread = target.statuses.find(s => s.kind === "dot" && s.ownerId === owner);
          if (!thread) break;
          if (thread.stacks === 1) removeStatus(target, thread);
          else {
            thread.stacks--;
            if (rec) emit({ t, type: "status", tgt: target.id, status: thread.statusId, stacks: thread.stacks,
              until: thread.expiresAt, ...(owner ? { src: owner } : {}) });
          }
          heal(hero, mulDivRound(hero.attack100, m.potencyBp, BP), m.id);
          readyAt[i] = t + m.cooldownMs;
          bump(m.id);
          break;
        }
        case "nth_hit_delay": {
          if (hero.hitCount % m.every !== 0 || !target.alive || t < (readyAt[i] ?? 0)) break;
          target.nextAttackAt += m.delayMs;
          readyAt[i] = t + m.cooldownMs;
          bump(m.id);
          timedStatus(target, m.id, m.delayMs, kind);
          break;
        }
        case "basic_finish":
          // Check the basic itself. A separate item proc can never trigger a finish.
          if (!basicKilled || t < (readyAt[i] ?? 0)) break;
          if (m.healBp) heal(hero, mulDivRound(hero.attack100, m.healBp, BP), m.id);
          if (m.haste) timedStatus(hero, m.id, m.haste.durationMs, kind, m.haste.potencyBp);
          readyAt[i] = t + m.cooldownMs;
          bump(m.id);
          break;
        case "purge_dot": {
          if (hero.hitCount % m.every !== 0 || t < (readyAt[i] ?? 0)) break;
          const hostile = hero.statuses.find(status => status.kind === "dot" && status.sourceKind === "enemy");
          if (!hostile) break;
          removeStatus(hero, hostile);
          readyAt[i] = t + m.cooldownMs;
          bump(m.id);
          break;
        }
        case "critical_delay":
          if (!basicCrit || !target.alive || t < (readyAt[i] ?? 0)) break;
          target.nextAttackAt += m.delayMs;
          readyAt[i] = t + m.cooldownMs;
          timedStatus(target, m.id, m.delayMs, kind);
          bump(m.id);
          break;
        case "health_threshold":
        case "on_damaged_retaliate":
        case "execute":
        case "armor_pierce":
          break;
      }
    }
    if (f) finishCombo(hero, target, target.alive ? spent : 0);
    hero.nextAttackAt = t + intervalOf(hero);
    if (f && hero.hitCount % 6 === 5 && firstAliveEnemy()) {
      f.primed = true;
      if (rec) emit({ t, type: "status", src: hero.id, tgt: hero.id, status: f.id, stacks: 1, until: hero.nextAttackAt });
    }
  };

  // These behaviors only occur in single-enemy fights. The same scheduler drives
  // their windups, damage, healing, and delayed hero attacks in every replay.
  let rekindled = false;
  const enemyAttack = (enemy: ActorState, hero: HeroRuntime): void => {
    counters.enemyAttacks += 1;
    if (rec) emit({ t, type: "attack", src: enemy.id, tgt: hero.id });
    // Scheduled before any retaliation, so an enemy killed by it stays unscheduled.
    enemy.nextAttackAt = t + kingInterval(enemy);
    const behavior = enemy.behavior;
    let damage100 = king?.actor === enemy && king.form === 2
      ? mulDivRound(enemy.attack100, king.rule.damageBp, BP) : enemy.attack100;
    let via = "basic";
    if (behavior?.kind === "charge") {
      if ((counters.enemyAttacks + 1) % behavior.every === 0) {
        enemy.nextAttackAt += behavior.windupMs;
        timedStatus(enemy, "gathering_charge", enemy.nextAttackAt - t, "enemy");
      }
      if (counters.enemyAttacks % behavior.every === 0) {
        damage100 = mulDivRound(damage100, behavior.hitBp, BP);
        via = "harvest_charge";
        bump(via);
      }
    } else if (behavior?.kind === "web" && counters.enemyAttacks % behavior.every === 0) {
      hero.nextAttackAt += behavior.delayMs;
      bump("widow_web");
      timedStatus(hero, "widow_web", behavior.delayMs, "enemy");
    } else if (behavior?.kind === "rekindle" && !rekindled && enemy.hp100 * BP <= enemy.maxHp100 * behavior.thresholdBp) {
      rekindled = true;
      heal(enemy, mulDivRound(enemy.maxHp100, behavior.healBp, BP), "rekindle");
      bump("rekindle");
    }
    const hpBefore = hero.hp100;
    dealDamage(enemy, hero, damage100, enemy.damageType, via, "enemy");
    if (hero.alive && enemy.alive && behavior?.kind === "knell" && counters.enemyAttacks % behavior.every === 0) {
      applyDot(enemy, hero, { statusId: "death_knell", tickMs: behavior.tickMs,
        durationMs: behavior.ticks * behavior.tickMs, maxStacks: 1 }, mulDivRound(enemy.attack100, behavior.tickBp, BP), "enemy");
      bump("death_knell");
    }
    afterStrike(enemy, hero, hpBefore);
  };

  const afterStrike = (enemy: ActorState, hero: HeroRuntime, hpBefore: number): void => {
    const { mechanics, sources, readyAt } = hero;
    if (hero.hp100 === hpBefore) return;
    for (let i = 0; i < mechanics.length; i += 1) {
      const m = mechanics[i];
      if (m?.kind === "health_threshold" && hero.alive && !readyAt[i]
        && hpBefore * BP > hero.maxHp100 * m.thresholdBp && hero.hp100 * BP <= hero.maxHp100 * m.thresholdBp) {
        readyAt[i] = NEVER;
        if (m.wardBp) gainWard(hero, mulDivFloor(hero.maxHp100, m.wardBp, BP), m.id);
        if (m.healBp) {
          heal(hero, mulDivRound(hero.maxHp100, m.healBp, BP), m.id);
          bump(m.id);
        }
      }
      if (m?.kind === "wounded_haste" && hero.alive && hero.hp100 * BP <= hero.maxHp100 * m.thresholdBp && t >= (readyAt[i] ?? 0)) {
        timedStatus(hero, m.id, m.durationMs, sources[i] ?? "class", m.hasteBp);
        readyAt[i] = t + m.cooldownMs;
        bump(m.id);
      }
      if (!m || m.kind !== "on_damaged_retaliate") continue;
      if (!hero.alive || !enemy.alive) break;
      if (t < (readyAt[i] ?? 0)) continue;
      if (!rng.rollBp(m.chanceBp)) continue;
      readyAt[i] = t + m.cooldownMs;
      dealDamage(hero, enemy, mulDivRound(hero.attack100, m.potencyBp, BP), m.damageType, m.id, sources[i] ?? "class");
      if (m.appliesDots === 1) applyClassDots(hero, enemy);
      bump(m.id);
    }
  };

  // Use the ordinary armor, mirror, cocoon, phase and death path. A fixed
  // strike consumes neither RNG nor hero attack counters and cannot start procs.
  const strikeElder = (arm: ElderClock, pulse: boolean) => {
    const { id, count, study, ascension = 0 } = arm;
    const magic = id !== "pack" && id !== "eclipse";
    const via = "elder_" + id;
    let power = arm.powerBp;
    if (id === "starfall" && pulse) power = (study?.[1] ?? 0) * 1000;
    if (id === "inferno" && !pulse) power = (study?.[2] ?? 0) * 1000;
    if (id === "eclipse") power = (study?.[1] ?? 0) * 1500;
    const damage = mulDivRound(hero.attack100, power, BP);
    const targets = enemies.filter(enemy => enemy.alive);
    if (id === "inferno" || pulse) {
      for (const foe of targets) {
        const pyre = ascension && id === "inferno" && pulse && foe.hp100 * 100 <= foe.maxHp100 * 35;
        const amount = pyre ? mulDivRound(damage, BP + 800 * ascension, BP) : damage;
        dealDamage(hero, foe, amount, "magic", via, "elder", true, id);
      }
      return;
    }
    // Distribute a volley across the living formation. Stormcaller bounces
    // back to a previously struck target at half power, even against a lone boss.
    const enemiesAtStart = targets.length;
    let cursor = 0;
    for (let i = 0; i < count && targets.length; i++) {
      const foe = targets[cursor]!;
      let amount = damage;
      if (id === "storm" && i >= enemiesAtStart) amount = mulDivFloor(damage, 5000 + (study?.[1] ?? 0) * 500, BP);
      if (id === "pack" && study) {
        const moon = elder?.eclipseBp ? study[1] * 1000 : 0;
        const lone = targets.length === 1 ? study[2] * 500 : 0;
        amount = mulDivRound(damage, BP + moon + lone, BP);
      }
      if (ascension && id === "storm" && i === 0 && foe.hp100 * 2 >= foe.maxHp100) {
        amount += mulDivRound(hero.attack100, 2000 * ascension, BP);
      }
      if (ascension && id === "pack" && i === count - 1) {
        amount += mulDivRound(hero.attack100, 1500 * ascension * targets.length, BP);
      }
      dealDamage(hero, foe, amount, magic ? "magic" : "physical", via, "elder", true, id,
        id === "starfall" ? 1000 * ascension : 0);
      if (!foe.alive) targets.splice(cursor, 1);
      else cursor++;
      if (cursor >= targets.length) cursor = 0;
    }
  };

  let outcome: FightOutcome;
  let pendingSurge = input.surgeAtMs ?? NEVER;
  for (;;) {
    if (!heroes.some(ally => ally.alive)) {
      outcome = "defeat";
      break;
    }
    const waiting = !firstAliveEnemy();
    if (waiting && !matron?.dormant) {
      outcome = "victory";
      break;
    }

    let next = Math.min(pendingSurge, nextRootAt, switchAt, pulseAt, nextHatch, matron?.weaveEndAt ?? NEVER);
    if (elder && hero.alive) next = Math.min(next, elder.nextAt);
    for (const actor of actors) {
      if (!actor.alive) continue;
      if (!waiting && actor.nextAttackAt < next) next = actor.nextAttackAt;
      for (const s of actor.statuses) {
        if (s.kind === "dot" && s.nextTickAt < next) next = s.nextTickAt;
        if (s.expiresAt < next) next = s.expiresAt;
      }
    }
    const limit = input.escapeAtMs ?? cfg.maxFightMs;
    if (next > limit || (next === limit && input.escapeAtMs !== undefined)) {
      t = limit;
      outcome = "timeout";
      break;
    }
    t = next;

    if (mirror && t === switchAt) {
      endGuard("switch");
      protectedType = protectedType === "physical" ? "magic" : "physical";
      switchAt = t + mirror.periodMs;
      showGuard();
    }

    // 1. DoT ticks
    for (const actor of actors) {
      if (!actor.alive) continue;
      for (const s of [...actor.statuses]) {
        if (!actor.alive) break;
        if (s.kind !== "dot" || s.nextTickAt !== t) continue;
        let amount = exposed(actor, Math.max(
          cfg.minDamage100,
          mulDivRound(s.perStack100 * s.stacks, effects.dotDamageBp, BP),
        ));
        if (actor.studyCombat?.dotReductionBp && s.sourceKind==="enemy") {
          amount = Math.max(cfg.minDamage100, mulDivRound(amount, BP - actor.studyCombat.dotReductionBp, BP));
        }
        const defender = asHero(actor);
        const guardian = defender === hero && elder?.shield100;
        const toHp = defender && (defender.hasWard || guardian) ? absorb(defender, amount) : absorbCocoon(actor, amount);
        const before = actor.hp100;
        actor.hp100 = Math.max(0, before - toHp);
        const effective = before - actor.hp100;
        if (actor.isHero) {
          counters.damageTaken100 += effective;
        } else {
          counters.damageDealt100 += effective;
          counters.damageDot100 += effective;
          sourceCounter(s.sourceKind, effective);
        }
        s.nextTickAt = t + s.tickMs;
        if (rec) {
          if (defender?.hasWard || toHp < amount) {
            emit({ t, type: "tick", tgt: actor.id, status: s.statusId, amt: amount, eff: effective, stacks: s.stacks, hp: actor.hp100, abs: amount - toHp, ward: defender?.ward100 ?? matron!.ward100,
              ...(guardian ? { shield100: elder!.shield100 } : {}) });
          } else {
            emit({ t, type: "tick", tgt: actor.id, status: s.statusId, amt: amount, eff: effective, stacks: s.stacks, hp: actor.hp100, ...(s.ownerId ? { src: s.ownerId } : {}) });
          }
        }
        checkKing(actor);
        if (actor.hp100 === 0) kill(actor);
      }
    }
    if (!heroes.some(ally => ally.alive) || (!firstAliveEnemy() && !matron?.dormant)) continue;

    // 2. Status expiries
    for (const actor of actors) {
      if (!actor.alive || actor.statuses.length === 0) continue;
      const kept: StatusState[] = [];
      let beforeSurgeEnd = 0;
      for (const s of actor.statuses) {
        if (s.expiresAt <= t) {
          if (s.statusId === MANA_SURGE.statusId) beforeSurgeEnd = intervalOf(actor);
          if (rec) emit({ t, type: "status_end", tgt: actor.id, status: s.statusId });
        } else {
          kept.push(s);
        }
      }
      actor.statuses = kept;
      if (beforeSurgeEnd) rescaleHeroWindup(beforeSurgeEnd);
    }

    // The hatch follows already-due DoTs and precedes attacks at the same instant.
    if (matron && t === nextHatch) {
      const { egg, rule } = matron;
      if (!matron.warning) {
        matron.warning = true;
        nextHatch = rule.hatchMs;
        if (rec) emit({ t, type: "status", tgt: egg.id, status: "matron_hatch", stacks: 1, until: nextHatch });
      } else {
        matron.dormant = false;
        matron.warning = false;
        nextHatch = NEVER;
        enemies.push(egg);
        actors.push(egg);
        egg.nextAttackAt = t + intervalOf(egg);
        for (const ally of heroes) if (ally.alive && ally.nextAttackAt < t) ally.nextAttackAt = t;
        if (rec) {
          emit({ t, type: "status_end", tgt: egg.id, status: "matron_hatch", reason: "hatched" });
          emit({ t, type: "status_end", tgt: egg.id, status: "matron_egg", reason: "hatched" });
        }
        bump("matron_hatch");
      }
    }

    // 3. Publish all simultaneous activations before resolving their hits.
    if (elder && hero.alive && t === elder.nextAt) {
      const target = firstAliveEnemy()?.id ?? matron?.egg.id ?? hero.id;
      elder.advance(t, (arm, until, resumed) => {
        const status = "elder_" + arm.id;
        if (!resumed) bump(status);
        if (rec) emit({ t, type: "status", src: hero.id, tgt: hero.id, target, status,
          elder: arm.id, stacks: 1, count: arm.count, powerBp: arm.powerBp, until,
          ...(arm.ascension ? { ascension: arm.ascension } : {}),
          ...(resumed ? { resumed: 1 } : {}), ...(arm.id === "guardian" ? { shield100: elder.shield100 } : {}) });
        if (!resumed && arm.id === "blood" && arm.ascension && hero.hp100 < hero.maxHp100) {
          const amount = mulDivFloor(hero.maxHp100 - hero.hp100, 200 * arm.ascension, BP);
          if (amount) heal(hero, amount, "elder_blood");
        }
        if (!resumed && arm.id === "guardian" && arm.study?.[2] && hero.hp100 < hero.maxHp100) {
          const amount = mulDivFloor(hero.maxHp100, 50 * arm.study[2], BP);
          if (amount) heal(hero, amount, "elder_guardian");
        }
      }, id => {
        if (rec) emit({ t, type: "status_end", src: hero.id, tgt: hero.id, status: "elder_" + id, elder: id });
      }, strikeElder);
    }
    for (const ally of heroes) {
      if (ally.alive && ally.nextAttackAt === t) heroAttack(ally);
    }
    for (const [index, enemy] of enemies.entries()) {
      if (!enemy.alive || enemy.nextAttackAt !== t) continue;
      const target = heroes[index % heroes.length];
      const living = target?.alive ? target : heroes.find(ally => ally.alive);
      if (!living) break;
      enemyAttack(enemy, living);
    }
    // Same-ms hits can interrupt the weave before it resolves.
    if (matron && !matron.dormant && !matron.weaveSpent && matron.boss.alive && heroes.some(ally => ally.alive)) {
      if (matron.weaveEndAt === t) {
        finishWeave("woven");
      } else if (matron.weaveEndAt === NEVER && matron.boss.hp100 * BP <= matron.boss.maxHp100 * matron.rule.thresholdBp) {
        matron.weaveEndAt = t + matron.rule.tellMs;
        if (rec) emit({ t, type: "status", tgt: matron.boss.id, status: "matron_weave", stacks: 1, until: matron.weaveEndAt });
        bump("matron_weave");
      }
    }
    // 4. Same-ms damage (including retaliation) can interrupt the pulse.
    if (root && t === nextRootAt && heroes.some(ally => ally.alive)) {
      const { boss, caster, rule, index } = root;
      if (!root.casting) {
        root.casting = true;
        nextRootAt = rule.pulseTimesMs[index]!;
        if (rec) emit({ t, type: "status", status: "root_pulse", src: caster.id, tgt: caster.id,
          stacks: 1, pulse: index + 1, until: nextRootAt });
      } else {
        endChannel("pulse");
        // Floor each pulse separately so even fractional hundredths never exceed the limit.
        heal(boss, mulDivFloor(boss.maxHp100, rule.healBp, BP), "root_pulse", { src: caster.id, pulse: index + 1 });
        bump("root_pulse");
        const nextPulse = rule.pulseTimesMs[++root.index];
        if (nextPulse !== undefined) nextRootAt = nextPulse - rule.telegraphMs;
      }
    }
    // At the end of the damage pass, only survivors can warn or erupt.
    // Direct, pure, periodic and retaliatory hits all use this same threshold.
    // As with enemy basics, a surviving companion takes over when the lead
    // falls. Never leave a due pulse in the queue without a living target.
    const pulseTarget = pulseRule && pulseBoss.alive && heroes.find(ally => ally.alive);
    if (pulseRule && pulseTarget) {
      if (!pulseSpent && pulseBoss.hp100 * BP <= pulseBoss.maxHp100 * pulseRule.thresholdBp) {
        if (lastRoot) {
          endGuard("unbound");
          protectedType = undefined;
        }
        pulseSpent = true;
        pulseAt = t + pulseRule.telegraphMs;
        if (rec) emit({ t, type: "status", status: pulseId, src: pulseBoss.id, tgt: pulseBoss.id,
          stacks: 1, until: pulseAt });
      } else if (t === pulseAt) {
        finishPulse(lastRoot ? "release" : tide ? "surge" : mantle ? "thaw" : "eruption");
        bump(pulseId);
        const hpBefore = pulseTarget.hp100;
        const power = mulDivFloor(pulseBoss.attack100, pulseRule.hitBp, BP);
        dealDamage(pulseBoss, pulseTarget, power, pulseBoss.damageType, pulseId, "enemy", true);
        afterStrike(pulseBoss, pulseTarget, hpBefore);
      }
    }
    // 5. Channel Mana
    if (t === pendingSurge) {
      pendingSurge = NEVER;
      if (hero.alive && firstAliveEnemy()) {
        const before = intervalOf(hero);
        timedStatus(hero, MANA_SURGE.statusId, MANA_SURGE.durationMs, "class", MANA_SURGE.hasteBp);
        rescaleHeroWindup(before);
      }
    }
  }

  if (root?.casting && outcome !== "victory") endChannel(outcome);
  for (const ally of heroes) endWindup(ally, outcome);
  if (matron && matron.weaveEndAt !== NEVER && outcome !== "victory") finishWeave(outcome);
  if (matron?.dormant) {
    enemies.push(matron.egg);
    if (rec && matron.warning) emit({ t, type: "status_end", tgt: matron.egg.id, status: "matron_hatch", reason: outcome });
  }
  if (king) endForm(outcome === "victory" ? "boss_down" : outcome);
  if (outcome !== "victory") {
    finishPulse(outcome);
    if (mirror) endGuard(outcome);
  }
  if (rec) emit({ t, type: "end", outcome, hp: hero.hp100 });

  const finalOf = (a: ActorState): ActorFinal => ({
    id: a.id,
    hp100: a.hp100,
    maxHp100: a.maxHp100,
    alive: a.alive,
    statuses: a.statuses.map((s) => ({ status: s.statusId, stacks: s.stacks, until: s.expiresAt })),
  });

  return {
    outcome,
    durationMs: t,
    hero: finalOf(hero),
    ...(input.companions ? { party: heroes.map(finalOf) } : {}),
    enemies: enemies.map(finalOf),
    counters,
    ...(elder ? { elderDamage100: elder.damage100 } : {}),
    ...(elder && input.elder!.some(arm => arm.id === "guardian") ? { guardianLeft100: elder.shield100 } : {}),
    eventCount,
    rngDraws: rng.draws,
  };
}
