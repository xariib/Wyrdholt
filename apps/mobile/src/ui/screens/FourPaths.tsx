import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  CURSE_DETAILS, vaultPayout, fieldMissionBoard, hiddenTrails, mapQuest, PATH_CURSES, PATH_DAY, PATH_DIFFICULTIES, PATH_IDS, PATHS,
  pathChoices, pathRows, pathUnlocked, replayPathBattle, SHRINE, SHRINE_PRICES, STAND_BOONS, STEEL_CHANCES, WORKSHOPS,
  type Difficulty, type PathCommand, type PathCurse, type PathId, type Profile, type ShrineId,
} from "@emberbound/game-core";
import { session } from "../../game/session";
import { pathBackground } from "../../art/pathBackground";
import { compactNumber, hp } from "../format";
import { ChallengeJournal, HiddenRoute, JournalEntry } from "../components/ChallengeJournal";
import { CombatView } from "../components/CombatView";
import { Treasure } from "../components/FieldMissionBoard";
import { BuriedForge, BuriedGate } from "./BuriedForge";
import { AncientForge, Wyrdsteel } from "./AncientForge";
import { Runestones } from "./Runestones";
import { LoreIcon } from "../components/LoreArt";
import { WanderingMap } from "../components/WanderingMap";
import "../../styles/four-paths.css";

const pathIcon = { path:"compass",stand:"blade",forge:"hammer",vault:"chest" } as const;
const workshops = ["Weapon","Armor","Ring"];
const names = { frailty:"Frailty", silence:"Silence", fury:"Fury", ironhide:"Ironhide", swarm:"Swarm", bloodMoon:"Blood Moon" };
type WithoutRevision<T> = T extends unknown ? Omit<T,"revision"> : never;
type Action = WithoutRevision<PathCommand>;

function Wallet({profile}:{profile:Profile}) {
  const balance = [
    ["Gold",profile.gold],["Forge Scrap",profile.forgeScrap],["Rift Shards",profile.rift?.shards],
    ["Vigil Seals",fieldMissionBoard(profile,Date.now()).state.seals],["Waystones",profile.paths?.waystones],
    ["Wyrdsteel",profile.paths?.wyrdsteel],["Aether Dust",profile.aetherDust],["Elder Sparks",profile.elderSparks],
  ] as const;
  return <details className="paths-wallet">
    <summary>Wallet <b><i className="shrine-price" aria-hidden="true"/>{compactNumber(balance[4][1]??0)}<span className="sr-only"> Waystones </span>
      <Wyrdsteel/>{compactNumber(balance[5][1]??0)}<span className="sr-only"> Wyrdsteel</span></b></summary>
    <dl>{balance.map(([name,value])=><div key={name}><dt>{name}</dt><dd>{(value??0).toLocaleString("en-US")}</dd></div>)}</dl>
    <p>Wyrdsteel in at most {20-(profile.paths?.misses??0)} more clears. Daily rewards reset at 00:00 UTC.</p>
  </details>;
}

