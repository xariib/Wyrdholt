import type { ContentIndex } from "@emberbound/game-core";
import type { CombatFrame } from "../../game/session";
import { AbilityIcon } from "./AbilityIcon";
import { bellSignals } from "../../game/bellSignals";

type Phase = "intro" | "casting" | "heal" | "cut" | "fallen" | "ward" | "hatch" | "warning" | "power" | "exposed" | "heat";
type Icon = "last_root" | "root_pulse" | "matron_cocoon" | "drake_eruption" | "crown" | "death_knell" | "frost_mantle" | "tidal_surge" | "mirror_magic" | "mirror_physical" | "hammer_blow";
export interface BossMoment {
  icon: Icon;
  phase: Phase;
  text: string;
  detail: string;
  progress?: number;
  meter?: string;
}

// Consume only the played part of the log, including cancellations on the same
// millisecond. A seek or Channel Mana replacement rebuilds the visible state.
export function bossPlayback(show: (moment: BossMoment | null) => void) {
  let fight: CombatFrame["fight"] = null, cursor = 0, elapsed = -1;
  let current: BossMoment | null = null, until = 0, castAt = 0;
  let skipped = false, capacity = 0;
  let bell: ReturnType<typeof bellSignals>;
  let erupted = false;
  let icon: Icon = "root_pulse";
  const smithCasts = new Map<string, { icon: Icon; text: string; start: number; end: number }>();
  function set(moment: Omit<BossMoment, "icon"> | null, end: number) {
    until = end;
    current = moment && { ...moment, icon };
    show(current);
  }
  function shell(ward: number) {
    if (ward > 0 && capacity > 0) set({ phase: "ward", text: "Silk cocoon", detail: Math.ceil(ward / 100) + " HP",
      progress: Math.max(1, Math.round(100 * ward / capacity)), meter: "Cocoon strength" }, Infinity);
  }
  function reset() {
    if (current) set(null, 0);
    fight = null;
  }
  return {
    skip() {
      if (current?.phase === "intro") {
        skipped = true;
        set(null, 0);
      }
    },
    draw(frame: CombatFrame) {
      const next = frame.fight;
      const rule = next?.setup.enemies[1]?.rootHeal;
      const lead = next?.setup.enemies[0];
      const smith = lead?.archetypeId === "hollow_smith";
      if (!next || !lead || (!rule && !lead.cocoon && !lead.kingForms && !lead.drakeEruption && !lead.frostMantle && !lead.tidalSurge && !lead.mirrorGuard && lead.behavior?.kind !== "knell")) return reset();
      const time = frame.elapsedMs;
      if (next !== fight || time < elapsed) {
        if (!fight || time < elapsed) skipped = false;
        fight = next;
        cursor = 0;
        capacity = 0;
        bell = bellSignals(lead.behavior);
        erupted = false;
        smithCasts.clear();
        icon = rule ? "root_pulse" : bell ? "death_knell" : lead.kingForms ? "crown" : lead.tidalSurge ? "tidal_surge" : lead.frostMantle ? "frost_mantle" : lead.drakeEruption ? "drake_eruption" : "matron_cocoon";
        const intro = !lead.mirrorGuard && !skipped && (bell || lead.kingForms || frame.run?.mode !== "farm") && time < 3600;
        const description = {
          root_pulse: "The Sproutling heals its guardian.",
          matron_cocoon: "Her brood weaves a shield.",
          drake_eruption: "Eruption at half HP.",
          last_root: "", mirror_magic: "", mirror_physical: "",
          tidal_surge: "Wave at 55% HP.",
          frost_mantle: "At 60% HP, ice hardens for 3s.",
          crown: "Three forms. Watch the crown.",
          death_knell: "Every third blow burns.",
        };
        const detail = smith ? (lead.frostMantle ? "Quench at half HP." : "Flash fire at half HP.") : description[icon];
        set(intro ? { phase: "intro", text: lead.tidalSurge ? "Vaelora" : lead.name, detail } : null, 3600);
      }
      elapsed = time;
      const events = next.events;
      while (events && cursor < events.length && events[cursor]!.t <= time) {
        const e = events[cursor++]!;
        if (e.type === "end") {
          // A practice replay holds its final frame. Never invite the player to
          // finish a surviving add after the actual fight has already ended.
          smithCasts.clear();
          set(null, 0);
        } else if (smith) {
          // A delayed third swing may overlap the half-HP cast. Preserve both
          // deadlines, including when seeking into an already recorded fight.
          if (e.type === "status" && e.status === "gathering_charge") {
            smithCasts.set(e.status, { icon: "hammer_blow", text: "Hammer blow", start: e.t, end: Number(e.until) });
          } else if (e.type === "status" && (e.status === "frost_mantle" || e.status === "drake_eruption")) {
            smithCasts.set(e.status, { icon: e.status, text: lead.frostMantle ? "Quench · +" + lead.frostMantle.armor + " Armor" : "Flash fire",
              start: e.t, end: Number(e.until) });
          } else if (e.type === "status_end" && smithCasts.delete(String(e.status))) {
            if (current?.phase === "casting") set(null, 0);
          } else if (e.type === "hit" && e.src === lead.id && ["frost_mantle", "drake_eruption", "harvest_charge"].includes(String(e.via))) {
            const hammer = e.via === "harvest_charge";
            icon = hammer ? "hammer_blow" : lead.frostMantle ? "frost_mantle" : "drake_eruption";
            set({ phase: "power", text: hammer ? "Hammer blow" : lead.frostMantle ? "Quench" : "Flash fire",
              detail: Number(e.eff) ? "−" + Number(e.eff) / 100 + " HP" : "Ward absorbed" }, e.t + 1400);
          } else if (e.type === "death" && e.actor === lead.id) {
            smithCasts.clear();
            set(null, 0);
          }
        } else if (lead.mirrorGuard) {
          if (e.type === "status" && e.status === "last_root") {
            icon = "last_root";
            castAt = e.t;
            set({ phase: "casting", text: "Last root", detail: "", meter: "Time to magic strike", progress: 0 }, Number(e.until));
          } else if (e.type === "status_end" && e.status === "last_root") {
            set(null, 0);
          } else if (e.type === "hit" && e.via === "last_root") {
            set({ phase: "power", text: "Roots break", detail: Number(e.eff) ? "−" + Number(e.eff) / 100 + " HP" : "Ward absorbed" }, e.t+1400);
          } else if (e.type === "status" && (e.status === "mirror_magic" || e.status === "mirror_physical")) {
            icon = e.status;
            castAt = e.t;
            const kind = icon === "mirror_magic" ? "Magic" : "Physical";
            set({ phase: "casting", text: kind + " −" + lead.mirrorGuard.reductionBp / 100 + "%",
              detail: "", meter: "Time to switch protection", progress: 0 }, Number(e.until));
          } else if (e.type === "death" && e.actor === lead.id) set(null,0);
        } else if (bell) {
          const signal = bell(e);
          if (signal?.kind === "warning" || signal?.kind === "swing") {
            const warning = signal.kind === "warning";
            set({ phase: warning ? "warning" : "power", text: warning ? "Next hit burns" : "Bell strikes",
              detail: signal.blows + "/" + signal.every, meter: "Strikes since last knell",
              progress: Math.round(100 * signal.blows / signal.every) }, Infinity);
          } else if (signal?.kind === "knell") {
            set({ phase: "warning", text: "Burning knell", detail: signal.remaining + " pulses" }, Infinity);
          } else if (signal?.kind === "burn") {
            const loss = signal.lost === 0 ? "Ward absorbed" : "−" + (signal.lost / 100) + " HP";
            set({ phase: "power", text: loss, detail: signal.remaining ? "One pulse left" : "Burn ended" }, e.t + 1400);
          } else if (signal?.kind === "cleanse") {
            set({ phase: "cut", text: "Curse lifted", detail: "Burn stopped" }, e.t + 1250);
          }
        } else if (lead.kingForms) {
          if (e.type === "status" && e.status === "king_haste") {
            set({ phase: "power", text: "II · Ember rush", detail: "Faster, lighter blows" }, Infinity);
          } else if (e.type === "status" && e.status === "king_exposed") {
            set({ phase: "exposed", text: "III · Crown split", detail: "King takes +" + (lead.kingForms.exposedBp / 100 - 100) + "% damage" }, Infinity);
          } else if (e.type === "death" && e.actor === "e0") {
            set(null, 0);
          }
        } else if (lead.tidalSurge) {
          if (e.type === "status" && e.status === "tidal_surge") {
            castAt = e.t;
            set({ phase: "casting", text: "Tidal surge", detail: "", meter: "Time to wave", progress: 0 }, Number(e.until));
          } else if (e.type === "status_end" && e.status === "tidal_surge") {
            set(null, 0);
          } else if (e.type === "hit" && e.via === "tidal_surge") {
            set({ phase: "power", text: "Wave breaks", detail: Number(e.eff) ? "−" + Number(e.eff) / 100 + " HP" : "Ward absorbed" }, e.t+1400);
          }
        } else if (lead.frostMantle) {
          if (e.type === "status" && e.status === "frost_mantle") {
            castAt = e.t;
            set({ phase: "casting", text: "Frost · +24 Armor", detail: "", meter: "Time to frost strike", progress: 0 }, Number(e.until));
          } else if (e.type === "status_end" && e.status === "frost_mantle") {
            set(null, 0);
          } else if (e.type === "hit" && e.via === "frost_mantle") {
            set({ phase: "power", text: "Ice shattered", detail: Number(e.eff) ? "−" + Number(e.eff) / 100 + " HP" : "Ward absorbed" }, e.t + 1700);
          }
        } else if (lead.drakeEruption) {
          if (e.type === "status" && e.status === "drake_eruption") {
            castAt = e.t;
            erupted = true;
            set({ phase: "casting", text: "Eruption", detail: "", meter: "Time until eruption", progress: 0 }, Number(e.until));
          } else if (e.type === "status_end" && e.status === "drake_eruption") {
            set(null, 0);
          } else if (e.type === "hit" && e.via === "drake_eruption") {
            set({ phase: "power", text: "Eruption", detail: Number(e.eff) ? "−" + Number(e.eff) / 100 + " HP" : "Ward absorbed" }, e.t + 1700);
          } else if (!erupted && (e.type === "hit" || e.type === "tick") && e.tgt === "e0" && e.t >= 3600) {
            const heat = Math.min(100, Math.floor(100 * (1 - Number(e.hp) / lead.maxHp100) / (1 - lead.drakeEruption.thresholdBp / 10000)));
            if (heat !== current?.progress) set({ phase: "heat", text: "Heat rising",
              progress: heat, detail: heat + "%", meter: "Heat before eruption warning" }, Infinity);
          }
        } else if (icon === "matron_cocoon") {
          if (e.type === "status" && (e.status === "matron_hatch" || e.status === "matron_weave")) {
            castAt = e.t;
            const egg = e.status === "matron_hatch";
            set({ phase: "casting", text: egg ? "Brood hatching" : "Weaving a cocoon",
              meter: egg ? "Time until hatching" : "Time until shielding", detail: "", progress: 0 }, Number(e.until));
          } else if (e.type === "status_end" && e.status === "matron_hatch") {
            set(e.reason === "hatched" ? { phase: "hatch", text: "Brood hatched", detail: "A spider joins the fight" } : null, e.t + 1400);
          } else if (e.type === "status_end" && e.status === "matron_weave") {
            set(e.reason === "brood_down" ? { phase: "cut", text: "Weave stopped", detail: "No brood left to spin" } : null, e.t + 1600);
          } else if (e.type === "ward" && e.via === "matron_cocoon" && Number(e.ward) > 0) {
            capacity = Number(e.cap);
            shell(Number(e.ward));
          } else if ((e.type === "hit" || e.type === "tick") && e.tgt === "e0" && e.ward !== undefined) {
            shell(Number(e.ward));
          } else if (e.type === "status_end" && e.status === "matron_cocoon") {
            capacity = 0;
            set({ phase: "cut", text: "Cocoon broken", detail: e.reason === "brood_down" ? "The brood fell" : "Silk torn by damage" }, e.t + 1500);
          }
        } else if (rule && e.type === "status" && e.status === "root_pulse") {
          castAt = e.t;
          set({ phase: "casting", text: "Sproutling · Heal " + e.pulse + "/" + rule.pulseTimesMs.length,
            detail: "", meter: "Time until Elder Root heals", progress: 0 }, Number(e.until));
        } else if (e.type === "status_end" && e.status === "root_pulse" && current?.phase === "casting") {
          set(null, 0);
        } else if (e.type === "heal" && e.via === "root_pulse") {
          set({ phase: "heal", text: "Elder Root", detail: Number(e.eff) ? "+" + Number(e.eff) / 100 + " HP" : "Already at full HP" }, e.t + 1400);
        } else if (e.type === "death" && e.actor === "e0") {
          set({ phase: "fallen", text: "Elder Root fell", detail: "The Sproutling fights on" }, e.t + 1600);
        } else if (e.type === "death" && e.actor === "e1" && rule && e.t <= rule.pulseTimesMs.at(-1)!) {
          set({ phase: "cut", text: "Roots severed", detail: "Healing stopped" }, e.t + 1600);
        }
      }
      if (smith && smithCasts.size) {
        let nextCast;
        for (const cast of smithCasts.values()) {
          if (cast.end > time && (!nextCast || cast.end < nextCast.end)) nextCast = cast;
        }
        if (nextCast && (current?.phase !== "casting" || icon !== nextCast.icon || until !== nextCast.end)) {
          icon = nextCast.icon;
          castAt = nextCast.start;
          set({ phase: "casting", text: nextCast.text, detail: "", meter: "Time to " + nextCast.text, progress: 0 }, nextCast.end);
        }
      }
      if (!current) return;
      if (time >= until) return set(null, 0);
      if (current.phase === "casting") {
        const progress = 5 * Math.floor(20 * (time - castAt) / (until - castAt));
        const detail = (Math.ceil((until - time) / 100) / 10).toFixed(1) + "s";
        if (progress !== current.progress || detail !== current.detail) set({ ...current, progress, detail }, until);
      }
    },
  };
}

