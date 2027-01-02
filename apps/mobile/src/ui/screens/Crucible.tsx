import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import {
  CRUCIBLE_ARMS, CRUCIBLE_BOONS, CRUCIBLE_CLASSES, CRUCIBLE_LEVEL, CRUCIBLE_MASTERY, CRUCIBLE_MILESTONES,
  CRUCIBLE_WAVES, CRUCIBLE_PINS, cruciblePin, crucibleWeekAt, crucibleResetAt, prepareCrucibleWave, replayCrucible,
  type CrucibleArm, type CrucibleBoon, type CrucibleClass, type CrucibleScore, type CrucibleSubmission, type Profile,
} from "@emberbound/game-core";
import { gearSkin, type HeroAppearance } from "../../art/gearSkins";
import { session } from "../../game/session";
import { quietCombat, watchMotion } from "../../platform/combatMotion";
import { registerBackAction } from "../../platform/backNavigation";
import { authorityRequest } from "../../platform/onlineAccount";
import { onlinePlayEnabled } from "../../platform/onlineMode";
import { spriteCanvas } from "../../render/pixelArt";
import { AbilityIcon } from "../components/AbilityIcon";
import { CombatView } from "../components/CombatView";
import { EquippedSprite } from "../components/icons";
import { MenuBackdrop } from "../components/MenuArt";
import { hp, pct } from "../format";
import "../../styles/crucible.css";

const arms = Object.keys(CRUCIBLE_ARMS) as CrucibleArm[];
const { eclipse, guardian, blood } = CRUCIBLE_ARMS;
const benefits: Record<CrucibleArm, string> = {
  eclipse: "+" + pct(eclipse.attackBp) + " Attack",
  guardian: "+" + pct(guardian.armorBp) + " Armor",
  blood: "Recover " + pct(blood.drainBp) + " of damage dealt on victory",
};
const { edge, hunt, roots, heart, renewal, feast } = CRUCIBLE_BOONS;
const boons: Record<CrucibleBoon, [string, string]> = {
  edge: ["warrior_notch", "+" + pct(edge.attackBp) + " Attack"],
  hunt: ["ranger_barbed_heads", "+" + pct(hunt.eliteAttackBp) + " Attack vs elites and bosses"],
  roots: ["warrior_brace", "+" + pct(roots.armorBp) + " Armor"],
  heart: ["root_pulse", "+" + pct(heart.vitalityBp) + " base HP"],
  renewal: ["monk_mending_palm", "Recover " + pct(renewal.recoveryBp) + " HP after each win"],
  feast: ["monk_path2_1", "Restore " + pct(feast.healBp) + " HP now"],
};

// Twelve-pixel insignia for the loaned Arms and the five Spark milestones.
const glyphs = {
  trophy: "......q..... ..q..qY..e.. ....qQQe.... ...qYWWQe... .QYYQQQQYYQ. YQYQWWQYYcYY Y.YQWYYqTc.Y .YYYYQqYcYY. ...YqYYqT... ....TYQT.... .....QY..... ...QWYQYY...",
  crucible: "......q..... ..q..qq..Y.. ....qQY..q.. ...qQQQqe... ..qQQWWQYe.. IQWWQQQQWWQI .iiQqeeeYia. ..iiIQYIia.. ..aiYQQYaa.. ...bYYYYb... ...YiiiaY... ..GITTTTiY..",
  spark: "......Y..... .....YQ..... .Y...QQ..q.. ....QWQ.Y... ..q.QWWQ.... ...QWojQY... YQQWojOWQQY. ..qQWOJQe... ...YQWQY.... .q..YQY..Y.. .....qY..... .....e......",
  eclipse: ".....u....WW ...uP...oWIi ..uP...oWIi. .uP...oWIi.. .P...oWIi... .P.QoWIi.... .P.YWIi..p.. ..YiYY..p... ..iGTYYp.... .Yp..Yq..... QY....q..... Y...........",
  guardian: ".....YY..... ...YYYQYY... .YQhhWWXhYY. .QhFXhXFXFY. .YXfhWhXffY. .YfFXWhFffY. .YXffWfffFY. ..YFFQhFFY.. ..YffQfffY.. ...YFQffY... ....YQYY.... .....YY.....",
  blood: ".....N...... ....NN.....Y ....WN....Y. ...WNN...YI. ..gNNV..YIi. ..NNVV.YIi.. .WNVeVYIi... .NNVeYIi..k. .VeeYIi..Vk. .VeYIi..Vk.. ..YIicVVk... .QY..kk.....",
};
function Sigil({ id }: { id: keyof typeof glyphs }) {
  const src = useMemo(() => spriteCanvas({ anchorX: 6, rows: glyphs[id].split(" ") }).toDataURL(), [id]);
  return <img alt="" className="pixelated" width={24} height={24} draggable={false} src={src}/>;
}
export function CrucibleMark() {
  return <Sigil id="crucible"/>;
}

