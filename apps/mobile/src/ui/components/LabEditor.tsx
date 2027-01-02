import { useState } from "react";
import {
  ASCENSIONS, ASCENSION_COSTS, CLASS_PROJECT_IDS, CLASS_PROJECTS,
  GENERAL_BUILD_IDS, CHALLENGE_IDS, MONSTER_IDS, CLASS_RESEARCH, type StudyClassId, ELDER_RESEARCH, effectiveElderClock, type ElderStudyRanks, type ElderResearchId,
  socketCapacity, canUseItem, ELDER_ARMS, ELDER_IDS, elderClock, findInstance, masteryRank, nextElderCost, RESEARCH, RESEARCH_IDS,
  TALENT_TIER_LEVELS, type LabBuild, type Profile,
} from "@emberbound/game-core";
import { SLOT_ORDER, type ElderId, type ItemDef, type ResearchRanks, type SlotId } from "@emberbound/shared-types";
import { session } from "../../game/session";
import { elderOrder } from "../../art/elderFx";
import { pct, rarityColor, SLOT_LABELS } from "../format";
import { inventorySets } from "../inventoryModel";
import { ItemIcon, SpriteImage } from "./icons";
import { AbilityIcon } from "./AbilityIcon";
import { StudyIcon, type IllustratedStudy } from "./StudyIcon";
import { TrialRelic, TrialRunes } from "./LabRelics";
import { SetCrest } from "./SetCrest";
import { AscensionMark } from "./AscensionMark";

