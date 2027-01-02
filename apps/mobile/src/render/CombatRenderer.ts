// Pixi without eval/new Function: works under strict Content-Security-Policies
// (the private browser preview host) and keeps browser and app builds identical.
import "pixi.js/unsafe-eval";
import { Application, Container, Graphics, Sprite, Texture, TextureSource } from "pixi.js";
import type { CombatEvent } from "@emberbound/shared-types";
import { WorldSky } from "./worldSky";
import { seasonalFoe, encounterVariant, MANA_SURGE, VARIANTS } from "@emberbound/game-core";
import { guardianMaterial } from "../art/chambers";
import { guardianLight, variantTrim, type EnemyMaterial } from "../art/monsterVariants";
import type { CombatFrame } from "../game/session";
import { attackDurations, fxPack, sequenceIndex } from "../art/darkwood";
import { actorPack, productionActorId } from "../art/actors";
import { formationArt, REGIONAL_ENEMY_CUTS } from "../art/regionalArt";
import { buriedActors, delveScene } from "../art/buriedForge";
import { heroImpact } from "../art/heroImpacts";
import { combatPulses, type PulseCut } from "../art/combatPulses";
import { combatReactions, reactionCut, type ReactionCut } from "../art/combatReactions";
import { loreClip, loreCue } from "../art/loreFx";
import { ProductionMotion } from "./productionMotion";
import { RealmGesture } from "./realmGesture";
import { WorldTrophy } from "./worldTrophy";
import { characterOffset, roadAttackStep, smoothAttackOffset, unarmedApproach, UNARMED_ATTACK } from "./characterMotion";
import { heroAttackName, type HeroAppearance } from "../art/gearSkins";
import { HERO_ATTACK_PADDING, heroAttackFrame } from "../art/heroAnimation";
import { auroraSocket, refinedBodySocket, refinedReleasePoint } from "../art/refinedPixelArt";
import { BattleMarks, rankTrim } from "./battleMarks";
import { CanvasInk, type PixelInk } from "./pixelInk";
import { EnvironmentArt } from "./environmentArt";
import { ElderRootArt } from "./elderRoot";
import { ElderArmArt } from "./elderArms";
import { HollowMatronArt } from "./hollowMatron";
import { CalderaDrakeArt } from "./calderaDrake";
import { MirrorGuardArt } from "./mirrorGuard";
import { TidalSurgeArt } from "./tidalSurge";
import { FrostMantleArt } from "./frostMantle";
import { AshenKingArt, BellKeeperArt } from "./duelArt";
import { isFinisher } from "../art/finisherGlyphs";
import { FinisherArt } from "./finisherArt";
import { placeLabels } from "./labelLayout";
import { drawBackground, groundY } from "./background";
import { GLYPHS, glyphCanvas } from "./pixelArt";
import { animationFrame, ART_BUDGET, type Pose } from "../art/types";
import { TextureBank, type SpriteTextures } from "./textures";
import { quietCombat } from "../platform/combatMotion";
import { attackStyle, drawAttackGesture, drawAttackImpact, drawAttackTrail, drawBladeTrail, drawHammerImpact, type EffectPoint } from "./attackEffects";
import { drawCinders, drawFireRing, drawMirrorHit, drawMirrorWard, mageSpellKit, type SpellCharge } from "./mageSpells";

/**
 * PixiJS combat presentation.
 *
 * - Reads CombatFrames from the session and plays the fight's authoritative
 *   event log up to the frame's playback time. It never computes outcomes.
 * - Keeps the original logical grid, rendering painted heroes at two screen
 *   pixels per logical pixel while legacy world textures retain nearest sampling.
 * - Uses one render call per session frame (no separate Pixi ticker).
 * - Can be destroyed and recreated at any time (tab switches, WebGL context loss).
 */

TextureSource.defaultOptions.scaleMode = "nearest";