function Trophy({ wins }: { wins?: number }) {
  if (!wins) return null;
  const label = wins + (wins === 1 ? " weekly clear" : " weekly clears");
  return <div className="crucible-honor" role="img" aria-label={"Keeper of the Flame · " + label}>
    <Sigil id="trophy"/><b>Keeper of the Flame</b> · {label}
  </div>;
}

function clock(ms: number) {
  return Math.floor(ms / 60000) + ":" + String(Math.floor(ms / 1000) % 60).padStart(2, "0")
    + "." + String(ms % 1000).padStart(3, "0");
}

function SparkTrail({ cleared }: { cleared: number }) {
  return <ol className="crucible-trail" aria-label="Weekly Elder Sparks">
    {CRUCIBLE_MILESTONES.map(([wave, amount]) => <li key={wave} data-paid={cleared >= wave}
      aria-label={"Wave " + wave + " · " + amount + " Elder Spark" + (amount > 1 ? "s" : "") + (cleared >= wave ? " earned" : "")}>
      <span>{cleared >= wave ? "✓ " : ""}{wave}</span>
      <b><Sigil id="spark"/>+{amount}</b>
    </li>)}
  </ol>;
}

type Pin = typeof CRUCIBLE_PINS[number];

function Insignia({ pin, lit = false }: { pin: Pin; lit?: boolean }) {
  return <i className="crucible-pin" style={{ backgroundPositionX: -20 * CRUCIBLE_PINS.indexOf(pin) }}
    data-lit={lit} role="img" aria-label={pin.name}/>;
}

function WeeklyPins({ cleared, prior }: { cleared: number; prior?: number }) {
  const best = cruciblePin(cleared);
  const quiet = useSyncExternalStore(watchMotion, quietCombat);
  return <details className="crucible-pins">
    <summary aria-label={"Weekly pins · " + (best ? "Wearing " + best.name : "Unlock at wave 30")}>
      {CRUCIBLE_PINS.map(pin => <span key={pin.wave} data-earned={cleared >= pin.wave}>
        <Insignia pin={pin} lit={!quiet && prior !== undefined && prior < pin.wave && best === pin}/>
        {pin.wave}
      </span>)}
    </summary>
    <p>{best ? <strong>Wearing {best.name}</strong> : <strong>Weekly pins</strong>} · Your highest pin appears beside your name in Rankings until Monday at 00:00 UTC.</p>
    <ol>{CRUCIBLE_PINS.map(pin => <li key={pin.wave}>
      <Insignia pin={pin}/>Wave {pin.wave} · {pin.name}
      {cleared >= pin.wave && <b>{pin === best ? "Worn" : "Earned"}</b>}
    </li>)}</ol>
  </details>;
}

function RankingPin({ completed }: { completed: number }) {
  const pin = cruciblePin(completed);
  return pin ? <Insignia pin={pin}/> : null;
}

function TrialArms({ at, used, children }: { at?: number; used?: CrucibleArm[]; children?: ReactNode }) {
  return <details className="crucible-arms">
    <summary aria-label={children ? "Trial rules and Elder Arms" : "Temporary Elder Arms and cooldowns"}>
      {children && <small>Trial rules</small>}
      {arms.map(id => {
        const { name, cooldownMs } = CRUCIBLE_ARMS[id];
        const seconds = Math.ceil((cooldownMs - (at ?? 0) % cooldownMs) / 1000);
        return <span key={id} data-used={used?.includes(id)}><Sigil id={id}/><b>{used?.includes(id) ? "Active" : seconds + "s"}</b>
          <span className="sr-only">{name}</span></span>;
      })}
    </summary>
    {children}
    <p>These Arms charge in combat. Each charge powers the next wave. Times shown at wave start.</p>
    {arms.map(id => <p key={id}><Sigil id={id}/><span><b>{CRUCIBLE_ARMS[id].name} · {CRUCIBLE_ARMS[id].cooldownMs / 1000}s</b>
      <br/>{benefits[id]}</span></p>)}
  </details>;
}