export const editors = ["Class", "Gear", "Skills & stats", "Rift Art", "Elder Arms", "Research"] as const;
export type LabEditorPage = typeof editors[number];
interface Props {
  source:Profile;
  build:LabBuild;
  change:(b:LabBuild) => void;
  page:LabEditorPage;
}
const projects: (keyof ResearchRanks)[] = [
  "weapon", "haste", "precision", "vitality", "armor", "healing", "adventure", "mastery", "discovery",
];
function Rank({ label, value, max, min = 0, onChange }: {
  label:string; value:number; max:number; min?:number; onChange:(v:number) => void;
}) {
  return <select value={value} aria-label={label} onChange={e => onChange(Number(e.target.value))}>
    {Array.from({ length:max-min+1 }, (_,i) => <option key={i} value={i+min}>{i+min}</option>)}
  </select>;
}
function Gear({ source, build, change }: Props) {
  const { content } = session;
  const cls = build.classId ?? source.character.activeClassId;
  const sets = inventorySets(content,cls);
  const [set, chooseSet] = useState(sets[0]?.id);
  const selected = sets.find(s => s.id === set);
  const copies = new Map<string, number>();
  for (const copy of source.inventory.instances) {
    const item = content.items.get(copy.baseId);
    if (item && canUseItem(item, cls, copy) && (!copies.has(item.id) || source.equipment[item.slot] === copy.id))
      copies.set(item.id, copy.id);
  }
  const choose = (item: ItemDef) => copies.get(item.id) ?? item.id;
  const row = (slot: SlotId) => {
    const value = build.gear?.[slot] === undefined ? source.equipment[slot] : build.gear[slot];
    const baseId = typeof value === "number" ? findInstance(source,value)?.baseId : value;
    const options = content.snapshot.items.filter(item => item.slot === slot && canUseItem(item,cls))
      .sort((a,b) => content.rarity(b.rarity).order-content.rarity(a.rarity).order || a.name.localeCompare(b.name));
    const current = options.find(item => item.id === baseId);
    const copy=typeof value==="number"?findInstance(source,value):undefined;
    const awakened=build.awakened?.[slot]??!!copy?.awakened;
    return <div key={slot}><label className="lab-row">
      {current && <ItemIcon item={current} icon={current.icon} rarityColor={rarityColor(content,current.rarity)} size={32}/>}
      <span>{SLOT_LABELS[slot]}</span>
      <select aria-label={SLOT_LABELS[slot]} value={current?.id ?? ""} onChange={e => {
        const pick = options.find(item => item.id === e.target.value);
        const overrides={...build.awakened};
        delete overrides[slot];
        const runes={...build.runes};
        delete runes[slot];
        change({ gear:{...build.gear,[slot]:pick ? choose(pick) : null}, awakened:overrides, runes });
      }}>
        <option value="">Empty</option>
        {[true,false].map(owned => <optgroup key={String(owned)} label={owned ? "Owned" : "Preview"}>
          {options.filter(item => copies.has(item.id) === owned).map(item =>
            <option key={item.id} value={item.id}>{item.name} · {item.rarity}</option>)}
        </optgroup>)}
      </select>
    </label>
    {current&&(current.rarity==="legendary"||current.rarity==="mythic")&&
      <button className="btn block" aria-label={"Awaken "+SLOT_LABELS[slot]} aria-pressed={awakened}
        onClick={()=>{
          const planned=build.runes?.[slot]??copy?.runes;
          const capacity=socketCapacity(current);
          const reduce=awakened&&planned&&planned.length>capacity;
          change({awakened:{...build.awakened,[slot]:!awakened},
            ...(reduce&&{runes:{...build.runes,[slot]:planned.slice(0,capacity)}})});
        }}>
        {awakened?"✦ Awakened":"Preview Awakening"} · +15% base stats
      </button>}
    {current&&<TrialRunes {...{source,build,change,slot,copy,awakened}} item={current}/>}
    </div>;
  };
  return <>
    <TrialRelic source={source} build={build} change={change}/>
    {selected && <div className="lab-row">
      <SetCrest id={selected.id}/>
      <select aria-label="Gear set" value={selected.id} onChange={e => chooseSet(e.target.value)}>
        {sets.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      <button onClick={() => {
        const gear = { ...build.gear };
        // inventorySets lists pieces from the lowest to highest tier.
        for (const item of selected.pieces) gear[item.slot] = choose(item);
        change({gear,awakened:undefined,runes:undefined});
      }}>Try top tier</button>
    </div>}
    {SLOT_ORDER.map(row)}
    <p>Try any piece, including gear you have yet to find. The set shortcut uses its highest tier.</p>
  </>;
}

function Training({ source, build, change }: Props) {
  const { character } = source;
  const cls = build.classId ?? character.activeClassId;
  const level = build.level ?? character.level;
  const tree = session.content.talentTrees.get(cls)!;
  const ids = build.talentIds ?? character.talents?.[cls] ?? [];
  const path = tree.branches.find(b => ids.includes(b.nodes[0]!.id));
  const stats = ids.filter(id => id.includes("_stat_"));
  const tracks = tree.statTracks ?? [];
  const enabled = TALENT_TIER_LEVELS.filter(n => n <= level).length;
  const hunt = !!character.huntTalentClasses?.includes(cls);
  const skills = path?.nodes.filter(n => ids.includes(n.id) || (n.alternative && ids.includes(n.alternative.id))) ?? [];
  return <>
    <div className="lab-row"><strong>Stat points</strong><b>{stats.length}/{level}</b></div>
    {tracks.map(t => {
      const current = t.ranks.filter(n => ids.includes(n.id));
      const next = t.ranks[current.length];
      return <label className="lab-row" key={t.name}>
        <span>{t.name}<small>{next?.description ?? "Max"}</small></span>
        <Rank label={t.name} value={current.length} max={Math.min(t.ranks.length,current.length+level-stats.length)}
          onChange={value => change({ talentIds:[
            ...ids.filter(id => !current.some(n => id === n.id)),
            ...t.ranks.slice(0,value).map(n => n.id),
          ] })}/>
      </label>;
    })}
    {enabled === 0 ? <p>Raise the test level to 2 for a skill path.</p> :
      <label className="lab-row">Skill path
        <select aria-label="Skill path" value={path?.name ?? ""} onChange={e => {
          const next = tree.branches.find(b => b.name === e.target.value);
          change({ talentIds:next ? [...stats,next.nodes[0]!.id] : stats });
        }}>
          <option value="">None</option>
          {tree.branches.map(b => <option key={b.name}>{b.name}</option>)}
        </select>
      </label>}
    {path && <>
      <label className="lab-row">Learned tiers
        <Rank label="Learned tiers" min={1} max={enabled} value={skills.length} onChange={value =>
          change({ talentIds:[...stats,...path.nodes.slice(0,value).map(node =>
            node.alternative && ids.includes(node.alternative.id) ? node.alternative.id : node.id),
            ...(path.hunt ?? []).filter(n => ids.includes(n.id)).map(n => n.id)] })}/>
      </label>
      {skills.map(n => {
        const choice = n.alternative && ids.includes(n.alternative.id) ? n.alternative : n;
        const other = choice === n ? n.alternative : n;
        return <div key={n.id} className="lab-row">
          <AbilityIcon id={choice.id}/>
          <span>{choice.name}<small>{choice.description}</small></span>
          {other && <button aria-label={"Try " + other.name}
            onClick={() => change({talentIds:ids.map(id => id === choice.id ? other.id : id)})}>Swap</button>}
        </div>;
      })}
      {hunt && path.hunt && <label className="lab-row">Hunt point
        <select aria-label="Hunt point" value={path.hunt.find(n => ids.includes(n.id))?.id ?? ""} onChange={e => {
          const keep = ids.filter(id => !path.hunt!.some(n => n.id === id));
          change({talentIds:e.target.value ? [...keep,e.target.value] : keep});
        }}>
          <option value="">None</option>
          {path.hunt.map(n => <option value={n.id} key={n.id}>{n.name}</option>)}
        </select>
      </label>}
    </>}
  </>;
}

function Arms({ source, build, change }: Props) {
  const [id, pick] = useState<ElderId>("worldtree");
  const before = source.elder?.owned[id];
  const added = build.arms?.[id];
  const level = { enabled:!!before, power:0, secondary:0, cooldown:0, startMs:0, ...before, ...added };
  const study=ELDER_RESEARCH[id].map(key=>build.research?.[key]??source.library?.levels[key]??0) as ElderStudyRanks;
  const spec = ELDER_ARMS[id], clock = effectiveElderClock({...elderClock(id,{[id]:level}),...(study.some(Boolean)&&{study})});
  const edit = (values:typeof added) => change({ arms:{...build.arms,[id]:{ ...added,enabled:true,...values }} });
  return <>
    <div className="lab-sigils">
      {ELDER_IDS.map(key => <button key={key} aria-pressed={id === key} aria-label={ELDER_ARMS[key].name}
        data-enabled={build.arms?.[key]?.enabled ?? source.elder?.owned[key]?.enabled ?? false} onClick={() => pick(key)}>
        <i style={{ backgroundPositionX:-32*elderOrder.indexOf(key) }}/>
      </button>)}
    </div>
    <label className="lab-row">
      <span><strong>{spec.name}</strong><small>{before ? "Owned" : "Future Arm"}</small></span>
      <input type="checkbox" aria-label="Enabled" checked={level.enabled} onChange={e => {
        if (before || e.target.checked) edit({enabled:e.target.checked});
        else {
          const arms = {...build.arms};
          delete arms[id];
          const research={...build.research};
          for(const project of ELDER_RESEARCH[id]) delete research[project];
          change({arms,research});
        }
      }}/>
    </label>
    {(["power","secondary","cooldown"] as const).map(branch => {
      const title = branch === "power" ? spec.powerLabel : branch === "secondary" ? spec.secondaryLabel : "Cooldown";
      const effect = branch === "power" ? pct(clock.powerBp) : branch === "cooldown" ? clock.periodMs/1000 + "s" :
        spec.count > 1 ? clock.count : clock.durationMs / 1000 + "s";
      let max = 0;
      while (nextElderCost(id,branch,{[id]:{...level,[branch]:max}}) !== null) max++;
      return <label key={branch} className="lab-row"><span>{title}</span><b>{effect}</b>
        <Rank label={title} value={level[branch]} max={max} onChange={value => edit({[branch]:value})}/>
      </label>;
    })}
    <label className="lab-row">
      <AscensionMark id={id}/>
      <span>Ascension<small>{ASCENSIONS[id].name}</small></span>
      <Rank label="Ascension rank" value={level.ascension ?? 0} max={ASCENSION_COSTS.length}
        onChange={ascension => edit({ascension})}/>
    </label>
    <small>Per rank · {ASCENSIONS[id].effect}</small>
    {Array.isArray(build.align) && <label className="lab-row">
      <span>Restart selected Arms<small>{build.align.map(key => ELDER_ARMS[key].name).join(", ")}</small></span>
      <input aria-label="Restart selected Arms" type="checkbox" checked onChange={() => change({align:false})}/>
    </label>}
    <label className="lab-row">Restart all cooldowns together
      <input type="checkbox" checked={build.align === true} onChange={e => change({align:e.target.checked})}/>
    </label>
  </>;
}

// A class change clears only the old class's overrides. The underlying library
// is untouched, so owned ranks reappear if the player switches back.
function eligibleResearch(build:LabBuild, cls:string, mastery:number) {
  if (!build.research) return;
  const research = {...build.research};
  for (const id of CLASS_PROJECT_IDS) {
    const project = CLASS_PROJECTS[id];
    if (project.classId !== cls || project.mastery > mastery) delete research[id];
  }
  return research;
}

function ResearchEditor({source,build,change}:Props) {
  type Group=ElderId|""|"general"|"monster"|"class"|"challenge";
  const [group,pick]=useState<Group>("");
  const cls=(build.classId??source.character.activeClassId) as StudyClassId;
  const mastery=build.masteryRank ?? masteryRank(session.content,cls,source.character.masteryXp[cls] ?? 0);
  const arm=group==="general"||group==="challenge"||group==="monster"||group==="class"?undefined:group;
  const list:readonly (keyof ResearchRanks|ElderResearchId)[]=arm ? ELDER_RESEARCH[arm] :
    group==="general"?GENERAL_BUILD_IDS:group==="challenge"?CHALLENGE_IDS:group==="monster"?MONSTER_IDS:group==="class"?CLASS_RESEARCH[cls]:projects;
  return <>
    <select aria-label="Research group" value={group} onChange={event=>pick(event.target.value as Group)}>
      <option value="">Combat & economy</option>
      <option value="general">Advanced studies</option>
      <option value="class">{session.content.classes.get(cls)?.name} research</option>
      <option value="monster">Monster research</option>
      <option value="challenge">Challenge research</option>
      {ELDER_IDS.map(id=><option key={id} value={id}>{ELDER_ARMS[id].name}</option>)}
    </select>
    {arm && <small>Changing a level turns on this Arm in your plan. Its cooldown stays the same.</small>}
    {group==="class" && <small>Mastery {mastery} · Try higher ranks in this plan.</small>}
    {list.map(key=>{
      const def=RESEARCH[key];
      return <label key={key} className="lab-row">
        {group ? <StudyIcon id={key as IllustratedStudy} small/> :
          <i className="lab-project" style={{ backgroundPositionX:-16*RESEARCH_IDS.indexOf(key) }}/>}
        <span>{def.name}<small>{def.effect} per level</small></span>
        {def.category==="Class" && def.mastery>mastery
          ? <button aria-label={"Try Mastery "+def.mastery+" for "+def.name}
              onClick={()=>change({masteryRank:def.mastery})}>Try M{def.mastery}</button>
          : <Rank label={def.name} max={def.maxLevel} value={build.research?.[key] ?? source.library?.levels[key] ?? 0}
          onChange={value => change({
            research:{...build.research,[key]:value},
            ...(arm&&{arms:{...build.arms,[arm]:{...build.arms?.[arm],enabled:true}}}),
          })}/>}
      </label>;
    })}
  </>;
}

export function LabEditor(props: Props) {
  const { source, build, change, page } = props;
  const { character } = source;
  const { content } = session;
  const cls = build.classId ?? character.activeClassId;
  const level = build.level ?? character.level;
  if (page === "Class") return <>
    <div className="lab-classes">
      {[...content.classes.values()].filter(c => c.implemented && c.tier === 1).map(c =>
        <button key={c.id} aria-label={c.name} aria-pressed={cls === c.id} onClick={() => {
          if (c.id !== cls) change({
            classId:c.id, masteryRank:undefined, gear:undefined, awakened:undefined, relic:undefined,
            runes:undefined, talentIds:level < character.level ? [] : undefined, riftArt:undefined,
            research:eligibleResearch(build,c.id,masteryRank(content,c.id,character.masteryXp[c.id] ?? 0)),
          });
        }}><SpriteImage name={c.sprite} portrait/>{c.name}</button>)}
    </div>
    <label className="lab-row">Level
      <Rank label="Level" min={1} max={content.levelTotals.length} value={level} onChange={value =>
        change({ level:value, ...(value < level && {talentIds:[]}) })}/>
    </label>
    <label className="lab-row">Mastery
      <Rank label="Mastery" min={1} max={content.masteryTotals(content.classDef(cls).masteryTrackId).length}
        value={build.masteryRank ?? masteryRank(content,cls,character.masteryXp[cls] ?? 0)}
        onChange={value => change({masteryRank:value, research:eligibleResearch(build,cls,value)})}/>
    </label>
    <small>Changing class resets gear, skills, Rift Art and class studies in this plan. Lower Mastery clears unavailable studies. Lower levels clear skill and stat points.</small>
  </>;
  if (page === "Gear") return <Gear {...props}/>;
  if (page === "Skills & stats") return <Training {...props}/>;
  if (page === "Elder Arms") return <Arms {...props}/>;
  if (page === "Research") return <ResearchEditor {...props}/>;
  const art = build.riftArt === undefined ? source.rift?.equipped[cls] : build.riftArt;
  return <>{[...content.riftArts.values()].filter(def => def.classId === cls).map(def =>
    <label key={def.id} className="lab-row">
      <span>{def.name}<small>{def.description}</small></span>
      <Rank label={def.name} value={art?.id === def.id ? art.rank : 0} max={def.ranks.length}
        onChange={value => change({riftArt:value ? {id:def.id, rank:value} : null})}/>
    </label>)}
    <p>Choose one Rift Art. Rank 0 removes it from the test.</p>
  </>;
}
