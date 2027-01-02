import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  ASCENSIONS,
  PATHS, PATH_DIFFICULTIES, type PathId, cloneProfile, ELDER_ARMS, LOADOUT_SLOTS, loadoutKey, type LabBuild, type LabMode, type LabRequest, type Profile,
} from "@emberbound/game-core";
import { SLOT_ORDER } from "@emberbound/shared-types";
import { pathBackground } from "../../art/pathBackground";
import { zoneScenery } from "../../art/scenery";
import type { LabComparison, LabInput, LabReply } from "../../game/buildLab.worker";
import { session } from "../../game/session";
import { registerBackAction } from "../../platform/backNavigation";
import { quietCombat, watchMotion } from "../../platform/combatMotion";
import { TrialDifficulty, TrialIcon, TrialOptions, TrialSettings } from "../components/LabChallenge";
import { CombatView } from "../components/CombatView";
import { editors, LabEditor, type LabEditorPage } from "../components/LabEditor";
import { LabActivations } from "../components/LabActivations";
import { AscensionMark } from "../components/AscensionMark";
import { RegionThumbnail } from "../components/icons";
import { duration, number } from "../format";
import "../../styles/build-lab.css";

type Panel = "Setup" | "Combat" | "Results" | "Save" | "Apply" | LabEditorPage;
const modes: Record<LabMode,string> = { fight:"Battle", hundred:"100 fights", farm:"30m Farm", offline:"8h offline" };
const metrics = ["Win rate","DPS","HP left","Damage taken","Healing","Absorbed","Arm damage","XP","Mastery","Gold","Loot","Combat time"];
function Token({ index, metric }: { index:number; metric?:boolean }) {
  return <i className={metric ? "lab-metric" : "lab-action"} aria-hidden="true"
    style={{ backgroundPositionX:-index*(metric ? 16 : 32) }}/>;
}

function Results({ pair }: { pair:LabComparison }) {
  const [change, showChange] = useState(false);
  const rows = pair.map(({ stats:s }) => [
    { value:s.winBp, scale:100, unit:"%" }, { value:s.dps100, scale:100, unit:"" },
    { value:s.meanHpBp, scale:100, unit:"%" },
    ...[s.damageTaken100,s.healing100,s.absorbed100,s.elderDamage100].map(value => ({ value,scale:100,unit:"" })),
    ...[s.xp,s.mastery,s.gold,s.loot].map(value => ({ value,scale:1,unit:"" })),
    { value:s.combatMs, scale:1000, unit:"s" },
  ]);
  return <>
    <table aria-label="Build results">
      <thead><tr><th><button aria-pressed={change} aria-label="Show changes from current build"
        onClick={() => showChange(!change)}>± Change</button></th><th>Current</th><th>{change ? "Change" : "Plan"}</th></tr></thead>
      <tbody>{metrics.map((label,i) => {
        const left = rows[0]![i]!, right = rows[1]![i]!;
        const diff = right.value-left.value;
        const sign = diff > 0 ? "+" : diff < 0 ? "−" : "";
        const value = (n:number) => left.unit==="s" && n>=60000 ? duration(n) : number(n/left.scale)+left.unit;
        const difference = number(Math.abs(diff)/left.scale)+(left.unit==="%" ? " pp" : left.unit);
        return <tr key={label}>
          <th scope="row"><Token metric index={i}/> {label}</th>
          <td>{value(left.value)}</td>
          <td data-change={label==="Combat time" ? 0 : Math.sign(label==="Damage taken" ? -diff : diff)}>
            {change ? sign+difference : (diff>0 ? "↑ " : diff<0 ? "↓ " : "")+value(right.value)}
          </td>
        </tr>;
      })}</tbody>
    </table>
    {change && <small>Plan minus current. Win rate and HP changes use percentage points (pp).</small>}
    <LabActivations pair={pair}/>
    {pair.map(({stats:s, effects, snapshot},i) => <details key={i}>
      <summary>{i ? "Plan" : "Current"} · {number(s.wins)}/{number(s.fights)} wins · Effects</summary>
      <p>{number(s.defeats)} defeats · {s.timeouts} timeouts · {s.combatMs/1000}s in combat</p>
      <p>{number(s.meanHp100/100)} mean HP left · {number(s.damageDealt100/100)} damage dealt</p>
      <p>Opening effects · {effects.map(e => e.name).join(", ") || "None"}</p>
      {snapshot.build.elder?.map(c => <p key={c.id}>{ELDER_ARMS[c.id].name} · {c.periodMs/1000}s cooldown
        {c.ascension && <> · <AscensionMark id={c.id}/> {ASCENSIONS[c.id].name} {c.ascension}/5</>}
      </p>)}
      {s.stopped && <p>Run stopped after {duration(s.elapsedMs)}.</p>}
      {s.capped && <p>Offline limit reached.</p>}
      {!!s.fallbackZones.length && <p>Fell back to {s.fallbackZones.map(id => session.content.zone(id).name).join(", ")}</p>}
    </details>)}
    {pair[1].mode === "hundred" && pair.some(r => r.snapshot.build.elder?.length) &&
      <p>Each fight starts with the same timers. Try 30m Farm to carry cooldowns between fights.</p>}
    <p>DPS uses combat time. HP is the average after each fight. Loot includes items salvaged automatically.</p>
  </>;
}