function Contender({ week, id }: { week: number; id: CrucibleClass }) {
  const appearance = useMemo<HeroAppearance>(() => {
    const { record } = prepareCrucibleWave(session.content, { week, classId: id, choices: [] }, 1);
    const slots: HeroAppearance["slots"] = {};
    for (const { baseId } of record.itemInstances) {
      const item = session.content.item(baseId);
      slots[item.slot] = gearSkin(item, id);
    }
    return { classId: id, key: "crucible/" + id, slots };
  }, [week, id]);
  return <span className="crucible-face" data-hero={id}><EquippedSprite name={id} portrait={false} appearance={appearance}/></span>;
}

const scopes = { global: "Global", friends: "Friends", clan: "Clan" };
type Scope = keyof typeof scopes;
interface Rankings {
  honor?:{week:number;rank:1|2|3};
  week: number;
  entries: (CrucibleScore & { rank: number; displayName: string; classId: string; me: boolean })[];
  myRank: number | null;
  nextOffset: number | null;
}

function Standings({ week }: { week: number }) {
  const { linked, account, lastSync } = useSyncExternalStore(session.cloud.subscribe, session.cloud.snapshot);
  const [scope, setScope] = useState<Scope>("global");
  const [offset, setOffset] = useState(0);
  const [retry, refresh] = useState(0);
  const [list, setList] = useState<Rankings>();
  const [error, setError] = useState("");
  useEffect(() => {
    let current = true;
    setList(undefined);
    setError("");
    if (linked) void authorityRequest<Rankings>(account, "crucible?scope=" + scope + "&offset=" + offset + "&honors=1")
      .then(data => {
        if (!current) return;
        if (data.week !== week) setError("The server week has changed. Check your device clock.");
        else setList(data);
      }).catch(() => { if (current) setError("Rankings unavailable. Check your connection."); });
    return () => { current = false; };
  }, [account, linked, lastSync, scope, offset, week, retry]);
  if (!linked) return <p>Link your cloud save in Menu to join the weekly rankings.</p>;
  return <>
    <div className="crucible-controls" role="group" aria-label="Ranking scope">
      {(Object.keys(scopes) as Scope[]).map(id => <button key={id} className="btn"
        aria-pressed={scope === id} onClick={() => { setScope(id); setOffset(0); }}>{scopes[id]}</button>)}
    </div>
    {error ? <div role="alert">{error} <button className="btn" onClick={() => refresh(n => n + 1)}>Retry</button></div>
      : !list ? <p role="status">Loading rankings…</p> : <>
        <div className="crucible-controls">
          {offset > 0 && <button className="btn" onClick={() => setOffset(Math.max(0, offset - 20))}>Previous</button>}
          <span>{list.myRank ? "Your rank · #" + list.myRank : "Unranked"}</span>
          {list.nextOffset !== null && <button className="btn" onClick={() => setOffset(list.nextOffset!)}>Next</button>}
        </div>
        {scope==="global" && !offset && (list.honor?.week===week-1
          ? <div className="crucible-laurel" data-rank={list.honor.rank} role="status">
            <Sigil id="trophy"/><span><b>{["Crown of Cinders","Silver Sentinel","Bronze Vanguard"][list.honor.rank-1]}</b>
              <small>Last week · Global #{list.honor.rank} · Worn this week</small></span>
          </div>
          : <small>Finish in the global top three for a title and trophy next week. Sync before Monday at 00:00 UTC.</small>)}
        {!list.entries.length && <p>No scores in this group yet.</p>}
        <ol className="crucible-ranks">
          {list.entries.map((entry, i) => <li key={i} data-me={entry.me}>
            <strong>#{entry.rank}</strong>
            <span><RankingPin completed={entry.completed}/>{entry.displayName}{entry.me && " · You"}<small>{entry.classId}</small></span>
            <span>Wave {entry.completed}<small>{(entry.enemyHp100 / 100).toFixed(2)} HP left · {clock(entry.durationMs)}</small></span>
          </li>)}
        </ol>
      </>}
  </>;
}