export function BossTell({ moment, skip }: { moment: BossMoment; skip: () => void }) {
  const { icon, phase, text, detail, progress, meter } = moment;
  return <div className={icon === "root_pulse" ? "boss-tell root-pulse" : "boss-tell"} data-phase={phase} data-icon={icon}>
    <AbilityIcon id={icon} />
    <div className="boss-tell-title">
      <strong role="status">{text}{phase === "casting" && icon === "root_pulse" && <span className="sr-only"> on Elder Root</span>}</strong>
      {progress === undefined ? <span>{detail}</span> :
        <progress value={progress} max="100" aria-label={meter} aria-valuetext={detail + (phase === "casting" || phase === "ward" ? " remaining" : "")} />}
    </div>
    {phase === "intro" && <button type="button" onClick={skip} aria-label={"Skip " + text + " introduction"}>Skip</button>}
    {progress !== undefined && <b aria-hidden="true">{detail}</b>}
  </div>;
}

export function bossGuide(content: ContentIndex, zoneId: string, index: number) {
  const stage = content.zone(zoneId).stages[index];
  if (!stage || stage.role !== "boss") return;
  const boss = content.enemy(stage.enemies[0]!);
  const root = content.rootHeal(zoneId, index);
  if (root) return {
    name: boss.name, icon: "root_pulse", tactic: "Stop the healing", hint: "Area hits reach its healer",
    effect: "At " + root.pulseTimesMs.map(t => t / 1000 + "s").join(", ") + ", the Sproutling restores up to " +
      root.healBp / 100 + "% of Elder Root’s max HP. Watch for the " + root.telegraphMs / 1000 + "s warning.",
    counter: "Hit both enemies with skills like Forked Shot to cut the roots. Or build Attack and focus down Elder Root before the next heal.",
  };
  const silk = boss.cocoon;
  if (zoneId === "darkwood" && silk) return {
    name: boss.name, icon: "matron_cocoon", tactic: "Break the silk", hint: "Split shots can stop the weave",
    effect: "A spider hatches at " + silk.hatchMs / 1000 + "s. At " + silk.thresholdBp / 100 +
      "% HP the Matron takes " + silk.tellMs / 1000 + "s to weave a shield worth " + silk.hpBp / 100 + "% of her max HP.",
    counter: "Use Forked Bow to clear both spiders and stop the weave. Or build Attack to tear through the cocoon.",
  };
  const heat = boss.drakeEruption;
  const mirror = boss.mirrorGuard;
  if (mirror?.lastRoot) return {
    name: boss.name, icon: "last_root", tactic: "Break the roots", hint: "Save a ward for half health",
    effect: "Aldren switches between magic and physical protection every " + mirror.periodMs / 1000 +
      "s. Direct hits of that type deal " + mirror.reductionBp / 100 + "% less damage until " + mirror.lastRoot.thresholdBp / 100 + "% HP.",
    counter: "When the shield falls, finish him in " + mirror.lastRoot.telegraphMs / 1000 +
      "s or face one magic hit at " + mirror.lastRoot.hitBp / 100 + "% power.",
  };
  if (zoneId === "hollow_realm" && mirror) return {
    name: boss.name, icon: "mirror_magic", tactic: "Watch the glass", hint: "Strike when your symbol fades",
    effect: "Orren reduces direct magic damage by " + mirror.reductionBp / 100 +
      "%, switching between magic and physical every " + mirror.periodMs / 1000 + "s.",
    counter: "Time Channel Mana for the opposite shield. Bleed, poison and burn ticks bypass both.",
  };
  const tide = boss.tidalSurge;
  if (zoneId === "sunken_kingdom" && tide) return {
    name: boss.name, icon: "tidal_surge", tactic: "Ride the wave", hint: "Keep a ward for 55% HP",
    effect: "At " + tide.thresholdBp / 100 + "% HP, Vaelora calls a wave. After " +
      tide.telegraphMs / 1000 + "s it hits for " + tide.hitBp / 100 + "% magic power.",
    counter: "Bring a ward or finish her before the wave breaks.",
  };
  const mantle = boss.frostMantle;
  if (zoneId === "frostveil_peaks" && mantle) return {
    name: boss.name, icon: "frost_mantle", tactic: "Time the thaw", hint: "Channel Mana when the ice breaks",
    effect: "At " + mantle.thresholdBp / 100 + "% HP, Skadiir gains " + mantle.armor + " Armor for " +
      mantle.telegraphMs / 1000 + "s. The ice then breaks for an extra magic strike at " + mantle.hitBp / 100 + "% power.",
    counter: "Bring armor pierce or keep a ward for the strike. Channel Mana after the armor drops.",
  };
  if (zoneId === "ashen_mountains" && heat) return {
    name: boss.name, icon: "drake_eruption", tactic: "Survive the eruption", hint: "Keep HP or a ward for half health",
    effect: "At " + heat.thresholdBp / 100 + "% HP, the Drake charges for " + heat.telegraphMs / 1000 +
      "s, then strikes once for " + heat.hitBp / 100 + "% of a normal hit.",
    counter: "Build Health or use Arcane Ward to survive the blast. Finish the Drake before the warning ends to cancel it.",
  };
}

export function BossTactics({ guide, upcoming }: { guide: NonNullable<ReturnType<typeof bossGuide>>; upcoming?: boolean }) {
  return <details className="guide-note small boss-tactics">
    <summary><AbilityIcon id={guide.icon} /> {upcoming ? "Next · " + guide.name : guide.name + " · " + guide.tactic}
      {upcoming && <small>{guide.hint}</small>}
    </summary>
    <p>{guide.effect}</p>
    <p>{guide.counter}</p>
  </details>;
}