export function FourPaths({profile,active}:{profile:Profile;active:boolean}) {
  const state=profile.paths;
  const revision=state?.revision??0;
  const run=state?.active;
  const f=run?.fight;
  const [detail,setDetail]=useState<PathId|"shrine"|"buried"|null>(state?.buried?.fight ? "buried" : null);
  const [ancient,openAncient]=useState(false);
  const [maps,openMaps]=useState(false);
  const quest=mapQuest(profile);
  const [book,openBook]=useState<PathId>();
  const [hidden,secret]=useState(false);
  const routeReward=useRef<HTMLParagraphElement>(null);
  const [difficulty,tier]=useState<Difficulty>(0);
  const [room,workshop]=useState<0|1|2>(0);
  const [curses,curse]=useState<PathCurse[]>([]);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [confirm,setConfirm]=useState<ShrineId|"leave"|null>(null);
  const lock=useRef(false);
  const send=useCallback(async (action:Action)=>{
    if (lock.current) return;
    lock.current=true;
    setBusy(true);
    setError("");
    try {
      const result=await session.paths({...action,revision});
      if (!result.ok) setError(result.error);
      else {
        setConfirm(null);
        if (action.action==="start" || action.action==="leave") setDetail(null);
      }
    } catch { setError("Save interrupted. Try again."); }
    finally { lock.current=false; setBusy(false); }
  },[revision]);
  // The committed record is immutable across unrelated Farm saves.
  const key=f?.record.rulesVersion;
  const fight=useMemo(()=>f ? replayPathBattle(session.content,f.record,f.input) : null,[key]);
  useEffect(()=>{
    if (!active || !fight || !f || busy || error) return;
    const due=f.at+fight.summary.durationMs;
    // A resumed device or corrected wall clock can wake a timer before the
    // authoritative deadline. Never send an early finish as a save attempt.
    const finish=()=>{
      const remaining=due-Date.now();
      if(remaining>0) handle=setTimeout(finish,Math.min(60000,Math.max(120,remaining+16)));
      else void send({action:"finish"});
    };
    let handle=setTimeout(finish,Math.min(60000,Math.max(0,due-Date.now())+16));
    return ()=>clearTimeout(handle);
  },[active,fight,f?.at,busy,error,send]);

  const needsCurses=hidden && detail==="vault" && curses.length<4;
  useLayoutEffect(()=>{
    // Keep the entry action and payout together when a route expands or the
    // fourth Vault curse enables entry on a small phone.
    if (active && hidden && !run) routeReward.current?.scrollIntoView({ block:"nearest" });
  },[active,hidden,needsCurses,run]);

  if (!run && state && (state.buried?.fight || detail==="buried")) {
    return <BuriedForge profile={profile} active={active} onClose={()=>setDetail(null)}/>;
  }
  const choose=(choice:string)=>void send({action:"choose",choice});
  const day=Math.floor(Date.now()/PATH_DAY);
  const receipt=state?.receipt;
  const id=detail && detail!=="shrine" && detail!=="buried" ? detail : null;
  const progress=id ? state?.progress[id] : undefined;
  const vault=id==="vault" ? vaultPayout(profile,day,difficulty,curses,hidden) : undefined;
  const destination=run?.hidden ? hiddenTrails(profile,run.id) : undefined;
  const background=run ? pathBackground(run.id,run.hidden,run.room) : "greenfields";
  const returnToPaths=<button className="btn small" onClick={()=>{setDetail(null);setConfirm(null);}}>All paths</button>;
  const daily=(path:PathId)=>(state?.progress[path]?.paidDay??-1)>=day?"Daily claimed":PATHS[path].daily;
  const rows=run?.id==="path" ? pathRows(run).map((row,i)=>i===4 && !run.visited.some(k=>k==="briar" || k==="thicket")
    ? row.filter(n=>n.kind!=="secret") : row) : [];

  const ledger=<div className="paths-ledger">
    <Wallet profile={profile}/>
    <JournalEntry profile={profile} path={id??undefined} open={openBook}/>
  </div>;
  const secretGate=id && <HiddenRoute profile={profile} id={id} chosen={hidden} onToggle={()=>secret(!hidden)}/>;
  return <><section className="four-paths" data-room={!run ? detail : undefined} aria-label="The Four Paths">
    {error && <div role="alert">{error} {fight && <button className="btn" onClick={()=>void send({action:"finish"})}>Retry save</button>}</div>}
    {!run && !id && ledger}
    {receipt && !detail && <div className="paths-receipt" role="status">
      <Treasure token="chest"/><div><strong>{receipt.wave===5 && receipt.id==="stand"?"Checkpoint":"Victory"}{receipt.first?" · First clear":""}</strong>
      <div>{[receipt.hidden?hiddenTrails(profile,receipt.id).name:"",receipt.gold?"+"+receipt.gold+" Gold":"",
        receipt.daily?"Daily reward":"",receipt.stones?"+"+receipt.stones+" Waystones":"",
        receipt.dust?"+"+receipt.dust+" Aether Dust":"",receipt.steel?"+"+receipt.steel+" Wyrdsteel":"",receipt.mastery?"+"+receipt.mastery+" Mastery":"",
        receipt.item?session.content.items.get(receipt.item)?.name:""].filter(Boolean).join(" · ") || "Journal updated"}</div></div>
    </div>}
    {!run && !detail && <>
      {PATH_IDS.map(k=>{
        const ready=pathUnlocked(profile,k);
        return <button key={k} className="path-gate" disabled={!ready} onClick={()=>{setDetail(k);tier(0);secret(false);}}>
          <Treasure token={pathIcon[k]} size={36}/>
          <span><strong>{PATHS[k].name}</strong><small>{ready?daily(k):"Clear Greenfields stage "+PATHS[k].stage}</small>
            {quest?.id===k && <small>{quest.ready ? "Cache open · Collect in Maps" : "Treasure Map · Win once"}</small>}
          </span>
          {ready && <span aria-hidden="true">›</span>}
        </button>;
      })}
      <div className="paths-workshops">
        <button className="btn" onClick={()=>setDetail("shrine")}><Treasure token="lantern" size={24}/>Waystone Shrine</button>
        <button className="btn" onClick={()=>openAncient(true)}><Wyrdsteel/>Ancient Forge</button>
        <button className={"btn"+(quest?.ready?" gold":"")} onClick={()=>openMaps(true)} aria-label="Treasure Maps"><LoreIcon index={28}/>{quest?.ready?"Collect":"Maps"}</button>
      </div>
      {pathUnlocked(profile,"forge") && <BuriedGate profile={profile} onOpen={()=>setDetail("buried")}/>}
    </>}
    {detail==="shrine" && !run && <>
      <header><strong>Waystone Shrine</strong>{returnToPaths}</header>
      <div className="shrine-blessings">{(Object.keys(SHRINE) as ShrineId[]).map(k=>{
        const [name,stat,bonus,max]=SHRINE[k];
        const rank=state?.shrine[k]??0, price=SHRINE_PRICES[rank]!;
        return <button key={k} className="path-gate" disabled={busy || rank>=max || (state?.waystones??0)<price}
          onClick={()=>confirm===k ? void send({action:"invest",upgrade:k}) : setConfirm(k)}>
          <span><strong>{name} · {rank}/{max}</strong><small>{stat} +{rank*bonus}{k==="pathfinder"?"":"%"}{rank<max?" → +"+((rank+1)*bonus)+(k==="pathfinder"?"":"%"):""}</small></span>
          <b>{rank>=max?"Max":<><i className="shrine-price" aria-hidden="true"/>{confirm===k?"Spend ":""}{price}<span className="sr-only"> Waystones</span></>}</b>
        </button>;
      })}</div>
      <p>Permanent blessings apply from the next battle. Tap the price twice to spend Waystones.</p>
    </>}
    {id && !run && <>
      <header><strong>{PATHS[id].name}</strong>{returnToPaths}</header>
      <p>{id==="vault" ? "3 curses unlock a second chamber." : PATHS[id].goal}</p>
      <label className="paths-level">Difficulty
        <select value={difficulty} onChange={e=>tier(Number(e.target.value) as Difficulty)}>
          {PATH_DIFFICULTIES.map((name,i)=><option value={i} key={name} disabled={i>(progress?.tiers??0)}>{name}{!vault && " · "+STEEL_CHANCES[i]+"% steel"}</option>)}
        </select>
      </label>
      {id==="forge" && <div className="paths-options">{WORKSHOPS.map((name,i)=>
        <button key={name} className="btn" aria-pressed={i===room} onClick={()=>workshop(i as 0|1|2)}>{name}<small>{workshops[i]}</small></button>)}</div>}
      {vault && <div className="paths-curses">{PATH_CURSES.map(k=>
        <button key={k} className="btn" aria-pressed={curses.includes(k)}
          onClick={()=>curse(curses.includes(k)?curses.filter(c=>c!==k):[...curses,k])}>{names[k]}<small>{CURSE_DETAILS[k]}</small></button>)}</div>}
      <button className="btn primary" disabled={busy || needsCurses} onClick={()=>void send({action:"start",id,difficulty,
        room:id==="forge"?room:0,curses:id==="vault"?curses:[],...(hidden && {hidden:true as const})})}>
        {needsCurses ? "Choose at least 4 curses" : (hidden?"Enter hidden route":"Enter")+" · "+PATH_DIFFICULTIES[difficulty]}
      </button>
      <p ref={routeReward} className="path-quote">{vault
        ? <><i className="shrine-price" aria-hidden="true"/>{vault.stones ? vault.stones+" Waystones" : "Daily claimed"}
          <Wyrdsteel/>{vault.steel}% Wyrdsteel</>
        : daily(id)+((progress?.tiers??0)===difficulty?" · First clear +5 Waystones":"")}</p>
      {secretGate}
      {ledger}
    </>}
    {run && <>
      <header><strong>{destination?.name ?? PATHS[run.id].name}</strong><span>{PATH_DIFFICULTIES[run.difficulty]}</span></header>
      <p>{run.id==="stand"?"Wave "+(run.step+1)+" / 50":run.id==="forge"?(run.step ? destination?.boss : WORKSHOPS[run.room])
        :run.id==="vault"?(run.step===2 ? destination?.boss : run.step?"Hidden chamber":"Vault keeper"):"Trail "+(1+run.step)+" / 7"}
        {!fight && !run.defeated && run.hp>0?" · "+hp(run.hp)+" / "+hp(run.maxHp)+" HP":""}
        {run.attack>0?" · +"+run.attack/100+"% ATK":""}{run.armor>0?" · +"+run.armor/100+"% ARM":""}</p>
      {fight && <div className="combat-frame path-battle" data-background={background}><CombatView active={active} practice={fight} practiceStartedAt={f?.at}
        heroSprite={session.content.classDef(fight.record.build.classId).sprite} background={background}/></div>}
      {run.defeated && <>
        <strong>Defeated · Rewards kept</strong>
        {run.checkpoint && <button className="btn primary" disabled={busy} onClick={()=>void send({action:"retry"})}>Retry from wave {run.checkpoint.step+1}</button>}
      </>}
      {!fight && !run.defeated && run.id==="path" && <>
        <WanderingMap rows={rows} visited={run.visited} onChoose={choose} disabled={busy}/>
        <div className="paths-options">{pathChoices(run).map(n=><button key={n.id} className="btn" disabled={busy} onClick={()=>choose(n.id)}>{n.label}</button>)}</div>
        {run.step<3 && <p>Defeat an elite to reveal a hidden ford.</p>}
      </>}
      {!fight && !run.defeated && run.id==="stand" && <div className="paths-options">{Object.entries(STAND_BOONS).map(([k,label])=>
        <button key={k} className="btn" disabled={busy} onClick={()=>choose(k)}>{label}</button>)}</div>}
      <button className="btn ghost" disabled={busy} onClick={()=>run.defeated || confirm==="leave" ? void send({action:"leave"}) : setConfirm("leave")}>
        {run.defeated?"Return to paths":confirm==="leave"?"End this run?":"Leave run"}</button>
    </>}
  </section>
    {!run && ancient && <AncientForge profile={profile} onClose={()=>openAncient(false)}/>}
    {!run && maps && <Runestones initial="Maps" profile={profile} onClose={()=>openMaps(false)}/>}
    {!run && book && <ChallengeJournal profile={profile} path={book} onClose={()=>openBook(undefined)}/>}
  </>;
}