export function Crucible({ profile, active }: { profile: Profile; active: boolean }) {
  const [week, setWeek] = useState(() => crucibleWeekAt(Date.now()));
  const [selected, select] = useState<CrucibleClass>("warrior");
  const [board, setBoard] = useState(false);
  const [attempt, setAttempt] = useState<CrucibleSubmission>();
  const [index, setIndex] = useState(0);
  const [paused, pause] = useState(false);
  const [save, setSave] = useState<"ready" | "saving" | "saved" | "error">("ready");
  const [message, setMessage] = useState("");
  const pending = useRef<CrucibleSubmission | undefined>(undefined);
  const [prior, setPrior] = useState(0);
  const run = useMemo(() => attempt && replayCrucible(session.content, attempt), [attempt]);
  const wave = run?.waves[index];
  const last = run?.waves.at(-1);
  const fight = useMemo(() => attempt && wave && prepareCrucibleWave(session.content, attempt, wave.wave), [attempt, wave]);
  const done = !!run && !wave && run.status !== "choice";
  const expired = !!attempt && attempt.week !== week;
  const best = profile.crucible?.submission.week === week ? profile.crucible : undefined;
  const cleared = best?.score.completed ?? 0;
  const earned = CRUCIBLE_MILESTONES.reduce((sum, [stage, amount]) =>
    sum + (stage > prior && cleared >= stage ? amount : 0), 0);
  const close = () => {
    pending.current = undefined;
    setAttempt(undefined); pause(false); setIndex(0); setSave("ready"); setMessage("");
  };
  const enter = () => {
    close();
    setPrior(cleared);
    setAttempt({ week, classId: selected, choices: [] });
  };

  useEffect(() => {
    if (!active) return;
    const update = () => setWeek(crucibleWeekAt(Date.now()));
    update();
    const timer = setTimeout(update, Math.max(0, crucibleResetAt(week) - Date.now()) + 1);
    document.addEventListener("visibilitychange", update);
    return () => { clearTimeout(timer); document.removeEventListener("visibilitychange", update); };
  }, [active, week]);
  useEffect(() => {
    if (!active) return;
    return registerBackAction(() => {
      if (board) { setBoard(false); return true; }
      if (!attempt) return false;
      if (expired || save === "saved") close();
      else if (save !== "saving") pause(!paused);
      return true;
    }, 3);
  }, [active, board, attempt, expired, save, paused]);
  useEffect(() => {
    if (!done || !active || expired || paused || !attempt || pending.current || save !== "ready") return;
    pending.current = attempt;
    setSave("saving");
    void session.submitCrucible(attempt).then(result => {
      if (pending.current !== attempt) return;
      if (result.ok) setSave("saved");
      else { setMessage(result.error); setSave("error"); }
    }).catch(() => {
      if (pending.current !== attempt) return;
      setMessage("Could not save your score.");
      setSave("error");
    }).finally(() => { if (pending.current === attempt) pending.current = undefined; });
  }, [active, done, attempt, expired, save, paused]);

  if (!active) return null;
  return <section className="crucible" aria-label="The Crucible">
    {!run && <header><MenuBackdrop scene="cinder_spire"/>
      <h2>The Crucible</h2>
      <p>{best ? "Best · Wave " + cleared + " · " + clock(best.score.durationMs) : "Weekly trial · 50 waves"}</p>
      {onlinePlayEnabled && <button className="btn" aria-pressed={board} onClick={() => setBoard(!board)}>{board ? "Back" : "Rankings"}</button>}
      <Trophy wins={profile.special?.fullClears}/>
    </header>}
    {board ? <Standings week={week}/> : !run ? <>
      <div className="crucible-strip"><strong>Choose a class</strong><small>Level {CRUCIBLE_LEVEL} · Mastery {CRUCIBLE_MASTERY}</small></div>
      <div className="crucible-classes" role="group" aria-label="Trial class">
        {CRUCIBLE_CLASSES.map(id => <button key={id} className="btn" aria-pressed={selected === id} onClick={() => select(id)}>
          <Contender id={id} week={week}/>{session.content.classDef(id).name}</button>)}
      </div>
      <button className="btn gold" onClick={enter}>Enter as {session.content.classDef(selected).name} · Free</button>
      <div className="crucible-strip"><strong>Elder Sparks</strong><small>Resets Monday · 00:00 UTC</small></div>
      <SparkTrail cleared={cleared}/>
      <WeeklyPins cleared={cleared}/>
      <TrialArms>
        <p>Everyone gets the same gear, choices and enemies. Try as often as you like. Earn Sparks once per milestone each week. Leaving Challenges ends your attempt.</p>
        <p>Choose a boon after every three wins. Elites appear every fifth wave and bosses every tenth. Carry HP forward and recover 1% after each win.</p>
        <p>Rank by waves cleared, then least enemy HP remaining, then shortest combat time. Skipping animations or pausing never changes your time.</p>
        {best && <p>Best · {best.submission.classId} · {(best.score.enemyHp100 / 100).toFixed(2)} enemy HP left · {clock(best.score.durationMs)}</p>}
      </TrialArms>
    </> : expired ? <>
      <p role="alert">The week has ended. A new trial is ready.</p>
      <button className="btn gold" onClick={close}>Return to The Crucible</button>
    </> : <>
      <div className="crucible-strip">
        <strong>{wave ? "Wave " + wave.wave + " / " + CRUCIBLE_WAVES + (wave.input.role === "normal" ? "" : wave.input.role === "boss" ? " · Boss" : " · Elite")
          : done ? run.status === "victory" ? "All 50 waves cleared" : "Defeated on wave " + (run.score.completed + 1)
            : "Wave " + run.score.completed + " cleared"}</strong>
        <small>{clock(wave?.startMs ?? run.score.durationMs)}</small>
      </div>
      <progress aria-label="Waves completed" max={CRUCIBLE_WAVES} value={Math.min(index, run.score.completed)}/>
      {paused && <div className="crucible-controls">
        <button className="btn primary" onClick={() => pause(false)}>Resume</button>
        <button className="btn" onClick={close}>{done ? "Discard result" : "End without score"}</button>
      </div>}
      {wave && fight && <div className="combat-frame crucible-combat" data-background="greenfields">
        <CombatView active={active && !paused} practice={fight} background="greenfields" heroSprite={selected}
          onPracticeEnd={() => setIndex(current => current === index ? current + 1 : current)}/>
      </div>}
      {!paused && !done && <div className="crucible-controls">
        {wave && <button className="btn" onClick={() => setIndex(run.waves.length)}>Resolve waves</button>}
        {!wave && last && <span>Pick a boon · {hp(last.afterRecovery100)}/{hp(last.maxHp100)} HP</span>}
        <button className="btn" onClick={() => pause(true)}>Stop</button>
      </div>}
      {!wave && !done && !paused && run.offers.map(id => <button className="btn crucible-boon" key={id}
        onClick={() => setAttempt({ ...run.submission, choices: [...run.submission.choices, id] })}>
        <AbilityIcon id={boons[id][0]}/><span>{CRUCIBLE_BOONS[id].name}<small>{boons[id][1]}</small></span>
      </button>)}
      {!wave && !done && !paused && run.submission.choices.length > 0 && <details>
        <summary>Boons taken · {run.submission.choices.length}</summary>
        {[...new Set(run.submission.choices)].map(id => <p key={id}>
          <strong>{CRUCIBLE_BOONS[id].name} ×{run.submission.choices.filter(choice => choice === id).length}</strong>
          <br/>{boons[id][1]}
        </p>)}
      </details>}
      {wave && <TrialArms used={wave.arms} at={wave.startMs}/>}
      {done && !paused && <>
        <div className="crucible-result">
          <MenuBackdrop scene="cinder_spire"/>
          <Contender id={selected} week={week}/>
          <span><strong>{session.content.classDef(selected).name} · {run.score.completed} wins</strong>
            <small>{run.status === "victory" ? "Trial complete" : (run.score.enemyHp100 / 100).toFixed(2) + " enemy HP left"}</small>
          </span>
        </div>
        <SparkTrail cleared={cleared}/>
        {save === "error" ? <>
          <div role="alert">{message}</div>
          <div className="crucible-controls">
            <button className="btn primary" onClick={() => setSave("ready")}>Retry save</button>
            <button className="btn" onClick={() => pause(true)}>Leave</button>
          </div>
        </> : save !== "saved" ? <p role="status">Saving score…</p> : <>
          <WeeklyPins cleared={cleared} prior={prior}/>
          {run.status === "victory" && <Trophy wins={profile.special?.fullClears}/>}
          <p role="status">{earned > 0 && <strong>+{earned} Elder Sparks · </strong>}Weekly best · {cleared} waves{best && " · " + clock(best.score.durationMs)}</p>
          <div className="crucible-controls">
            <button className="btn gold" onClick={enter}>Try again</button>
            <button className="btn" onClick={close}>Change class</button>
          </div>
        </>}
      </>}
    </>}
  </section>;
}