export function BuildLab({ profile, active, initialBuild }: { profile:Profile; active:boolean; initialBuild?:LabBuild }) {
  const [source, snapshot] = useState(() => cloneProfile(profile));
  const [build, update] = useState<LabBuild>(() => initialBuild ?? {});
  const change = (patch:LabBuild) => update(current => ({ ...current,...patch }));
  const [panel, show] = useState<Panel>("Setup");
  const [mode, setMode] = useState<LabMode>("fight");
  const [zoneId, setZone] = useState("greenfields");
  const [trial, setTrial] = useState<LabRequest["challenge"]>();
  const [stage, setStage] = useState(0);
  const [seed, setSeed] = useState("42");
  const [slot, setSlot] = useState(1);
  const [pair, display] = useState<LabComparison>();
  const [side, watch] = useState<0|1>(1);
  const [error, fail] = useState("");
  const [status, report] = useState("");
  const [running, progress] = useState<"Current"|"Plan">();
  const [busy, saving] = useState(false);
  const worker = useRef<Worker | null>(null);
  const pending = useRef(false);
  const quiet = useSyncExternalStore(watchMotion, quietCombat);
  const { content } = session;
  const cls = build.classId ?? source.character.activeClassId;
  const zone = content.zone(zoneId);
  const single = mode === "fight" || mode === "hundred";
  const challenge=single?trial:undefined;
  const scenery=challenge?pathBackground(challenge.id,challenge.hidden,challenge.room):zoneScenery(zone);
  const targetName=challenge?PATHS[challenge.id].name+" · "+PATH_DIFFICULTIES[challenge.difficulty]:zone.name;
  const selection = pair?.[1].selection;
  const key = loadoutKey(cls,slot);
  const valid = /^\d{1,10}$/.test(seed) && Number(seed) <= 0xffffffff;
  const go = (to:Panel) => { fail(""); report(""); show(to); };
  const stop = () => { worker.current?.terminate(); worker.current = null; progress(undefined); };
  const compare = () => {
    if (worker.current || busy || !active || !valid) return;
    progress("Current");
    fail("");
    report("");
    const request:LabRequest = { build, mode, zoneId:challenge?"greenfields":zoneId, stageIndex:single&&!challenge ? stage : 0,
      ...(challenge&&{challenge}),
      seed:Number(seed), atMs:source.clock.lastSettledWallMs };
    const unavailable = () => { stop(); fail("The simulation could not start. Try again."); };
    try {
      const task = new Worker(new URL("../../game/buildLab.worker.ts",import.meta.url), { type:"module" });
      worker.current = task;
      task.onmessage = ({ data }:MessageEvent<LabReply>) => {
        if (worker.current !== task) return;
        if ("comparing" in data) { progress("Plan"); return; }
        stop();
        if ("error" in data) { fail(data.error); return; }
        display(data.results);
        watch(1);
        go(data.results[1].fight ? "Combat" : "Results");
      };
      task.onerror = task.onmessageerror = () => { if (worker.current === task) unavailable(); };
      task.postMessage({ profile:source,request } satisfies LabInput);
    } catch { unavailable(); }
  };
  useEffect(() => () => { worker.current?.terminate(); worker.current = null; }, []);
  useEffect(() => {
    if (!active) return;
    return registerBackAction(() => {
      if (busy) return true;
      if (running) { stop(); return true; }
      if (panel === "Setup") return false;
      go(panel === "Combat" || panel === "Apply" || panel === "Save" ? "Results" : "Setup");
      return true;
    });
  }, [active,busy,running,panel]);

  const submit = async (action:"apply"|"save") => {
    if (pending.current || !active || !selection) return;
    pending.current = true;
    saving(true);
    fail("");
    try {
      const result = await session.lab(selection,action,action === "save" ? slot : undefined);
      if (!result.ok) fail(result.error);
      else {
        go("Results");
        report(action === "save" ? "Build saved to slot " + slot + "." :
          result.queued ? "Build queued for the next fight." : "Build applied.");
      }
    } catch { fail("Could not save. Check your loadouts before trying again."); }
    finally { pending.current = false; saving(false); }
  };
  const reset = () => { snapshot(cloneProfile(profile)); update({}); display(undefined); go("Setup"); };
  function load(slot:number) {
    const k = loadoutKey(cls,slot);
    const gear = source.savedLoadouts?.[k];
    if (!gear) return;
    const settings = source.loadoutBuilds?.[k];
    const arms = source.elder?.owned ?? {};
    const enabled = settings?.elder;
    update({ classId:cls, gear:Object.fromEntries(SLOT_ORDER.map(s => [s,gear[s] ?? null])),
      talentIds:settings?.talentIds, riftArt:settings?.riftArt, relic:settings?.relic, runes:settings?.runes,
      arms:enabled && Object.fromEntries(Object.keys(arms).map(id => [id,{ enabled:enabled.some(key => key === id) }])) });
  }
  function setup() {
    return <>
      <div className="lab-buttons" role="group" aria-label="Simulation mode">
        {(Object.keys(modes) as LabMode[]).map(id => <button key={id} aria-pressed={mode === id}
          onClick={() => setMode(id)}>{modes[id]}</button>)}
      </div>
      <div className="lab-row lab-region">
        {challenge?<TrialIcon id={challenge.id}/>:<RegionThumbnail zone={zone}/>}
        <select aria-label="Region" value={challenge?"path/"+challenge.id:zoneId} onChange={e=>{
          const value=e.target.value;
          const path=value.startsWith("path/");
          setTrial(path?{id:value.slice(5) as PathId,difficulty:trial?.difficulty??0}:undefined);
          setZone(path?"greenfields":value);
          setStage(0);
        }}>
          {single&&<TrialOptions/>}
          {content.snapshot.zones.filter(z => z.implemented && !z.hidden).map(z => <option key={z.id} value={z.id}>{z.name}</option>)}
        </select>
        {challenge?<TrialDifficulty target={challenge} change={setTrial}/>:single && <select aria-label="Stage" value={stage} onChange={e => setStage(Number(e.target.value))}>
          {zone.stages.map((_,i) => <option key={i} value={i}>Stage {i+1}</option>)}
        </select>}
      </div>
      {challenge&&<TrialSettings target={challenge} change={setTrial}/>}
      <div className="lab-line">
        <strong>Plan · {content.classDef(cls).name} · Lv. {build.level ?? source.character.level}</strong>
        <small>vs. current</small>
      </div>
      {Array.isArray(build.align) && <small>Restart preview · {build.align.map(id => ELDER_ARMS[id].name).join(", ")}</small>}
      <div className="lab-editors">
        {editors.map((page,i) => <button key={page} onClick={() => go(page)}>
          <Token index={i}/>{page}
        </button>)}
      </div>
      <button disabled={!active || !valid} className="lab-primary" onClick={compare}><Token index={6}/> Compare builds</button>
      <details>
        <summary>Seed {seed} · Loadouts & reset</summary>
        <p>Both builds use the same snapshot and seed. Simulations award no loot or progress.</p>
        <label className="lab-row">Seed<input aria-label="Seed" inputMode="numeric" value={seed} onChange={e => setSeed(e.target.value)}/></label>
        {!valid && <p role="alert">Use a whole number from 0 to 4,294,967,295.</p>}
        <div className="lab-buttons">
          {LOADOUT_SLOTS.map(n => {
            const k = loadoutKey(cls,n);
            return source.savedLoadouts?.[k] && <button key={n} onClick={() => load(n)}>
              {source.loadoutBuilds?.[k]?.name ?? "Loadout " + n}
            </button>;
          })}
          <button onClick={reset}>Reset to current</button>
        </div>
      </details>
    </>;
  }

  function body() {
    if (running) return <div className="lab-card">
      <strong role="status">{running === "Current" ? "Testing current build…" : "Testing plan…"}</strong>
      <small>{modes[mode]} · {targetName} · Seed {seed}</small>
      <button onClick={stop}>Cancel</button>
    </div>;
    if (panel === "Setup") return setup();
    if (panel === "Combat") {
      const fight = pair?.[side].fight;
      if (!fight) return null;
      return <>
        <div className="lab-buttons">
          <button aria-pressed={!side} onClick={() => watch(0)}>Current</button>
          <button aria-pressed={!!side} onClick={() => watch(1)}>Plan</button>
          <button className="lab-primary" onClick={() => go("Results")}>Results</button>
        </div>
        <div className="combat-frame" data-background={scenery}>
          <CombatView key={side} active={active} heroSprite={content.classDef(fight.record.build.classId).sprite}
            background={scenery} practice={fight} onPracticeEnd={() => go("Results")}/>
        </div>
      </>;
    }
    if (panel === "Results" && pair) return <>
      <div className="lab-buttons">
        <button onClick={() => go("Setup")}>Edit plan</button>
        {pair[1].fight && <button onClick={() => go("Combat")}><Token index={7}/> Replay</button>}
        <button onClick={compare} disabled={!active}>Try Again</button>
      </div>
      <div className="lab-line"><strong>{targetName}{single&&!challenge && " " + (stage+1)}</strong><small>{modes[mode]} · Seed {seed}</small></div>
      {pair.some(r => r.stats.stopped || r.stats.capped) && <small>
        Actual time · Current {duration(pair[0].stats.elapsedMs)} · Plan {duration(pair[1].stats.elapsedMs)}
      </small>}
      {selection ? <div className="lab-buttons">
        <button disabled={busy} onClick={() => go("Save")}>Save Build</button>
        <button disabled={busy} className="lab-primary" onClick={() => go("Apply")}>Apply Build</button>
      </div> : <small>Preview only · Use owned upgrades and a valid build for your active class to save or apply.</small>}
      <Results pair={pair}/>
    </>;
    if (panel === "Save" || panel === "Apply") {
      const save = panel === "Save";
      const occupied = !!profile.savedLoadouts?.[key];
      return <div className="lab-card">
        <strong>{panel} Build · {content.classDef(cls).name}</strong>
        {save ? <>
          <div className="lab-buttons">
            {LOADOUT_SLOTS.map(n => <button key={n} disabled={busy} aria-pressed={slot === n}
              onClick={() => setSlot(n)}>Slot {n}</button>)}
          </div>
          <p>{occupied ? "Replace " + (profile.loadoutBuilds?.[key]?.name ?? "Loadout " + slot) + "?" :
            "Save to empty slot " + slot + "?"} Current equipment stays unchanged.</p>
        </> : <p>Equip this plan on your character, including gear, skills, Rift Art and active Elder Arms. Newly enabled Arms start a full cooldown.</p>}
        <div className="lab-buttons">
          <button disabled={busy} onClick={() => go("Results")}>Back</button>
          <button className="lab-primary" disabled={busy || !active} onClick={() => void submit(save ? "save" : "apply")}>
            {save ? (occupied ? "Replace slot " : "Save to slot ") + slot : "Confirm apply"}
          </button>
        </div>
      </div>;
    }
    if (panel === "Results") return null;
    return <>
      <div className="lab-line"><strong>{panel}</strong><button onClick={() => go("Setup")}>Done</button></div>
      <div className="lab-card">
        <LabEditor source={source} build={build} change={change} page={panel}/>
      </div>
    </>;
  }
  return <section className="build-lab" data-panel={panel} data-quiet={quiet || !active}
    role="region" aria-label="Build Lab" aria-busy={!!running || busy}>
    {panel !== "Combat" && <header><h2>Build Lab</h2></header>}
    {error && <p role="alert">{error}</p>}
    {status && <p role="status">{status}</p>}
    {body()}
  </section>;
}