const COLORS = {
  heroHit: "#f4f1e8",
  crit: "#ffd24a",
  classProc: "#9fd8ff",
  magicProc: "#c9a2ff",
  itemProc: "#9be07a",
  taken: "#ff6b5a",
  heal: "#7ee07a",
  ward: "#8fd0ff",
  burn: "#ff9a3a",
  ember_burn: "#ffbe63",
  poison: "#a6e05a",
  bleed: "#e8505a",
};
const PIP_COLORS: Record<string, number> = {
  burn: 0xff8a3a,
  ember_burn: 0xffbe63,
  poison: 0x9fe05a,
  bleed: 0xd8404a,
  flow: 0x7fd4ff,
  wraps_flow: 0xb0f0ff,
  haste: 0x8edaff,
  root_pulse: 0xc3eb89,
  matron_cocoon: 0xd7cede,
  matron_weave: 0xffbe66,
  drake_eruption: 0xffaa44,
  last_root: 0xffb754,
  mirror_magic: 0xda99ff,
  mirror_physical: 0xffda82,
  tidal_surge: 0x78ffee,
  frost_mantle: 0x86ebff,
  king_haste: 0xf06e3a,
  king_exposed: 0xceeff0,
  death_knell: 0xffc35e,
  delay: 0xffcc75,
};
const FAST_FORWARD_MS = 450;
/** Brief recoil, then clear defeated enemies before the next formation arrives. */
const ENEMY_DEATH_MS = 360;
/** Travel time of approved projectiles (arcane bolt, arrow, venom glob). Presentation only. */
const PROJECTILE_MS = 320;
// A tiny pixel scene is cheaper to paint directly than to emulate a GPU in
// software. Some drivers still accept failIfMajorPerformanceCaveat in that case.
// Keep only the decision for this page, never the device string.
let softwareOnly: boolean | undefined;
function useSoftwareCanvas(): boolean {
  if (softwareOnly !== undefined) return softwareOnly;
  const gl = document.createElement("canvas").getContext("webgl", {
    stencil: true, failIfMajorPerformanceCaveat: true, powerPreference: "low-power",
  });
  if (!gl) return softwareOnly = true;
  try {
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    return softwareOnly = !!info && /swiftshader|llvmpipe|softpipe|software rasterizer|microsoft basic render/i
      .test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
  } finally {
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}

/** How far ahead the renderer looks for attacks to wind up. Longer than any approved lead. */
const PREROLL_WINDOW_MS = 1000;
// Native sockets at each Delve actor's release cel, relative to their planted feet.
const DELVE_RELEASE: Readonly<Record<string, EffectPoint>> = {
  forgotten_watch_scout: [-10,-12], silent_kiln_scout: [-7,-20], drowned_lanterns_scout: [-7,-20],
  mirror_kingdom_scout: [-7,-20], first_root_scout: [-10,-13], broken_crown_guard: [-17,-27],
  white_silence_boss: [-20,-32], drowned_lanterns_boss: [-17,-26], first_root_boss: [-17,-29],
  mirror_kingdom_boss: [-18,-29], silent_kiln_boss: [-16,-26],
};
const PROJECTILE_ACTORS = new Set(["mage", "ranger", "spider", ...Object.keys(DELVE_RELEASE)]);
/** Class technique hits (colour hint only). */
const CLASS_PROCS = new Set(["combo_strike", "flowing_combo", "retaliation", "relentless_finish", "split_arrow", "venom_burst", "piercing_strike"]);
/** Item-owned status lines are named `status:mechanic` (bleed:rend); colour by the family. */
const STATUS_FAMILIES: Record<string, string> = {
  talent_bleed: "bleed", gale_step: "haste", adder_venom: "poison", briar_venom: "poison",
  nightshade: "poison", talent_ember_burn: "ember_burn", momentum_burn: "burn", coal_burn: "burn", splinter: "bleed",
  quickening: "haste", iron_rhythm: "haste", silkstep: "haste", watercourse: "haste", ghost_step: "haste", stillwater_rhythm: "haste",
  rune_venom: "poison", rune_embers: "burn", word_wovenOath: "haste",
  relic_ashenHourglass: "delay", word_strikingGlass: "delay",
  [MANA_SURGE.statusId]: "haste",
};
const statusFamily = (status: unknown): string => {
  const base = String(status).split(":")[0] ?? "";
  return STATUS_FAMILIES[base] ?? base;
};

interface ActorView {
  marks: BattleMarks;
  id: string;
  isHero: boolean;
  root: Container;
  hud: Container;
  body: Sprite;
  shadow: Graphics;
  charge?: Graphics | CanvasInk;
  flash: Sprite;
  aura: Sprite;
  bar: Graphics;
  pips: Graphics;
  tex: SpriteTextures;
  baseX: number;
  minX: number;
  maxX: number;
  displayScale: number;
  hp100: number;
  max100: number;
  shownHp100: number;
  /** Mage ward (C2): absorbs damage before HP; drawn above the HP bar as a share of its cap. */
  ward100: number;
  wardCap100: number;
  alive: boolean;
  statuses: Set<string>;
  lungeAt: number;
  flashAt: number;
  flashAbsorbed: boolean;
  bodySockets?: { head: EffectPoint; chest: EffectPoint; aurora?: EffectPoint };
  strikeTip?: EffectPoint;
  realm?: RealmGesture;
  trophy?: WorldTrophy;
  bladeFrame?: number;
  gestureFrame?: number;
  dustSerial?: number;
  deathAt: number;
  spawnAt: number;
  phase: number;
  vfx: Map<string, Sprite>;
  critAt: number;
  healAt: number;
  spriteName: string;
  variant?: EnemyMaterial;
  attackName: string;
  motion?: ProductionMotion;
  targetId: string;
  emittedAttack: number;
  lastAttack: number;
  groundOffset: number;
  barOffset: number;
  /** Last painted geometry; unchanged pixels do not need new Graphics commands. */
  paintedBar?: { width: number; y: number; fill: number; low: boolean; ward: number; hasWard: boolean; shield: boolean };
  paintedPips?: { y: number; statuses: string[]; burn: "kindled" | "burn" | null };
  wardPhase: "off" | "form" | "idle_loop" | "absorb_hit" | "break";
  wardAt: number;
  cinders?: Graphics;
  cinderPose?: number;
  cinderTickAt?: number;
  crystalWard?: Graphics;
  crystalBright?: boolean;
  crystalSurge?: boolean;
}

interface Floater {
  node: Container;
  actor: ActorView;
  start: number;
  duration: number;
  rise: number;
}

interface Effect {
  node: Graphics | CanvasInk;
  start: number;
  duration: number;
  owner?: string;
  target?: string;
  origin?: EffectPoint;
  update(node: PixelInk, p: number): void;
}

export interface RendererInfo {
  logicalWidth: number;
  logicalHeight: number;
  scale: number;
  renderer: string;
  artDecodedBytes: number;
}

export class CombatRenderer {
  private readonly app: Application;
  private readonly canvasEffects: boolean;
  private attackInk() { return this.canvasEffects ? new CanvasInk() : new Graphics(); }
  private readonly host: HTMLElement;
  private sprites = new TextureBank(() => { this.fightKey = ""; });
  private artScene = "";
  private glyphs = new Map<string, Texture>();
  private background: Sprite | null = null;
  private environment: EnvironmentArt | null = null;
  private preview: ArtPreviewScene | null = null;
  private readonly world = new Container();
  private readonly sky = new WorldSky();
  private readonly actorLayer = new Container();
  private readonly fxLayer = new Container();
  private readonly uiLayer = new Container();
  private actors = new Map<string, ActorView>();
  private floaters: Floater[] = [];
  private labelTop = 27;
  private effects: Effect[] = [];
  private artEffects: { node: Sprite; tex: SpriteTextures; name: string; start: number; duration: number; from: [number, number]; to: [number, number]; hit?: string; owner?: string; target?: string; frameMs?: number; atFeet?: boolean }[] = [];
  private fightKey = "";
  private cursor = 0;
  private events: CombatEvent[] = [];
  /** Whether each scheduled hit has its own gesture. Hasted hits may share one. */
  private prerolled = new Map<number, boolean>();
  private attackSchedule = new Map<number, { interval: number; lead: number }>();
  private launched = new Set<number>();
  private rebuilding = false;
  private lastPlayback = -1;
  private mageCharge: SpellCharge | null = null;
  private roots?: ElderRootArt;
  private arms?: ElderArmArt;
  private release?: FinisherArt;
  private matron?: HollowMatronArt;
  private drake?: CalderaDrakeArt;
  private mirror?: MirrorGuardArt;
  private tide?: TidalSurgeArt;
  private frost?: FrostMantleArt;
  private duel?: BellKeeperArt | AshenKingArt;
  private get caster() { return this.matron ?? this.drake ?? this.frost ?? this.tide ?? this.mirror ?? this.duel; }
  private get bossArt() { return this.roots ?? this.caster; }
  // The Architect combines a sleeping Rootling with guard switches. The
  // Bellmaker's knell can also continue during an eruption warning.
  private get secondCast() { return this.matron ? this.mirror : this.drake ? this.duel : undefined; }
  private heroSprite = "monk";
  private heroAppearance?: HeroAppearance;
  private enemyCount = 1;
  private brood = false;
  private backgroundId = "greenfields";
  private W = 192;
  private H = 120;
  private scale = 3;
  private visible = true;
  private shakeUntil = 0;
  private lastFrame: CombatFrame | null = null;
  private destroyed = false;
  private readonly resizeObserver: ResizeObserver;
  private contextLost = false;
  onContextLost: (() => void) | null = null;

  private constructor(host: HTMLElement, app: Application) {
    this.host = host;
    this.app = app;
    this.canvasEffects = app.renderer.name === "canvas";
    this.world.addChild(this.sky.ink, this.actorLayer, this.fxLayer, this.uiLayer);
    this.resizeObserver = new ResizeObserver(() => this.resize());
  }

  static async create(host: HTMLElement, options: { background?: string; canvasParent?: HTMLElement } = {}): Promise<CombatRenderer> {
    const app = new Application();
    const canvas = document.createElement("canvas");
    const software = useSoftwareCanvas();
    // Keep this small surface in CPU memory on a software adapter.
    if (software) canvas.getContext("2d", { alpha: false, willReadFrequently: true, desynchronized: true });
    await app.init({
      canvas,
      preference: software ? "canvas" : "webgl",
      antialias: false,
      autoStart: false,
      sharedTicker: false,
      autoDensity: false,
      resolution: 2,
      roundPixels: true,
      backgroundAlpha: 1,
      background: "#10182a",
      width: 192,
      height: 120,
      powerPreference: "low-power",
    });
    const r = new CombatRenderer(host, app);
    r.backgroundId = options.background ?? r.backgroundId;
    app.canvas.classList.add("combat-canvas");
    app.canvas.setAttribute("role", "img");
    app.canvas.setAttribute("aria-label", "Battle");
    app.canvas.addEventListener("webglcontextlost", r.handleContextLost);
    app.canvas.addEventListener("contextlost", r.handleContextLost);
    (options.canvasParent ?? host).appendChild(app.canvas);
    app.stage.addChild(r.world);
    r.resize();
    r.resizeObserver.observe(host);
    return r;
  }

  info(): RendererInfo {
    return {
      logicalWidth: this.W,
      logicalHeight: this.H,
      scale: this.scale,
      renderer: this.app.renderer.name,
      artDecodedBytes: this.sprites.decodedBytes + (this.environment?.textureBytes ?? 0),
    };
  }

  setHeroSprite(sprite: string): void {
    if (sprite !== this.heroSprite) {
      this.heroSprite = sprite;
      this.fightKey = "";
    }
  }

  setHeroAppearance(appearance: HeroAppearance): void {
    if (appearance.key === this.heroAppearance?.key) return;
    this.heroAppearance = appearance;
    this.heroSprite = appearance.classId;
    this.clearScene();
    this.sprites.dispose();
    this.sprites = new TextureBank(() => { this.fightKey = ""; }, undefined, appearance, this.backgroundId);
    this.artScene = "";
    this.fightKey = "";
  }

  /** Swap scenery when the displayed region changes. */
  setBackground(id: string): void {
    if (id === this.backgroundId) return;
    this.backgroundId = id;
    this.drawScene();
  }

  setVisible(visible: boolean): void {
    if (visible && !this.visible) this.fightKey = "";
    this.visible = visible;
    if (visible && this.lastFrame) this.onFrame(this.lastFrame);
  }

  private handleContextLost = (event: Event): void => {
    event.preventDefault();
    this.contextLost = true;
    this.onContextLost?.();
  };

  get isContextLost(): boolean {
    return this.contextLost;
  }

  // ---------------------------------------------------------------- layout

  resize(): void {
    if (this.destroyed) return;
    const rect = this.host.getBoundingClientRect();
    // Reserve room for the HUD. A short frame crops the 340px plane, at
    // least 44px of it at the bottom. Two CSS pixels per logical pixel.
    this.labelTop = 27 + Math.ceil(Math.max(0, 340 - 44 - rect.height) / 2);
    const W = Math.max(160, Math.floor(rect.width / 2));
    const H = Math.max(170, Math.floor(rect.height / 2));
    if (W === this.W && H === this.H && this.background) return;
    this.W = W; this.H = H; this.scale = 1;
    this.app.renderer.resize(W, H);
    this.world.scale.set(1);
    this.app.canvas.style.width = `${W * 2}px`;
    this.app.canvas.style.height = `${H * 2}px`;
    this.drawScene();
  }

  private drawScene(): void {
    if (this.destroyed) return;
    if (this.background) {
      this.background.texture.destroy(true);
      this.background.destroy();
    }
    const backgroundTexture = drawBackground(this.backgroundId, this.W, this.H);
    this.background = new Sprite(backgroundTexture);
    this.world.addChildAt(this.background, 0);
    this.environment?.dispose();
    this.environment = new EnvironmentArt(this.backgroundId, this.W, this.H, this.ground(), () => {
      if (this.visible && !this.destroyed && !this.contextLost) this.app.renderer.render(this.app.stage);
    });
    this.world.addChildAt(this.environment.back, 1);
    this.world.addChild(this.environment.front);
    this.fightKey = "";
    if (this.preview) this.renderPreview(this.preview);
    else if (this.lastFrame) this.onFrame(this.lastFrame);
  }

  // --------------------------------------------------------------- frames

  onFrame(frame: CombatFrame, victoryAt?: number): void {
    if (this.destroyed) return;
    this.lastFrame = frame;
    if (!this.visible || this.contextLost) return;
    const now = performance.now();
    const showing = frame.fight ?? frame.lastFight;
    if (!showing || showing.key !== this.fightKey) this.sky.set(frame.season);
    if (showing) {
      if (showing.key !== this.fightKey || (showing.events && showing.events !== this.events)) {
        const at = "surgeAtMs" in showing.record ? showing.record.surgeAtMs : undefined;
        if (at !== undefined && showing.events && this.lastPlayback <= at && showing.key === this.fightKey + "|surge@" + at) {
          // The input follows all events already shown. Keep the actors and their HP on screen.
          this.events = showing.events;
          this.setElderArt();
          this.attackSchedule.clear();
          this.fightKey = showing.key;
          this.prerolled.clear();
          this.launched.clear();
          this.artEffects = this.artEffects.filter(effect => {
            if (!effect.owner || !effect.target) return true;
            effect.node.destroy();
            return false;
          });
        } else this.loadFight(showing, frame, now, frame.fight !== null);
      }
      const t = frame.fight ? frame.elapsedMs : showing.summary.durationMs;
      this.play(t, now);
      // An atlas completing on the last blow can rebuild every actor at the end
      // of the log. Preserve the one live death pose across that rebuild, never
      // replaying earlier hits, sounds or awards from a restored encounter.
      if (victoryAt !== undefined && showing.summary.outcome === "victory" && t === showing.summary.durationMs) {
        const boss = this.actors.get("e0");
        if (boss && !boss.alive && boss.deathAt !== victoryAt) {
          boss.deathAt = victoryAt;
          boss.motion?.death(victoryAt);
        }
      }
      if (!frame.fight && frame.run && frame.run.phase === "rest") this.showRecovery(frame);
    } else if (this.fightKey !== "idle") {
      this.clearScene();
      this.fightKey = "idle";
      this.spawnHero(frame.heroMaxHp100, frame.carriedHp100 ?? frame.heroMaxHp100, now);
    }
    this.animate(now);
    this.app.renderer.render(this.app.stage);
  }

  private clearScene(): void {
    this.app.canvas.setAttribute("aria-label", "Battle");
    this.arms?.dispose();
    this.arms = undefined;
    this.brood = false;
    this.mageCharge = null;
    this.release?.ink.destroy();
    this.release = undefined;
    this.bossArt?.ink.destroy();
    this.secondCast?.ink.destroy();
    this.roots = undefined;
    this.matron = undefined;
    this.drake = undefined;
    this.mirror = undefined;
    this.tide = undefined;
    this.frost = undefined;
    this.duel = undefined;
    for (const a of this.actors.values()) { a.root.destroy({ children: true }); a.hud.destroy({ children: true }); }
    this.actors.clear();
    for (const f of this.floaters) f.node.destroy({ children: true });
    this.floaters = [];
    for (const e of this.effects) e.node.destroy();
    this.effects = [];
    for (const e of this.artEffects) e.node.destroy();
    this.artEffects = [];
    this.prerolled.clear(); this.launched.clear(); this.attackSchedule.clear(); this.lastPlayback = -1;
  }

  private setElderArt(): void {
    this.arms?.dispose();
    this.arms = this.events.some(e => e.type === "status" && e.elder)
      ? new ElderArmArt(this.events, this.sprites, this.fxLayer, this.uiLayer, (id, feet) => {
        const a = this.actors.get(id);
        if (!a) return;
        return feet ? [a.root.x, this.ground() + a.groundOffset] : this.actorContact(a);
      }) : undefined;
  }

  private loadFight(fight: NonNullable<CombatFrame["fight"]>, frame: CombatFrame, now: number, live: boolean): void {
    const previousHero = this.actors.get("hero");
    const heroHp = previousHero ? previousHero.shownHp100 : null;
    this.clearScene();
    const names = fight.setup.enemies.map(e => e.sprite);
    const region = formationArt(this.backgroundId, names);
    this.brood = region === "brood";
    const record = fight.record;
    // Practice replays use Adventure enemies but have no run or settled fight.
    const variants = (frame.run || !live) && record.format !== "emberbound-boss-fight-record/1"
      ? fight.setup.enemies.map(e => encounterVariant(record, e.index)) : [];
    const season=frame.run && frame.season;
    const visitor=season && record.format!=="emberbound-boss-fight-record/1" &&
      seasonalFoe(season,record.seed,record.encounter.stageIndex,0) && !variants[0] ? season : undefined;
    const finishes = fight.setup.enemies.map((e, i) => guardianMaterial(region, e.archetypeId) ?? variants[i] ?? (i===0?visitor?.id:undefined));
    const materials = names.map((name, i) => finishes[i] ? name + "#" + finishes[i] : name);
    const artScene = sceneAssets(region, this.heroSprite, materials);
    const labels = fight.setup.enemies.map((e, i) => variants[i] ? VARIANTS[variants[i]!].name + " " + e.name : (i===0&&visitor?visitor.title+" ":"")+e.name);
    this.app.canvas.setAttribute("aria-label", "Battle against " + labels.join(", "));
    if (artScene !== this.artScene) {
      this.sprites.dispose();
      this.sprites = new TextureBank(() => { this.fightKey = ""; }, undefined, this.heroAppearance, region);
      this.artScene = artScene;
    }
    this.fightKey = fight.key;
    this.events = fight.events ?? [];
    this.cursor = 0;
    this.rebuilding = true;
    this.prerolled.clear();
    this.enemyCount = fight.setup.enemies.length;
    const slots = slotPositions(this.enemyCount, this.W, region);
    const hero = this.spawnHero(fight.hero.maxHp100, heroHp ?? fight.record.startHp100 ?? fight.hero.maxHp100, now);
    const kit = mageSpellKit(fight.hero);
    if (kit) this.mageCharge = { kit, attacks: 0, filled: 0, lastAttackMs: -1,
      x: hero.baseX, y: this.ground() + hero.barOffset + 5 };
    hero.statuses.clear();
    const [boss, support, egg] = fight.setup.enemies;
    const hasEgg = boss?.cocoon && egg
      && this.events.some(e => e.type === "status" && e.status === "matron_egg" && e.tgt === egg.id);
    const hasEruption = boss?.drakeEruption && !support && (boss.archetypeId === "hollow_smith" || boss.archetypeId === "silent_kiln_boss"
      || (boss.archetypeId === "caldera_drake" && "zoneId" in fight.record.encounter && fight.record.encounter.zoneId === "ashen_mountains"));
    const knell = boss?.behavior?.kind === "knell" ? boss.behavior : undefined;
    const encounter = fight.record.encounter;
    const hasForms = boss?.kingForms && "bossId" in encounter && encounter.bossId === "ashen_king"
      && encounter.tier >= 1 && encounter.tier <= 5;
    const enteredAt = live ? now - (hasEgg || hasEruption || boss?.frostMantle || boss?.tidalSurge || boss?.mirrorGuard || knell || hasForms ? frame.elapsedMs : 0) : now - 10_000;
    fight.setup.enemies.forEach((e, i) => {
      const view = this.makeActor(e.id, e.sprite, false, slots[i] ?? this.W * 0.7, e.maxHp100, e.maxHp100, finishes[i]);
      // Re-entering during a warning must not hide the actor underneath it.
      view.spawnAt = enteredAt + i * 60;
      view.phase = i * 1.7;
    });
    if (boss && support?.rootHeal && (boss.sprite === "forgotten_watch_boss" || (boss.sprite === "root_boss" && support.sprite === "sprout"))) {
      this.roots = new ElderRootArt(this.actors.get(boss.id)!, this.actors.get(support.id)!);
    } else if (hasEgg) {
      this.matron = new HollowMatronArt(this.actors.get(boss.id)!, this.actors.get(egg.id)!);
    }
    if (boss?.mirrorGuard) {
      this.mirror = new MirrorGuardArt(this.actors.get(boss.id)!);
    } else if (boss?.tidalSurge) {
      this.tide = new TidalSurgeArt(this.actors.get(boss.id)!, hero);
    } else if (boss?.frostMantle) {
      this.frost = new FrostMantleArt(this.actors.get(boss.id)!, hero);
    } else if (hasEruption) {
      this.drake = new CalderaDrakeArt(this.actors.get(boss.id)!, hero);
    }
    if (boss && knell) {
      this.duel = new BellKeeperArt(this.actors.get(boss.id)!, hero, knell);
    } else if (boss && hasForms) {
      this.duel = new AshenKingArt(this.actors.get(boss.id)!);
    }
    if (this.bossArt) this.fxLayer.addChild(this.bossArt.ink);
    if (this.secondCast) this.fxLayer.addChild(this.secondCast.ink);
    this.setElderArt();
    if (!quietCombat()) for (const mechanic of fight.hero.mechanics) {
      const cue = loreClip(mechanic.id);
      if (cue) this.sprites.optional(`vfx/lore/${cue}`);
    }
    if (fight.hero.mechanics.some(m => m.kind === "path_finisher")) {
      this.release = new FinisherArt(new Graphics(), id => {
        const actor = this.actors.get(id);
        return actor ? [actor.root.x, actor.root.y] : undefined;
      });
      this.fxLayer.addChild(this.release.ink);
    }
    this.layoutEnemyHud();
  }

  private spawnHero(max100: number, hp100: number, now: number): ActorView {
    const x = this.brood ? broodLane(this.W, 0) : Math.round((this.W - 224) / 2 + 50);
    const hero = this.makeActor("hero", this.heroSprite, true, x, max100, hp100);
    hero.spawnAt = now - 10_000;
    return hero;
  }

  private makeActor(id: string, spriteName: string, isHero: boolean, x: number, max100: number, hp100: number, variant?: EnemyMaterial): ActorView {
    const tex = this.sprites.get(spriteName, variant);
    const attackName = isHero ? heroAttackName(this.heroAppearance?.classId === spriteName ? this.heroAppearance : undefined) : spriteName;
    // Enlarge the small placeholder silhouettes where their formation has room.
    const placeholderEnemy = !isHero && !tex.asset;
    const targetScale = placeholderEnemy ? 2 : tex.scale;
    // Limit unusually wide art to its slot; quantize to whole device pixels.
    const available = isHero ? this.W * 0.29 : this.W * (this.enemyCount >= 3 ? 0.16 : this.enemyCount === 2 ? 0.25 : 0.3);
    const wanted = Math.min(targetScale, available / tex.width, (this.H * 0.65) / tex.height);
    const displayScale = actorPack[spriteName] ? 1 : Math.min(wanted, Math.max(1 / this.scale, Math.floor(wanted * this.scale) / this.scale));
    const leftWidth = ((isHero ? "right" : "left") === tex.facing ? tex.anchorX : tex.width - tex.anchorX) * displayScale;
    if (actorPack[spriteName]) {
      for (const pose of ["attack", "hit", "death", "flash"]) this.sprites.optional(`${productionActorId(spriteName)}/${pose}`, variant);
      const effects = attackName === "unarmed" ? [] : attackName === "mage" ? ["arcane_bolt", "arcane_bolt_hit"] : attackName === "ranger" ? ["arrow", "arrow_hit"] : attackName === "monk" ? ["monk_impact", "monk_impact_crit"] : attackName === "warrior" ? ["warrior_impact", "warrior_impact_crit"] : attackName === "wolf" ? ["wolf_bite"] : attackName === "spider" ? ["venom_glob", "venom_splash"] : [];
      if (spriteName === "mage") effects.push("arcane_ward_back", "arcane_ward_front");
      if (isHero) for (const crit of [false, true]) {
        const key = heroImpact(attackName, crit);
        if (key) effects.push("heroes/" + key);
      }
      if (this.backgroundId === "greenfields") {
        if (attackName === "warrior") effects.push("greenfields/slash", "greenfields/critical");
        if (spriteName === "root_boss") effects.push("greenfields/boss");
      }
      for (const fx of effects) this.sprites.optional(`vfx/${fx}`);
    }
    const production = actorPack[spriteName];
    let minX = leftWidth + 2;
    let maxX = this.W - 2 - (tex.width * displayScale - leftWidth);
    if (production && isHero && !quietCombat()) {
      // Two shared sheets. Warm the cuts before a first hit, without reading ahead.
      for (const sheet of [combatPulses, combatReactions])
        for (const cut of sheet) this.sprites.optional(cut.id);
    }
    if (production) {
      const clips = Object.values(production.animations);
      const left = Math.max(...clips.map(c => c.anchor[0]!)) + (isHero ? HERO_ATTACK_PADDING.left : 0);
      const right = Math.max(...clips.map(c => c.frame[0]! - c.anchor[0]!)) + (isHero ? HERO_ATTACK_PADDING.right : 0);
      minX = left + 2; maxX = this.W - right - 2;
      // Only transparent atlas padding may cross the canvas. All hero poses have
      // 64 native pixels left of the pivot, all brood poses fit in 26 to the right.
      if ((this.brood || this.backgroundId === "buried_forge" || delveScene(this.backgroundId)) && isHero) minX = 32;
      const rank = REGIONAL_ENEMY_CUTS[this.backgroundId + "_rank"];
      if (rank && this.enemyCount > 1 && isHero) minX = 32;
      if (rank?.includes(spriteName) && this.enemyCount === 3) maxX = this.W - 18;
      if (this.brood && !isHero && spriteName !== "matron") maxX = this.W - 14;
      if (buriedActors[spriteName] && spriteName !== "hollow_smith" && !spriteName.endsWith("_boss"))
        maxX = this.W - (delveScene(this.backgroundId) && this.backgroundId !== "broken_crown" ? 20 : 25);
    }
    x = Math.round(Math.max(minX, Math.min(maxX, x)));
    const root = new Container();
    const body = new Sprite(tex.normal);
    const flash = new Sprite(tex.flash);
    const aura = new Sprite(tex.flash);
    for (const s of [aura, body, flash]) {
      s.anchor.set(tex.anchorX / tex.width, tex.anchorY / tex.height);
      s.scale.set(displayScale * ((isHero ? "right" : "left") === tex.facing ? 1 : -1), displayScale);
    }
    flash.alpha = 0;
    aura.alpha = 0;
    aura.tint = 0x7fd4ff;
    const bar = new Graphics();
    const pips = new Graphics();
    const radius = isHero ? 10 : spriteName === "wisp" ? 6 : Math.round(tex.width * displayScale / 4);
    const shadow = new Graphics()
      .rect(2 - radius, -1, 2 * radius - 4, 3).rect(-radius, 0, 2 * radius, 1)
      .fill({ color: 0x171820, alpha: .36 });
    root.addChild(shadow, aura, body, flash);
    const hud = new Container(); hud.addChild(bar, pips); this.uiLayer.addChild(hud);
    root.position.set(x, this.ground());
    this.actorLayer.addChild(root);
    const marks = new BattleMarks(spriteName, isHero ? this.heroAppearance : undefined, guardianLight(variant));
    root.addChild(marks.ink);
    const view: ActorView = {
      marks,
      id,
      isHero,
      root,
      hud,
      body,
      shadow,
      flash,
      aura,
      bar,
      pips,
      tex,
      baseX: x,
      minX,
      maxX,
      displayScale,
      hp100,
      max100,
      shownHp100: hp100,
      ward100: 0,
      wardCap100: 0,
      alive: hp100 > 0,
      statuses: new Set(),
      lungeAt: -1,
      flashAt: -1,
      flashAbsorbed: false,
      deathAt: -1,
      spawnAt: -1,
      phase: 0,
      vfx: new Map(),
      critAt: -10000,
      healAt: -10000,
      spriteName,
      variant,
      attackName,
      realm: !isHero && (!this.brood || spriteName === "matron")
        ? RealmGesture.forActor(this.backgroundId, spriteName, this.sprites, root, aura) : undefined,
      trophy: WorldTrophy.mount(spriteName, variant, this.sprites, root, aura),
      motion: production ? new ProductionMotion({ ...production, animations: { ...production.animations,
        attack: attackName === "unarmed" ? UNARMED_ATTACK : actorPack[attackName]!.animations.attack } }, isHero || !!buriedActors[spriteName]) : undefined,
      targetId: "", emittedAttack: -1, lastAttack: -10000,
      barOffset: 8,
      groundOffset: 0,
      wardPhase: "off", wardAt: 0,
    };
    this.actors.set(id, view);
    this.drawBar(view);
    return view;
  }

  // ------------------------------------------------------------- playback

  private play(t: number, now: number): void {
    // A suspended/reconstructed renderer settles historical state without replaying old VFX.
    const settling = this.rebuilding || (this.lastPlayback >= 0 && t - this.lastPlayback > FAST_FORWARD_MS);
    if (settling) {
      this.bossArt?.settle();
      this.secondCast?.settle();
      this.release?.settle();
      for (const effect of this.effects) effect.node.destroy();
      this.effects = [];
      for (const effect of this.artEffects) effect.node.destroy();
      this.artEffects = [];
      this.prerolled.clear(); this.launched.clear();
      for (const a of this.actors.values()) if (a.motion && a.alive) a.motion = new ProductionMotion(a.motion.actor, a.motion.completeAttack);
    }
    while (this.cursor < this.events.length) {
      const e = this.events[this.cursor]!;
      if (e.t > t) break;
      this.cursor += 1;
      this.apply(e, now, settling || t - e.t > FAST_FORWARD_MS);
      if (e.type === "attack") this.attackSchedule.delete(this.cursor - 1);
    }
    if (this.mageCharge?.filled === 4 && t - this.mageCharge.lastAttackMs >= 360) {
      this.mageCharge = { ...this.mageCharge, filled: 0 };
    }
    this.rebuilding = false; this.lastPlayback = t;
    this.prerollAttacks(t, now);
  }

  /**
   * Presentation-only wind-up. The combat log records ATTACK and its HIT at the same time
   * (the authoritative contact moment). Production clips need anticipation (and projectiles
   * need flight) before contact, so the attacker's clip starts early enough that the impact
   * frame (melee) or the projectile arrival lands exactly on the logged time. No event is
   * moved, created or skipped; HP, damage numbers and hit reactions still apply at e.t.
   */
  private prerollAttacks(t: number, now: number): void {
    for (let j = this.cursor; j < this.events.length; j++) {
      const e = this.events[j]!;
      if (e.t > t + PREROLL_WINDOW_MS) break;
      if (e.type !== "attack") continue;
      const src = this.actors.get(String(e.src));
      if (!src?.motion || !src.alive) continue;
      // Look ahead once per upcoming attack, even on a 120 Hz display.
      let timing = this.attackSchedule.get(j);
      if (!timing) {
        const clip = src.motion.actor.animations.attack;
        const interval = this.attackInterval(j, String(e.src));
        const durations = attackDurations(clip, interval);
        const impact = clip.impact_frame ?? 1;
        const lead = durations.slice(0, impact).reduce((a, b) => a + b, 0) + (PROJECTILE_ACTORS.has(src.attackName) ? PROJECTILE_MS : 0);
        this.attackSchedule.set(j, timing = { interval, lead });
      }
      const { interval, lead } = timing;
      if (e.t - lead > t) continue;
      const target = this.actors.get(String(e.tgt));
      if (!target?.alive) continue;
      let started = this.prerolled.get(j);
      if (started === undefined) {
        started = src.motion.scheduledAttack(now - (t - (e.t - lead)), interval);
        this.prerolled.set(j, started);
        if (started) {
          src.targetId = String(e.tgt);
          src.lungeAt = now;
        }
      }
      // Neutral projectile only. Contact/critical effects are emitted by the logged HIT.
      if (started && PROJECTILE_ACTORS.has(src.attackName) && t >= e.t - PROJECTILE_MS && !this.launched.has(j)) {
        this.launched.add(j);
        const before = this.artEffects.length;
        this.attackArt(src, target, now - (t - (e.t - PROJECTILE_MS)), true);
        if (this.artEffects.length > before) Object.assign(this.artEffects[this.artEffects.length - 1]!, { owner: src.id, target: target.id });
      }
    }
  }

  /** Time to the same actor's next logged attack (authoritative cadence), for clip fitting only. */
  private attackInterval(index: number, src: string): number {
    const e = this.events[index]!;
    for (let k = index + 1; k < this.events.length; k++) {
      const n = this.events[k]!;
      if (n.type === "attack" && String(n.src) === src) return Math.max(1, n.t - e.t);
    }
    return 1000;
  }

  private apply(e: CombatEvent, now: number, fastForward: boolean): void {
    this.bossArt?.event(e, now, fastForward);
    this.secondCast?.event(e, now, fastForward);
    this.release?.event(e, now, fastForward);
    const cue = !fastForward && loreCue(e);
    if (cue && !quietCombat()) {
      const target = this.actors.get(String(e.tgt));
      const name = "lore/" + cue;
      // Protect the silhouette when several socket effects coincide. A saving
      // feather always takes priority. No extra timers or delayed combat events.
      if (target && (cue === "phoenix" || !this.artEffects.some(fx =>
        fx.target === target.id && fx.name.startsWith("lore/") && now - fx.start < 160))) {
        this.mountedArt(target, now, `vfx/lore/${cue}`, name);
      }
    }
    switch (e.type) {
      case "spawn": {
        const a = this.actors.get(String(e.actor));
        if (a) {
          a.hp100 = Number(e.hp);
          a.max100 = Number(e.max);
          a.shownHp100 = a.hp100;
          this.drawBar(a);
        }
        break;
      }
      case "attack": {
        const src = this.actors.get(String(e.src));
        const tgt = this.actors.get(String(e.tgt));
        if (src?.isHero && this.mageCharge) {
          const previous = this.mageCharge;
          this.mageCharge = { ...previous, attacks: previous.attacks + 1, filled: previous.attacks % 4 + 1, lastAttackMs: e.t };
        }
        if (!src || fastForward) break;
        // A faster logged hit can land during recovery. Keep the visible swing
        // on its original opponent, even when this hit has a different target.
        if (!this.prerolled.has(this.cursor - 1) || this.events[this.cursor - 1] !== e) {
          if (!src.motion || src.motion.scheduledAttack(now, src.lastAttack > 0 ? now - src.lastAttack : 1000)) {
            src.lungeAt = now;
            src.targetId = String(e.tgt);
          }
        }
        src.lastAttack = now;
        if (!src.motion && src.attackName === "mage" && tgt) this.projectile(src, tgt, now);
        break;
      }
      case "hit": {
        const tgt = this.actors.get(String(e.tgt));
        const src = this.actors.get(String(e.src));
        if (!tgt) break;
        tgt.hp100 = Number(e.hp);
        if (e.ward !== undefined) {
          if (tgt.ward100 > 0 && Number(e.ward) <= 0) { tgt.wardPhase = fastForward ? "off" : "break"; tgt.wardAt = now; }
          tgt.ward100 = Number(e.ward);
          this.drawBar(tgt);
        }
        if (fastForward) {
          tgt.shownHp100 = tgt.hp100;
          this.drawBar(tgt);
          break;
        }
        tgt.flashAt = now;
        const absorbed = Number(e.abs ?? 0);
        tgt.flashAbsorbed = absorbed > 0 && Number(e.eff) === 0;
        if (absorbed > 0 && tgt.isHero && !cue && (tgt.spriteName !== "mage" || e.shield100 !== undefined))
          this.pulse(tgt, now, "guard");
        tgt.motion?.hit(now, tgt.flashAbsorbed);
        if (Number(e.abs ?? 0) > 0) { tgt.wardPhase = tgt.ward100 > 0 ? "absorb_hit" : "break"; tgt.wardAt = now; }
        const illustrated = src?.motion && e.via === "basic" && this.events.includes(e)
          ? this.contactArt(src, tgt, now, e.crit === 1) : false;
        if (src && (!cue || cue === "phoenix") && !e.elder && !(this.drake && e.via === "drake_eruption")
          && !(this.tide && e.via === "tidal_surge")
          && !(this.frost && e.via === "frost_mantle")
          && !isFinisher(e.via)) {
          const cut = src.motion && src.isHero && Number(e.eff) > 0 ? reactionCut(e.via) : undefined;
          if (!cut || !this.contactPulse(tgt, now, `reaction/${cut}`))
            this.attackImpact(src, tgt, now, e.crit === 1, String(e.via), illustrated);
        }
        const crit = e.crit === 1;
        const via = String(e.via);
        let color = COLORS.heroHit;
        if (!src?.isHero) color = COLORS.taken;
        else if (crit) color = COLORS.crit;
        else if (via === "talent_fire_ring" || via === "wildfire" || via === "talent_flashover") color = COLORS.burn;
        else if (this.mageCharge?.kit.path === "Mirrorcraft" && (via === "spell_echo" || via === "talent_mirror_bolt")) color = COLORS.ward;
        else if (via !== "basic" && e.dmg === "magic") color = COLORS.magicProc;
        else if (via === "venom_burst") color = COLORS.poison;
        else if (via !== "basic") color = CLASS_PROCS.has(via) ? COLORS.classProc : COLORS.itemProc;
        this.floatDamage(tgt, Number(e.amt), absorbed, color, now, crit);
        if (crit) { tgt.critAt = now; src?.motion?.crit(); }
        if (crit && !src?.motion) this.shakeUntil = now + 120;
        if (via === "wildfire" && !src?.motion) this.ring(tgt, 0xff9a3a, now);
        if ((via === "stormcall" || via === "split_arrow") && src && !src.motion) this.bolt(src, tgt, now);
        if (via === "venom_burst" && !src?.motion) this.ring(tgt, 0x9fe05a, now);
        if (via === "retaliation" && !src?.motion) this.ring(tgt, 0xd8404a, now);
        break;
      }
      case "heal": {
        const tgt = this.actors.get(String(e.tgt));
        if (!tgt) break;
        tgt.hp100 = Number(e.hp);
        if (!fastForward && Number(e.eff) > 0) {
          tgt.healAt = now;
          if (!cue && e.via !== "root_pulse") this.pulse(tgt, now, e.via === "elder_blood" ? "siphon" : "salve");
        }
        if (!fastForward && Number(e.eff) > 0) this.floatNumber(tgt, Math.round(Number(e.eff) / 100), COLORS.heal, 1, now, "", "+");
        if (fastForward) tgt.shownHp100 = tgt.hp100;
        break;
      }
      case "tick": {
        const tgt = this.actors.get(String(e.tgt));
        if (!tgt) break;
        tgt.hp100 = Number(e.hp);
        if (e.ward !== undefined) {
          if (tgt.ward100 > 0 && Number(e.ward) <= 0) { tgt.wardPhase = fastForward ? "off" : "break"; tgt.wardAt = now; }
          tgt.ward100 = Number(e.ward);
          this.drawBar(tgt);
        }
        const family = statusFamily(e.status);
        const cinder = !tgt.isHero && this.mageCharge?.kit.path === "Cinderweaving" && (family === "burn" || family === "ember_burn");
        const color = (COLORS as Record<string, string>)[family] ?? COLORS.burn;
        if (!fastForward) {
          if (cinder) tgt.cinderTickAt = now;
          if (Number(e.abs) > 0 && tgt.isHero && (tgt.spriteName !== "mage" || e.shield100 !== undefined))
            this.pulse(tgt, now, "guard");
          if (Number(e.eff) > 0 && !cinder && !loreClip(e.status)) {
            if (family === "poison") this.pulse(tgt, now, "bile");
            if (family === "burn" || family === "ember_burn" || family === "elder_inferno") this.pulse(tgt, now, "brand");
          }
          this.floatDamage(tgt, Number(e.amt), Number(e.abs ?? 0), color, now, false, cinder ? "♨" : "");
        }
        else tgt.shownHp100 = tgt.hp100;
        break;
      }
      case "ward": {
        const tgt = this.actors.get(String(e.tgt));
        if (!tgt) break;
        const previousWard = tgt.ward100;
        tgt.ward100 = Number(e.ward);
        if (!fastForward && tgt.motion) {
          if (tgt.ward100 > previousWard) { tgt.wardPhase = "form"; tgt.wardAt = now; }
          else if (previousWard > 0 && tgt.ward100 <= 0) { tgt.wardPhase = "break"; tgt.wardAt = now; }
        } else if (tgt.ward100 > 0) tgt.wardPhase = "idle_loop";
        if (e.cap !== undefined) tgt.wardCap100 = Number(e.cap);
        this.drawBar(tgt);
        if (!fastForward && e.via !== "start" && Number(e.amt) > 0) {
          this.floatNumber(tgt, Math.ceil(Number(e.amt) / 100), COLORS.ward, 1, now, "", "◇+");
          if (!tgt.motion) this.ring(tgt, 0x8fd0ff, now);
        }
        break;
      }
      case "status": {
        if (e.elder) break;
        const tgt = this.actors.get(String(e.tgt));
        if (tgt) {
          tgt.statuses.add(String(e.status));
          this.drawPips(tgt);
        }
        break;
      }
      case "status_end": {
        if (e.elder) break;
        const tgt = this.actors.get(String(e.tgt));
        if (tgt) {
          tgt.statuses.delete(String(e.status));
          if (e.status === "matron_cocoon" && tgt === this.matron?.boss) {
            tgt.wardCap100 = 0;
            this.drawBar(tgt);
          } else this.drawPips(tgt);
        }
        break;
      }
      case "death": {
        const a = this.actors.get(String(e.actor));
        if (a) {
          if (!fastForward && a.alive) this.contactPulse(a, now, "reaction/fall");
          a.alive = false;
          a.statuses.clear();
          a.hp100 = 0;
          a.deathAt = fastForward ? now - 10_000 : now;
          a.motion?.death(a.deathAt);
          if (a.wardPhase !== "off") { a.wardPhase = "break"; a.wardAt = now; }
          this.drawPips(a);
        }
        break;
      }
      default:
        break;
    }
  }

  private showRecovery(frame: CombatFrame): void {
    const hero = this.actors.get("hero");
    if (!hero) return;
    // Null means the next run starts at full health, including after defeat.
    const hp100 = frame.carriedHp100 ?? frame.heroMaxHp100;
    if (!hero.alive && hp100 > 0) {
      hero.alive = true;
      hero.deathAt = hero.flashAt = hero.lungeAt = 0;
      hero.ward100 = 0;
      hero.wardPhase = "off";
      if (hero.motion) hero.motion = new ProductionMotion(hero.motion.actor, hero.motion.completeAttack);
      hero.shownHp100 = hp100;
    } else if (hp100 > hero.hp100 && hero.hp100 > 0) {
      const gained = hp100 - hero.hp100;
      this.floatNumber(hero, Math.round(gained / 100), COLORS.heal, 1, performance.now(), "", "+");
    }
    hero.hp100 = hp100;
    hero.max100 = frame.heroMaxHp100;
    hero.statuses.clear();
  }

  // ------------------------------------------------------------ animation

  private animate(now: number): void {
    const ground = this.ground();
    const quiet = quietCombat();
    this.environment?.animate(now, quiet);
    this.sky.draw(this.W,this.H,ground,now,quiet);
    this.roots?.draw(this.lastPlayback, now, ground, quiet);
    let vfxCount = 0;
    for (const a of this.actors.values()) {
      a.hud.visible = a.isHero || a.alive;
      if (a.motion) {
        a.root.alpha = a.alive && a.spawnAt > 0 ? Math.max(0, Math.min(1, (now - a.spawnAt) / 250)) : 1;
        this.animateProduction(a, now);
        this.animateMageStatus(a, now, quiet);
        // A melee step crosses the enemy lane. Keep the weapon, striking
        // hand and its trail together in the foreground through the return.
        const melee = a.attackName === "warrior" || a.attackName === "monk" || a.attackName === "unarmed";
        a.root.zIndex = a.groundOffset + (a.isHero && melee && a.motion.pose === "attack" ? 1 : 0);
        // Keep health/status labels steady while the character steps into an attack.
        a.hud.position.set(a.baseX, ground + a.groundOffset);
        a.body.tint = 0xffffff; a.aura.alpha = 0;
        a.shownHp100 = a.hp100; this.drawBar(a);
        continue;
      }
      const pose: Pose = this.preview && a.isHero ? this.preview.pose : !a.alive ? "death" : now - a.flashAt < 140 && a.flashAt > 0 ? "hit" : now - a.lungeAt < 180 && a.lungeAt > 0 ? "attack" : "idle";
      if (a.tex.asset) {
        const start = pose === "death" ? a.deathAt : pose === "hit" ? a.flashAt : pose === "attack" ? a.lungeAt : 0;
        const frame = a.tex.frames[quiet && pose === "idle" ? 0 : animationFrame(a.tex.asset, pose, this.preview && a.isHero ? this.preview.timeMs : now - start)]!;
        a.body.texture = frame.normal;
        a.flash.texture = a.aura.texture = frame.flash;
      }
      const activeFx = new Set([...a.statuses].map(statusFamily));
      if (a.ward100 > 0 && a.alive) activeFx.add("ward");
      if (now - a.critAt < 350) activeFx.add("crit");
      if (now - a.healAt < 350) activeFx.add("heal");
      if (a.flashAt > 0 && now - a.flashAt < 140) activeFx.add("hit");
      for (const s of a.vfx.values()) s.visible = false;
      for (const name of activeFx) {
        if (!a.alive || vfxCount >= ART_BUDGET.maxVfx) break;
        const tex = this.sprites.optional(`vfx/${name}`);
        if (!tex?.asset) continue;
        let sprite = a.vfx.get(name);
        if (!sprite) { sprite = new Sprite(tex.normal); a.root.addChild(sprite); a.vfx.set(name, sprite); }
        sprite.visible = true;
        sprite.texture = tex.frames[animationFrame(tex.asset, "idle", now)]!.normal;
        sprite.anchor.set(tex.anchorX / tex.width, tex.anchorY / tex.height);
        const native = a.tex.asset?.attachments.chest ?? { x: a.tex.anchorX, y: a.tex.height / 2 };
        sprite.position.set(Math.round((native.x - a.tex.anchorX) * a.body.scale.x), Math.round((native.y - a.tex.anchorY) * a.displayScale));
        sprite.scale.set(Math.max(1 / this.scale, Math.floor(tex.scale * this.scale) / this.scale));
        vfxCount += 1;
      }
      let x = a.baseX;
      let y = ground + a.groundOffset;
      a.root.zIndex = a.groundOffset;
      // spawn slide-in
      if (a.spawnAt > 0) {
        const p = Math.min(1, (now - a.spawnAt) / 350);
        if (p < 1) {
          if (!quiet) x += Math.round((1 - p) * (1 - p) * this.W * 0.35);
          a.root.alpha = Math.max(0, p);
        } else {
          a.root.alpha = 1;
        }
      }
      // Feet stay on the ground; breathing belongs inside the illustrated pose.
      // lunge
      if (!quiet && a.lungeAt > 0) {
        const p = (now - a.lungeAt) / 180;
        if (p < 1) x += Math.round(Math.sin(p * Math.PI) * (a.isHero ? 6 : -5));
      }
      // hit flash + knockback
      if (a.flashAt > 0) {
        const p = (now - a.flashAt) / 140;
        a.flash.alpha = p < 1 ? (quiet ? .16 : 1) * (1 - p) : 0;
        if (!quiet && p < 0.5) x += a.isHero ? -1 : 1;
      }
      // death
      if (a.deathAt > 0) {
        const p = Math.min(1, (now - a.deathAt) / 450);
        a.root.alpha = 1 - p;
        y += Math.round(p * 3);
        a.body.tint = 0x777777;
      }
      // haste aura
      const hasted = a.statuses.has("flow") || a.statuses.has("wraps_flow");
      a.aura.alpha = hasted ? 0.35 + 0.15 * Math.sin(now / 90) : 0;
      a.aura.x = hasted ? -2 : 0;
      a.root.position.set(Math.round(x), Math.round(y));
      this.animateMageStatus(a, now, quiet);
      a.shadow.y = ground + a.groundOffset - a.root.y;
      a.hud.position.copyFrom(a.root.position); a.hud.alpha = a.root.alpha;
      // health bar easing
      if (a.shownHp100 !== a.hp100) {
        const diff = a.hp100 - a.shownHp100;
        const step = Math.max(1, Math.abs(diff) * 0.25);
        a.shownHp100 = Math.abs(diff) <= step ? a.hp100 : a.shownHp100 + Math.sign(diff) * step;
        this.drawBar(a);
      }
    }
    this.caster?.draw(this.lastPlayback, now, ground, quiet);
    this.secondCast?.draw(this.lastPlayback, now, ground, quiet);
    this.release?.draw(now, quiet);
    if (this.release?.ink.visible && this.fxLayer.children.at(-1) !== this.release.ink) {
      this.fxLayer.setChildIndex(this.release.ink, this.fxLayer.children.length - 1);
    }
    this.actorLayer.sortableChildren = true;
    this.animateArtEffects(now);
    // screen shake
    if (!quiet && now < this.shakeUntil) {
      this.world.x = (Math.floor(now / 30) % 2 === 0 ? 1 : -1) * this.scale;
    } else {
      this.world.x = 0;
    }
    // floating numbers
    this.floaters = this.floaters.filter((f) => {
      const p = (now - f.start) / f.duration;
      if (p >= 1) {
        f.node.destroy({ children: true });
        return false;
      }
      const [x, y] = this.actorHead(f.actor);
      const lift = quiet ? 0 : f.rise * (1 - Math.pow(1 - Math.min(1, Math.max(0, p) * 1.35), 2));
      f.node.position.set(Math.round(x), Math.round(y - lift));
      f.node.alpha = p > 0.75 ? (1 - p) / 0.25 : 1;
      return true;
    });
    const labelTop = this.arms?.draw(this.lastPlayback, now, !!this.lastFrame?.fight,
      this.W, this.labelTop, quiet, ART_BUDGET.maxVfx - this.artEffects.length) ?? this.labelTop;
    placeLabels(this.floaters, this.W, labelTop);
    this.effects = this.effects.filter((e) => {
      if (e.owner && (quiet || !this.actors.get(e.owner)?.alive || !this.actors.get(e.target!)?.alive)) {
        e.node.destroy();
        return false;
      }
      const p = (now - e.start) / e.duration;
      if (p >= 1) {
        e.node.destroy();
        return false;
      }
      e.node.visible = p >= 0;
      if (p >= 0) e.update(e.node, p);
      return true;
    });
  }

  // ------------------------------------------------------------- drawing

  private drawBar(a: ActorView): void {
    const width = a.isHero ? 28 : 20;
    const x = -Math.floor(width / 2);
    const y = a.barOffset;
    const fill = a.max100 > 0 ? Math.max(0, Math.round((a.shownHp100 / a.max100) * (width - 2))) : 0;
    const low = a.shownHp100 / Math.max(1, a.max100) < 0.3;
    const hasWard = a.wardCap100 > 0;
    const ward = hasWard && a.ward100 > 0 ? Math.max(1, Math.min(width - 2, Math.round((a.ward100 / a.wardCap100) * (width - 2)))) : 0;
    const shield = ward > 0 && a.alive;
    this.drawPips(a);
    const painted = a.paintedBar;
    if (painted && painted.width === width && painted.y === y && painted.fill === fill && painted.low === low && painted.ward === ward && painted.hasWard === hasWard && painted.shield === shield) return;
    a.paintedBar = { width, y, fill, low, ward, hasWard, shield };
    const g = a.bar;
    g.clear();
    g.rect(x, y, width, 4).fill(0x14121a);
    rankTrim(g,a.spriteName,x,y,width);
    // The tightest formation only leaves three pixels between health bars.
    // Keep the crest above its owner's left edge and stack status pips beside it.
    if (a.variant) variantTrim(g, a.variant, x + 1, y - 7);
    g.rect(x + 1, y + 1, width - 2, 2).fill(0x3a2a30);
    if (fill > 0) {
      g.rect(x + 1, y + 1, fill, 2).fill(low ? 0xf08a3a : a.isHero ? 0x499d80 : 0xd8434a);
      g.rect(x + 1, y + 1, fill, 1).fill(low ? 0xffb070 : a.isHero ? 0x8ed7ac : 0xf06a6a);
    }
    if (hasWard) {
      // Ward: a thin pale-blue bar just above the HP bar, filled as a share of the ward's cap.
      g.rect(x, y - 2, width, 2).fill(0x14121a);
      if (ward > 0) g.rect(x + 1, y - 1, ward, 1).fill(0x8fd0ff);
      // Reuse this actor's graphics: no extra ticker, objects or gameplay state.
      // A small shield stays visible even when the ward is only a fraction of its cap.
      if (shield) {
        g.poly([x - 7, y, x - 2, y, x - 2, y + 4, x - 4, y + 6, x - 7, y + 4]).fill(0x8fd0ff);
        g.rect(x - 5, y + 1, 1, 3).fill(0x245578);
      }
    }
  }

  private drawPips(a: ActorView): void {
    const y = a.barOffset - 3 - (a.wardCap100 > 0 ? 2 : 0); // above the ward bar when there is one
    const painted = a.paintedPips;
    if (painted && painted.y === y && painted.statuses.length === a.statuses.size) {
      let i = 0;
      let same = true;
      for (const status of a.statuses) {
        if (painted.statuses[i++] !== status) { same = false; break; }
      }
      if (same) return;
    }
    const families = [...new Set([...a.statuses].map(statusFamily))];
    a.paintedPips = { y, statuses: [...a.statuses], burn: families.includes("ember_burn") ? "kindled" : families.includes("burn") ? "burn" : null };
    const g = a.pips;
    g.clear();
    const visible = families.slice(0, 6);
    for (const [index, family] of visible.entries()) {
      const x = a.variant ? -2 + (index % 3) * 4 : index * 4 - Math.floor(visible.length * 2);
      const top = a.variant && index >= 3 ? y - 3 : y;
      g.rect(x, top, 3, 2).fill(0x14121a);
      g.rect(x, top, 2, 2).fill(PIP_COLORS[family] ?? 0xffffff);
    }
  }

  private glyph(ch: string, color: string): Texture {
    const key = `${ch}|${color}`;
    let tex = this.glyphs.get(key);
    if (!tex) {
      tex = Texture.from({ resource: glyphCanvas(ch, color), scaleMode: "nearest" });
      this.glyphs.set(key, tex);
    }
    return tex;
  }

  private floatNumber(a: ActorView, value: number, color: string, size: number, now: number, suffix: string, prefix = ""): void {
    const text = `${prefix}${value}${suffix}`;
    const node = new Container();
    [...text].forEach((ch, i) => {
      if (!GLYPHS[ch]) return;
      const s = new Sprite(this.glyph(ch, color));
      s.position.set(i * 4, 0);
      node.addChild(s);
    });
    node.scale.set(size);
    const width = (text.length * 4 + 1) * size;
    const x = -Math.floor(width / 2);
    const y = -13 - (size - 1) * 4;
    const [headX, headY] = this.actorHead(a);
    node.position.set(headX + x, headY + y);
    this.uiLayer.addChild(node);
    this.floaters.push({ node, actor: a, start: now, duration: size > 1 ? 900 : 700, rise: 8 });
    if (this.floaters.length > 40) {
      const old = this.floaters.shift();
      old?.node.destroy({ children: true });
    }
  }

  private floatDamage(a: ActorView, total: number, absorbed: number, color: string, now: number, crit = false, prefix = ""): void {
    const damage = total - absorbed;
    if (damage > 0) this.floatNumber(a, Math.max(1, Math.round(damage / 100)), color, crit ? 2 : 1, now, crit ? "!" : "", prefix);
    if (absorbed > 0) this.floatNumber(a, Math.ceil(absorbed / 100), COLORS.ward, 1, now, "", "◇");
  }

  private projectile(src: ActorView, tgt: ActorView, now: number): void {
    if (this.effects.length >= ART_BUDGET.maxVfx) return;
    const node = new Graphics();
    this.fxLayer.addChild(node);
    const sx = src.baseX + 8;
    const sy = src.root.y - Math.floor(src.tex.height * 0.6);
    const tx = tgt.baseX;
    const ty = tgt.root.y - Math.floor(tgt.tex.height * 0.5);
    this.effects.push({
      node,
      start: now,
      duration: 160,
      update: (g, p) => {
        g.clear();
        const x = Math.round(sx + (tx - sx) * p);
        const y = Math.round(sy + (ty - sy) * p);
        g.rect(x - 1, y - 1, 3, 3).fill(0xff9a3a);
        g.rect(x, y, 1, 1).fill(0xfff0a0);
        g.rect(x - 3, y, 2, 1).fill(0xc85a2a);
      },
    });
  }

  private ring(tgt: ActorView, color: number, now: number): void {
    if (this.effects.length >= ART_BUDGET.maxVfx) return;
    const node = new Graphics();
    this.fxLayer.addChild(node);
    const cx = tgt.baseX;
    const cy = tgt.root.y - Math.floor(tgt.tex.height / 2);
    this.effects.push({
      node,
      start: now,
      duration: 260,
      update: (g, p) => {
        g.clear();
        const r = Math.round(3 + p * 9);
        g.rect(cx - r, cy, 2, 1).fill(color);
        g.rect(cx + r - 1, cy, 2, 1).fill(color);
        g.rect(cx, cy - r, 1, 2).fill(color);
        g.rect(cx, cy + r - 1, 1, 2).fill(color);
        g.alpha = 1 - p;
      },
    });
  }

  private bolt(src: ActorView, tgt: ActorView, now: number): void {
    if (this.effects.length >= ART_BUDGET.maxVfx) return;
    const node = new Graphics();
    this.fxLayer.addChild(node);
    const x0 = src.baseX;
    const x1 = tgt.baseX;
    const y = tgt.root.y - Math.floor(tgt.tex.height * 0.6);
    this.effects.push({
      node,
      start: now,
      duration: 180,
      update: (g, p) => {
        g.clear();
        const steps = Math.max(2, Math.floor(Math.abs(x1 - x0) / 4));
        for (let i = 0; i < steps; i += 1) {
          const x = Math.round(x0 + ((x1 - x0) * i) / steps);
          g.rect(x, y + ((i * 7 + Math.floor(p * 10)) % 3) - 1, 2, 1).fill(0x9fd8ff);
        }
        g.alpha = 1 - p;
      },
    });
  }

  /** DEV-only caller. Synthetic presentation, never a PreparedFight or game command. */
  renderPreview(scene: ArtPreviewScene): void {
    if (this.destroyed || this.contextLost) return;
    this.preview = scene;
    this.events = [];
    this.heroSprite = scene.hero;
    this.enemyCount = scene.enemies.length;
    this.clearScene();
    const region = formationArt(this.backgroundId, scene.enemies);
    this.brood = region === "brood";
    const signature = sceneAssets(region, scene.hero, scene.enemies);
    if (signature !== this.artScene) {
      this.sprites.dispose();
      this.sprites = new TextureBank(() => { if (this.preview) this.renderPreview(this.preview); }, undefined, this.heroAppearance, region);
      this.artScene = signature;
    }
    const now = 10000 + scene.timeMs;
    const hero = this.spawnHero(10000, 7000, now);
    const positions = slotPositions(scene.enemies.length, this.W, region);
    scene.enemies.slice(0, 3).forEach((name, i) => this.makeActor(`preview-${i}`, name, false, positions[i]!, 10000, 6500));
    this.layoutEnemyHud();
    if (hero.motion) {
      if (scene.pose === "attack") hero.motion.attack(now - scene.timeMs, 1000);
      if (scene.pose === "hit") hero.motion.hit(now - scene.timeMs, false);
      if (scene.pose === "death") hero.motion.death(now - scene.timeMs);
      hero.targetId = "preview-0";
    }
    if (scene.pose === "attack") hero.lungeAt = now - scene.timeMs % 180;
    if (scene.pose === "hit") hero.flashAt = now - scene.timeMs % 140;
    if (scene.pose === "death") { hero.alive = false; hero.deathAt = now - scene.timeMs % 450; }
    if (scene.effect === "ward") { hero.ward100 = 2400; hero.wardCap100 = 3000; hero.wardPhase = "idle_loop"; }
    else if (["poison", "bleed", "burn"].includes(scene.effect)) hero.statuses.add(scene.effect);
    this.drawBar(hero);
    if (scene.effect === "crit") hero.critAt = now - 100;
    if (scene.effect === "heal") hero.healAt = now - 100;
    if (scene.effect === "crit") this.floatNumber(hero, 42, COLORS.crit, 2, now - 100, "!");
    if (scene.effect === "heal") this.floatNumber(hero, 12, COLORS.heal, 1, now - 100, "", "+");
    this.animate(now);
    this.app.renderer.render(this.app.stage);
  }

  private ground(): number { return this.backgroundId === "darkwood" ? this.H - 50 : groundY(this.H) + 1; }

  private wardLayer(a: ActorView, name: string, index: number): void {
    const tex = this.sprites.optional(`vfx/${name}`);
    if (!tex) return;
    let node = a.vfx.get(name);
    if (!node) {
      node = new Sprite(tex.normal);
      node.anchor.set(tex.anchorX / tex.width, tex.anchorY / tex.height);
      // Both arcs share the ground anchor. The upper arc clears the dressed
      // head and passes behind the wearer while the lower rim stays at the feet.
      node.scale.set(1, 1.2);
      a.root.addChildAt(node, a.root.getChildIndex(a.aura));
      a.vfx.set(name, node);
    }
    node.visible = true; node.texture = tex.frames[index]?.normal ?? tex.normal;
  }

  /** Reuse reaching poses only between attacks. Hit, contact and death retain their original timing. */
  private heldAttackFrame(a: ActorView): number | undefined {
    if (a.motion?.pose !== "idle") return;
    if (this.roots?.sprout === a && this.roots.phase === "charging") return 2;
    const caster = this.caster;
    if (caster?.boss === a && caster.reaching) return 1;
    if (this.secondCast?.boss === a && this.secondCast.reaching) return 1;
  }

  private animateProduction(a: ActorView, now: number): void {
    const motion = a.motion!;
    const sample = motion.sample(now);
    const enemyDeath = !a.isHero && sample.pose === "death";
    let [step, lift] = characterOffset(a.spriteName, sample.pose, sample.index, now - motion.start, a.phase, a.attackName);
    if (enemyDeath) {
      const elapsed = Math.max(0, now - motion.start);
      // Hold the fallen key as debris settles, without delaying settlement.
      const planted = this.roots || this.bossArt?.boss === a;
      if (!planted) step = -Math.round(2 * Math.min(1, elapsed / 120));
      const fade = Math.max(0, Math.min(1, planted ? (elapsed - 220) / 320 : (elapsed - 60) / (ENEMY_DEATH_MS - 60)));
      a.root.alpha = 1 - fade * fade * (3 - 2 * fade);
    }
    const target = this.actors.get(a.targetId);
    if (sample.pose === "attack") {
      [step, lift] = smoothAttackOffset(a.spriteName, a.attackName, sample.index, now - motion.start, motion.attackTiming);
      if (!a.realm && this.enemyCount === 1 && target?.isHero) {
        step = roadAttackStep(a.spriteName, step, a.baseX - target.root.x, now - motion.start, motion.attackTiming);
      }
      if (a.realm && this.enemyCount === 1 && target?.isHero) {
        const reach = a.realm.approach(a.baseX - target.root.x, now - motion.start, motion.attackTiming);
        if (reach > 0) step = Math.max(step, reach);
      }
      if (["unarmed", "warrior", "monk"].includes(a.attackName) && target && a.isHero) {
        const weaponReach = a.attackName === "warrior" ? 13 : a.attackName === "monk" ? 5 : 0;
        step = unarmedApproach(target.baseX - a.baseX - weaponReach, now - motion.start, motion.attackTiming, a.spriteName);
      }
    }
    if (quietCombat()) { step = 0; lift = 0; }
    a.root.position.set(
      Math.round(Math.max(a.minX, Math.min(a.maxX, a.baseX + step * (a.isHero ? 1 : -1)))),
      this.ground() + a.groundOffset + lift,
    );
    a.shadow.y = -lift;
    const id = productionActorId(a.spriteName);
    const held = this.heldAttackFrame(a);
    const pose = held === undefined ? sample.pose : "attack";
    a.strikeTip = undefined;
    const tex = pose === "idle" ? this.sprites.get(a.spriteName, a.variant) : this.sprites.optional(`${id}/${pose}`, a.variant);
    if (tex?.asset) {
      a.tex = tex;
      let frame = held ?? sample.index;
      if (quietCombat() && pose === "idle") frame = 0;
      else if (enemyDeath) frame = Math.min(tex.frames.length - 1, Math.floor(Math.max(0, now - motion.start) * tex.frames.length / ENEMY_DEATH_MS));
      else if (a.isHero && pose === "attack" && tex.frames.length === 8) frame = heroAttackFrame(sample.index, now - motion.start, motion.attackTiming);
      a.body.texture = tex.frames[frame]?.normal ?? tex.normal;
      a.body.anchor.set(tex.anchorX / tex.width, tex.anchorY / tex.height);
      a.body.scale.set(1); a.displayScale = 1;
      a.body.position.set(0, 0);
      a.trophy?.sample(pose, frame, now, quietCombat());
      if (a.realm) {
        const hit = target && sample.pose === "attack" && sample.index > 0 && sample.index < 3
          ? this.actorContact(target) : undefined;
        a.strikeTip = a.realm.sample(pose, frame, now - motion.start, motion.attackTiming, quietCombat(),
          held !== undefined, hit && [hit[0] - a.root.x, hit[1] - a.root.y]);
      }
      const look = a.isHero ? this.heroAppearance : undefined;
      if (look && tex.normal.source.resolution === 2) {
        a.bodySockets = { head: refinedBodySocket(look, pose, frame, "head"), chest: refinedBodySocket(look, pose, frame, "chest"),
          aurora: look.slots.weapon?.aurora && pose === "idle" && !quietCombat() ? auroraSocket(look, pose, frame) : undefined };
      } else a.bodySockets = undefined;
    }
    a.marks.draw(pose,held ?? sample.index,now,now-motion.start,quietCombat(),a.bodySockets?.chest,a.bodySockets?.aurora);
    // Heroes react immediately, even during a protected attack. Reuse the exact
    // visible pose and equipment so a legacy silhouette cannot flash behind it.
    a.flash.alpha = 0;
    if (a.isHero) {
      const elapsed = now - a.flashAt;
      if (a.alive && a.flashAt > 0 && elapsed >= 0 && elapsed < 140 && !a.flashAbsorbed) {
        a.flash.texture = a.body.texture;
        a.flash.anchor.copyFrom(a.body.anchor); a.flash.scale.copyFrom(a.body.scale);
        a.flash.position.copyFrom(a.body.position);
        a.flash.tint = 0xffa69b; a.flash.alpha = (quietCombat() ? .16 : .7) * (1 - elapsed / 140);
      }
    } else {
      const flash = this.sprites.optional(`${id}/flash`, a.variant);
      if (sample.pose === "hit" && !motion.absorbed && now - motion.start < 50 && flash) {
        a.flash.texture = flash.normal; a.flash.anchor.set(flash.anchorX / flash.width, flash.anchorY / flash.height);
        a.flash.scale.set(1);
        // Keep the pose visible even in a rapid series of hits.
        a.flash.alpha = quietCombat() ? .16 : .58 - .36 * Math.min(1,(now - motion.start) / 50);
      }
    }
    const swinging = a.isHero && sample.pose === "attack" && !quietCombat();
    if (swinging && sample.index < 3 && this.heroAppearance &&
      (a.attackName === "mage" || a.attackName === "ranger" || a.attackName === "monk")) {
      a.charge ??= a.root.addChild(this.attackInk());
      a.charge.visible = true;
      // Keep even short windups legible without rebuilding the geometry on
      // every display refresh. Two accent cels per authored body key.
      const durations = motion.attackTiming;
      const start = sample.index === 0 ? 0 : motion.windupMs + (sample.index === 2 ? durations[1]! : 0);
      const fraction = (now - motion.start - start) / Math.max(1, durations[sample.index]!);
      const cel = sample.index * 4 + Math.max(0, Math.min(3, Math.floor(fraction*4)));
      if (a.gestureFrame !== cel) {
        const key = Math.floor(cel/2);
        const look = this.heroAppearance;
        const grip = a.attackName === "ranger" && look.slots.weapon?.weaponForm !== "crossbow" && key !== 1;
        const point = (!grip ? refinedReleasePoint(look, key) : undefined)
          ?? refinedBodySocket(look, "attack", key, a.attackName === "monk" ? "near" : "far");
        drawAttackGesture(a.charge, cel, attackStyle(a.attackName), point);
        a.gestureFrame = cel;
      }
    } else if (swinging && a.attackName === "warrior" && this.heroAppearance && (sample.index === 1 || sample.index === 2)) {
      const key = heroAttackFrame(sample.index, now - motion.start, motion.attackTiming);
      const tip = refinedReleasePoint(this.heroAppearance, key);
      const previous = refinedReleasePoint(this.heroAppearance, key - 1);
      if (tip && previous) {
        a.charge ??= a.root.addChild(this.attackInk());
        a.charge.visible = true;
        if (sample.index === 1) a.strikeTip = tip;
        // The sword poses are held for several display frames. Reuse their Pixi geometry.
        if (a.bladeFrame !== key) {
          drawBladeTrail(a.charge, previous, tip, sample.index === 1 ? .92 : .5);
          a.bladeFrame = key;
        }
      } else if (a.charge) a.charge.visible = false;
    } else if (a.charge) a.charge.visible = false;
    if (swinging && sample.index === 1 && this.heroAppearance && (a.attackName === "monk" || a.attackName === "unarmed")) {
      const key = heroAttackFrame(1, now - motion.start, motion.attackTiming);
      const hand = a.spriteName === "mage" || a.spriteName === "ranger" ? "far" : "near";
      a.strikeTip = refinedReleasePoint(this.heroAppearance, key) ?? refinedBodySocket(this.heroAppearance, "attack", key, hand);
    }
    if (swinging && sample.impact && a.dustSerial !== motion.attackSerial &&
      (a.attackName === "monk" || a.attackName === "warrior" || a.attackName === "unarmed")) {
      a.dustSerial = motion.attackSerial;
      this.pulse(a, now, "dust");
    }
    if (sample.impact && !this.events.length && a.emittedAttack !== motion.attackSerial) {
      a.emittedAttack = motion.attackSerial;
      const target = this.actors.get(a.targetId);
      if (target) this.attackArt(a, target, now);
    }
    if (!a.isHero) return;
    let phase = a.wardPhase;
    if (phase === "off" && a.ward100 > 0 && a.alive) { phase = "idle_loop"; a.wardPhase = phase; a.wardAt = now; }
    const fx = fxPack.arcane_ward_back!;
    if (phase !== "off" && phase !== "idle_loop") {
      const timing = (fx.ms as Record<string, number | number[]>)[phase]!;
      const duration = typeof timing === "number" ? fx.segments![phase]!.length * timing : timing.reduce((x, y) => x + y, 0);
      if (now - a.wardAt >= duration) {
        phase = a.wardPhase = phase !== "break" && a.ward100 > 0 ? "idle_loop" : "off";
        a.wardAt = now;
      }
    }
    // Keep active arcs in Pixi's draw list until the ward actually ends.
    if (phase === "off") {
      for (const node of a.vfx.values()) node.visible = false;
      return;
    }
    const segment = fx.segments![phase]!;
    const durations = (fx.ms as Record<string, number | number[]>)[phase]!;
    const elapsed = Math.max(0, now - a.wardAt);
    const frame = typeof durations === "number" ? Math.floor(elapsed / durations) % segment.length
      : sequenceIndex(durations, elapsed, phase === "idle_loop");
    const index = segment[frame]!;
    this.wardLayer(a, "arcane_ward_back", index);
    this.wardLayer(a, "arcane_ward_front", index);
  }

  private attackArt(src: ActorView, target: ActorView, now: number, scheduled = false): void {
    const contact = this.actorContact(target);
    const crit = src.motion!.critical;
    const releasePoint = DELVE_RELEASE[src.attackName];
    if (releasePoint) {
      if (!quietCombat()) this.attackTrail(src, target, [src.root.x + releasePoint[0], src.root.y + releasePoint[1]], contact, now);
      return;
    }
    const projectile = src.attackName === "mage" ? "arcane_bolt" : src.attackName === "ranger" ? "arrow" : src.attackName === "spider" ? "venom_glob" : null;
    if (projectile && quietCombat()) return;
    if (projectile) {
      const clip = src.motion!.actor.animations.attack;
      const point = this.brood && src.spriteName === "spider" ? [17, 34] : clip.fx_projectile_spawn!;
      const release = src.isHero && this.heroAppearance ? refinedReleasePoint(this.heroAppearance) : undefined;
      const start: [number, number] = [src.root.x + (release?.[0] ?? (point[0]! - clip.anchor[0]!) * (src.isHero ? 1 : -1)), src.root.y + (release?.[1] ?? point[1]! - clip.anchor[1]!)];
      this.attackTrail(src, target, start, contact, now);
      // The authored arrow points horizontally; procedural arrows follow the shot's angle.
      if (projectile !== "arrow") this.artBurst(projectile, start, contact, now, PROJECTILE_MS, scheduled ? undefined : projectile === "arcane_bolt" ? "arcane_bolt_hit" : "venom_splash");
    } else {
      const illustrated = this.contactArt(src, target, now, crit);
      if (!scheduled) this.attackImpact(src, target, now, crit, "basic", illustrated);
    }
  }

  private attackTrail(src: ActorView, target: ActorView, from: EffectPoint, to: EffectPoint, now: number): void {
    // Keep procedural accents bounded separately from the existing sprite effects.
    if (this.effects.length >= ART_BUDGET.maxVfx / 2) return;
    const node = this.attackInk();
    this.fxLayer.addChild(node);
    const style = attackStyle(src.attackName);
    this.effects.push({ node, start: now, duration: PROJECTILE_MS, owner: src.id, target: target.id, origin: from,
      update: (g, p) => drawAttackTrail(g, p, style, from, target.alive ? this.actorContact(target) : to) });
  }

  private attackImpact(src: ActorView, target: ActorView, now: number, critical: boolean, via: string, illustrated = false): void {
    if (illustrated && (!src.isHero || src.attackName === "mage")) return;
    if (this.effects.length >= ART_BUDGET.maxVfx / 2) return;
    const node = this.attackInk();
    this.fxLayer.addChild(node);
    if (src.attackName === "hollow_smith") {
      const heavy = via === "harvest_charge";
      const start = src.root.x - 23;
      const end = target.root.x;
      this.effects.push({ node, start: now, duration: heavy ? 390 : 230,
        update: (g, p) => drawHammerImpact(g, p, start, end, this.ground(), heavy, quietCombat()) });
      return;
    }
    const mirror = src.isHero && this.mageCharge?.kit.path === "Mirrorcraft"
      && (via === "basic" || via === "spell_echo" || via === "talent_mirror_bolt");
    const style = via === "wildfire" || via === "talent_flashover" ? "fire" : via === "venom_burst" ? "venom" : attackStyle(src.attackName);
    // At HIT the archer's hand has already moved. Continue the incoming trajectory.
    const origin = style === "arrow" && via === "basic"
      ? this.effects.find(e => e.owner === src.id && e.target === target.id)?.origin : undefined;
    const surge = src.isHero && src.statuses.has(MANA_SURGE.statusId);
    this.effects.push({ node, start: now, duration: critical ? 340 : via === "basic" ? 240 : 300,
      update: (g, p) => {
        const hit = this.actorContact(target);
        if (mirror) drawMirrorHit(g, p, via !== "basic", Math.round(hit[0]), Math.round(hit[1]), quietCombat(), surge);
        else if (via === "talent_fire_ring") drawFireRing(g, p, Math.round(hit[0]), Math.round(hit[1]), quietCombat(), surge);
        else {
          const tip = via === "basic" && src.targetId === target.id ? src.strikeTip : undefined;
          const strike: EffectPoint | undefined = tip && [src.root.x + tip[0], src.root.y + tip[1]];
          drawAttackImpact(g, p, style, origin ?? this.actorContact(src), hit, critical, via !== "basic", quietCombat(), strike, illustrated);
        }
      } });
  }

  private animateMageStatus(a: ActorView, now: number, quiet: boolean): void {
    const path = this.mageCharge?.kit.path;
    if (!path) return;
    const surge = this.actors.get("hero")?.statuses.has(MANA_SURGE.statusId) === true;
    if (a.isHero) {
      const ward = path === "Mirrorcraft" && a.alive && a.ward100 > 0 && !!this.lastFrame?.fight;
      if (a.crystalWard) a.crystalWard.visible = ward;
      if (!ward) return;
      a.crystalWard ??= a.root.addChild(new Graphics());
      const bright = a.wardPhase === "form" || a.wardPhase === "absorb_hit";
      if (a.crystalBright !== bright || a.crystalSurge !== surge) {
        drawMirrorWard(a.crystalWard, bright, surge);
        a.crystalBright = bright;
        a.crystalSurge = surge;
      }
      return;
    }
    if (path !== "Cinderweaving") return;
    const kindled = a.paintedPips?.burn === "kindled";
    const burning = a.alive && !!this.lastFrame?.fight && !!a.paintedPips?.burn;
    if (a.cinders) a.cinders.visible = !!burning;
    if (!burning) return;
    a.cinders ??= a.root.addChild(new Graphics());
    const [x, y] = this.actorContact(a);
    a.cinders.position.set(Math.round(x - a.root.x), Math.round(y - a.root.y) + 5);
    const frame = quiet ? 0 : Math.floor(now / (surge ? 100 : 170)) % 3;
    const tick = a.cinderTickAt !== undefined && now - a.cinderTickAt < 160;
    const pose = frame + (kindled ? 3 : 0) + (tick ? 6 : 0) + (surge ? 12 : 0);
    if (a.cinderPose !== pose) {
      drawCinders(a.cinders, frame, kindled, tick, surge);
      a.cinderPose = pose;
    }
  }

  private actorContact(a: ActorView): [number, number] {
    return this.actorSocket(a, "chest");
  }

  private actorHead(a: ActorView): [number, number] {
    const point = this.actorSocket(a, "head");
    if (this.duel instanceof AshenKingArt && this.duel.boss === a)
      point[1] = Math.min(point[1], this.ground() - this.duel.headroom);
    return point;
  }

  private actorSocket(a: ActorView, name: "head" | "chest"): [number, number] {
    const { asset, width, anchorX, anchorY, height } = a.tex;
    const socket = asset?.attachments[name];
    const units = asset ? width / asset.width : 1;
    const local = a.bodySockets?.[name];
    const x = local?.[0] ?? (socket ? socket.x * units - anchorX : 0);
    const y = local?.[1] ?? (socket ? socket.y * units - anchorY : (name === "head" ? 0 : height / 2) - anchorY);
    return [a.root.x + a.body.x + x * a.body.scale.x, a.root.y + a.body.y + y * a.body.scale.y];
  }

  /** Production actors bypass the legacy status sprites. Keep a single
   * reaction of each kind per target and leave room for contacts. */
  private pulse(target: ActorView, now: number, cut: PulseCut): void {
    this.contactPulse(target, now, `pulse/${cut}`);
  }

  /** A duplicate still counts as illustrated. A cold sheet keeps the old contact glint. */
  private contactPulse(target: ActorView, now: number, name: `pulse/${PulseCut}` | `reaction/${ReactionCut}`): boolean {
    if (!target.motion || quietCombat()) return false;
    if (this.artEffects.some(fx => fx.target === target.id && fx.name === name && now - fx.start < fx.duration)) return true;
    return this.artEffects.length < ART_BUDGET.maxVfx / 2 && this.mountedArt(target, now, `vfx/${name}`, name);
  }

  private mountedArt(target: ActorView, now: number, id: `vfx/${string}`, name: string): boolean {
    if (this.artEffects.length >= ART_BUDGET.maxVfx) return false;
    const tex = this.sprites.optional(id);
    if (!tex?.asset) return false;
    const frameMs = tex.asset.frames[0]!.durationMs;
    // Footfall dust stays at the footprint while the hero steps back.
    const point: [number, number] = name === "pulse/dust" ? [target.root.x, target.root.y] : this.actorContact(target);
    const node = this.fxLayer.addChild(new Sprite(tex.normal));
    node.anchor.set(tex.anchorX / tex.width, tex.anchorY / tex.height);
    this.artEffects.push({ node, tex, name, start: now, duration: frameMs * tex.frames.length,
      from: point, to: point, target: target.id, frameMs, atFeet: name === "boss" || name === "reaction/fall" });
    return true;
  }

  private contactArt(src: ActorView, target: ActorView, now: number, crit: boolean): boolean {
    if (src.attackName === "unarmed" || quietCombat()) return false;
    // Mirrorcraft retains its bespoke shattering glass. A cold or missing atlas
    // falls through to the existing effects, without delaying a logged strike.
    const hero = src.isHero && !(src.attackName === "mage" && this.mageCharge?.kit.path === "Mirrorcraft")
      ? heroImpact(src.attackName, crit) : null;
    const key = hero ?? (this.backgroundId !== "greenfields" ? null : src.spriteName === "root_boss"
      ? "boss" : src.attackName === "warrior" ? (crit ? "critical" : "slash") : null);
    if (key && this.mountedArt(target, now, `vfx/${hero ? "heroes" : "greenfields"}/${key}`, key)) return true;
    const point = this.actorContact(target);
    const name = src.attackName === "mage" ? "arcane_bolt_hit" : src.attackName === "ranger" ? "arrow_hit" : src.attackName === "spider" ? "venom_splash" : src.attackName === "wolf" ? "wolf_bite" : `${src.attackName}_impact${crit ? "_crit" : ""}`;
    const before = this.artEffects.length;
    this.artBurst(name, point, point, now);
    if (this.artEffects.length > before) this.artEffects[this.artEffects.length - 1]!.target = target.id;
    return false;
  }

  /** Stable headroom from all production poses; same collision rule for fallback art. */
  private layoutEnemyHud(): void {
    // A shared footer line keeps each bar close to its owner regardless of the
    // silhouette's height, transparent frame padding, or current attack pose.
    for (const a of this.actors.values()) {
      a.barOffset = 8;
      this.drawBar(a);
    }
  }

  private artBurst(name: string, from: [number, number], to: [number, number], start: number, duration?: number, hit?: string): void {
    if (this.artEffects.length >= ART_BUDGET.maxVfx) return;
    const tex = this.sprites.optional(`vfx/${name}`);
    const fx = fxPack[name];
    if (!tex || !fx || !Array.isArray(fx.ms)) return;
    const node = new Sprite(tex.normal); node.anchor.set(0.5); this.fxLayer.addChild(node);
    this.artEffects.push({ node, tex, name, from, to, start, duration: duration ?? fx.ms.reduce((a, b) => a + b, 0), hit });
  }

  private animateArtEffects(now: number): void {
    const completed: typeof this.artEffects = [];
    this.artEffects = this.artEffects.filter(e => {
      if (quietCombat() || (e.owner && (!this.actors.get(e.owner)?.alive || !this.actors.get(e.target!)?.alive))) {
        e.node.destroy();
        return false;
      }
      const elapsed = now - e.start;
      if (elapsed >= e.duration) { e.node.destroy(); if (e.hit) completed.push(e); return false; }
      const index = e.frameMs ? Math.max(0, Math.floor(elapsed / e.frameMs))
        : sequenceIndex(fxPack[e.name]!.ms as number[], elapsed, !!e.hit);
      e.node.texture = e.tex.frames[index]!.normal;
      const p = Math.max(0, Math.min(1, elapsed / e.duration));
      const target = e.target ? this.actors.get(e.target) : undefined;
      const destination: EffectPoint = !target || e.name === "pulse/dust" ? e.to : e.atFeet ? [target.root.x, target.root.y] : this.actorContact(target);
      const point = target && !e.owner ? destination : [e.from[0] + (destination[0] - e.from[0]) * p, e.from[1] + (destination[1] - e.from[1]) * p];
      e.node.position.set(Math.round(point[0]!), Math.round(point[1]!));
      return true;
    });
    for (const e of completed) this.artBurst(e.hit!, e.to, e.to, now);
  }

  presentationSnapshot(): unknown {
    return { finisher: this.release?.snapshot(), cssScale: 2, width: this.W, height: this.H, ground: this.ground(), background: this.backgroundId,
      ...(this.matron && { matron: this.matron.snapshot() }),
      ...(this.drake && { drakeEruption: this.drake.phase }),
      ...this.duel?.snapshot(),
      rootPulse: this.roots?.phase ?? null, actors: [...this.actors.values()].map(a => ({
      id: a.id, name: a.spriteName, variant: a.variant, attack: a.attackName, production: !!a.tex.asset && !!actorPack[a.spriteName], pose: a.motion?.pose,
      channeling: this.heldAttackFrame(a) !== undefined,
      anchor: [a.body.anchor.x * a.body.texture.width, a.body.anchor.y * a.body.texture.height],
      frame: [a.body.texture.width, a.body.texture.height], scale: [a.body.scale.x, a.body.scale.y],
      world: [a.root.x, a.root.y], left: a.root.x - a.body.anchor.x * a.body.texture.width,
      right: a.root.x + (1 - a.body.anchor.x) * a.body.texture.width,
      top: a.root.y - a.body.anchor.y * a.body.texture.height,
      wardPhase: a.wardPhase, barY: a.hud.y + a.barOffset, barX: a.hud.x, barWidth: a.isHero ? 28 : 20,
    })) };
  }

  heroVitals(): { hp100: number; max100: number; ward100: number; wardCap100: number } | null {
    const hero = this.actors.get("hero");
    return hero ? { hp100: hero.hp100, max100: hero.max100, ward100: hero.ward100, wardCap100: hero.wardCap100 } : null;
  }

  get spellCharge(): SpellCharge | null {
    return this.lastFrame?.fight && this.actors.get("hero")?.alive ? this.mageCharge : null;
  }

  rewardOrigin(fight: NonNullable<CombatFrame["fight"]>, socket: "chest" | "feet" = "chest"): [number, number] | null {
    if (!this.visible || this.fightKey !== fight.key || this.events !== fight.events) return null;
    for (let i = this.events.length - 1; i >= 0; i--) {
      const event = this.events[i]!;
      if (event.type !== "death") continue;
      const actor = this.actors.get(String(event.actor));
      if (!actor || actor.isHero) continue;
      const [x, y] = socket === "feet" ? [actor.root.x, this.ground() + actor.groundOffset] as const : this.actorContact(actor);
      const rect = this.app.canvas.getBoundingClientRect();
      return [Math.round(rect.left + x * rect.width / this.W), Math.round(rect.top + y * rect.height / this.H)];
    }
    return null;
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.resizeObserver.disconnect();
    this.app.canvas.removeEventListener("webglcontextlost", this.handleContextLost);
    this.app.canvas.removeEventListener("contextlost", this.handleContextLost);
    this.clearScene();
    this.sprites.dispose();
    this.environment?.dispose();
    for (const t of this.glyphs.values()) t.destroy(true);
    this.background?.texture.destroy(true);
    this.app.destroy({ removeView: true }, { children: true });
  }
}

// The wide Matron stands between the hero and two smaller attendants.
// Give the party more breathing room as the trail widens, then centre it.
function broodLane(width: number, index: number): number {
  const room = Math.min(48, width - 160);
  return Math.round((width - 160 - room) / 2 + [32, 81, 119, 145][index]! + room * (index + 2) / 6);
}

// Grounded formations share one baseline in combat and the DEV preview.
function slotPositions(count: number, width: number, zone: string): number[] {
  if (count === 2 && REGIONAL_ENEMY_CUTS[zone + "_rank"]) return [Math.round(width * .46), width - 34];
  if (zone.endsWith("_rank") && count === 3) {
    // The full-size commander leads two narrow three-quarter silhouettes.
    const first = Math.max(75, Math.round(width * .405)), last = width - 18;
    return [first, Math.round((first + last) / 2) + 3, last];
  }
  if (zone === "brood") return [1, 2, 3].map(i => broodLane(width, i));
  if (delveScene(zone) && count > 1) {
    // At 320 CSS pixels fit the full guard, banner, and all three health bars.
    const first = Math.round(width / 2) - 12;
    const last = width - (zone === "broken_crown" ? 25 : 20);
    return count === 2 ? [first + 13, last - 7] : [first, Math.round((first + last) / 2), last];
  }
  if (zone === "buried_forge" && count > 1) {
    // At 320 CSS pixels the guard uses 24 units to the right of its pivot.
    const first = Math.round(width / 2) - 13;
    const last = width - 25;
    return count === 2 ? [first + 13, last - 7] : [first, Math.round((first + last) / 2), last];
  }
  if ((zone === "sunken_kingdom" || zone === "hollow_realm" || zone === "worldtree") && count > 1) {
    // The hero attack padding can move its centre to x=50 at the 160px minimum.
    const first = Math.max(76, Math.round(width * .405));
    const last = width - 34;
    return count === 2 ? [Math.round(width * .49), last] : [first, Math.round((first + last) / 2), last];
  }
  const offset = (width - 224) / 2;
  if (count <= 1) return [Math.round(offset + 145)];
  if (count === 2) return [Math.round(offset + 119), Math.round(offset + 171)];
  const first = Math.max(76, offset + 108);
  const last = Math.min(width - 38, offset + 185);
  return [first, (first + last) / 2, last].map(Math.round);
}

export interface ArtPreviewScene {
  hero: string;
  enemies: string[];
  pose: Pose;
  effect: string;
  timeMs: number;
}

/** Formation order/count changes reuse the same scene-owned atlas sources. */
function sceneAssets(region: string, hero: string, enemies: string[]): string {
  return [region, ...[...new Set([hero, ...enemies])].sort()].join("|");
}
