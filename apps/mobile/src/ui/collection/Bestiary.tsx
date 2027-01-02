import { useMemo, useRef, useState } from "react";
import {
  BP, forgottenBestiary, knowledge, libraryProgress, MONSTER_PROJECTS, monsterRank, monsterResearchId, normalDropBonusBp,
  researchUnlocked, variantChanceMilli, VARIANTS, type MonsterVariant, type Profile,
} from "@emberbound/game-core";
import type { ZoneDef } from "@emberbound/shared-types";
import { zoneScenery } from "../../art/scenery";
import { session } from "../../game/session";
import { number, pct, rate } from "../format";
import { Sheet } from "../components/Common";
import { MenuBackdrop } from "../components/MenuArt";
import { NavIcon, SpriteImage } from "../components/icons";
import { bossGuide, BossTactics } from "../components/BossTell";
import { UniqueLootGuide } from "../components/UniqueEncounter";
import {
  bestiaryIndex, bestiaryMatches, encounterHint, habitatProgress, rareProgress, stageRanges, stageSources,
  type Creature, type Habitat,
} from "./bestiaryModel";
import { ForgottenCreature } from "./ForgottenCreatures";
import "../../styles/bestiary.css";

interface BestiaryProps {
  profile: Profile;
  onZone: (zoneId: string) => void;
  onGear: (zoneId: string) => void;
  onFarm: (zoneId: string) => void;
}
interface Selection { creature: Creature; habitat: Habitat }

const marks: MonsterVariant[] = ["ancient", "corrupted", "ethereal", "gilded", "albino"];
function knowledgeOf(profile: Profile, creature: Creature) {
  // A returning boss retains its shorter track even where it appears as an elite.
  return knowledge(profile, creature.id, !!creature.rare || creature.habitats.some(h => h.kind === "Boss"));
}
function Seal({ rank, variant }: { rank?: number; variant?: MonsterVariant }) {
  const index = variant ? marks.indexOf(variant) : rank ?? 0;
  return <i className={variant ? "variant-seal" : "rank-book"} aria-hidden="true" style={{ backgroundPositionX: -index * 16 }}/>;
}

function FieldNotes({ profile, creature, habitat, record }: Selection & {
  profile: Profile; record: ReturnType<typeof knowledge>;
}) {
  const { thresholds, rank, variants } = record;
  const { zone, stages } = habitat;
  const [picked, show] = useState<MonsterVariant>();
  const preview = picked ?? marks.find(v => variants[v]);
  const project = monsterResearchId(zone.id);
  const study = monsterRank(zone.id, profile.library?.levels);
  const ready = project && researchUnlocked(libraryProgress(profile), project);
  return <section className="field-notes" aria-label="Creature knowledge">
    <ol aria-label="Permanent knowledge ranks">
      {thresholds.map((n, i) => <li key={n} data-earned={rank > i} aria-label={
        "Rank " + (i + 1) + " at " + number(n) + (n === 1 ? " defeat" : " defeats") + (rank > i ? ", earned" : "")}>
        <Seal rank={i + 1}/><span>{number(n)}</span>
      </li>)}
    </ol>
    {creature.rare ? <p>Win a Unique Encounter to add one defeat. Unique creatures have no variants.</p> : <>
      <div className="variant-table">
        <div><strong>Variants · {Object.keys(variants).length}/{marks.length}</strong><span>Chance</span><span>Defeats</span></div>
        {marks.map(id => <button type="button" key={id} data-found={!!variants[id]} disabled={!variants[id]}
          aria-pressed={preview === id} onClick={() => show(id)}
          aria-label={`${VARIANTS[id].name}, ${variantChanceMilli(id, study) / 1000}% chance, defeated ${number(variants[id] ?? 0)} times`}>
          <strong><Seal variant={id}/>{VARIANTS[id].name}</strong>
          <span>{variantChanceMilli(id, study) / 1000}%</span><span>{number(variants[id] ?? 0)}</span>
        </button>)}
      </div>
      <div className="variant-preview">
        {preview && <Portrait creature={creature} habitat={habitat} variant={preview}/>}
        <p>{preview && <b>{VARIANTS[preview].name} {creature.name}<br/></b>}
          {zone.name} · {stages.length === 1 ? "Stage" : "Stages"} {stageRanges(stages)}<br/>
          One roll per creature in Push and Farm, including offline.</p>
      </div>
      {project && <div className="variant-study">
        <strong>{MONSTER_PROJECTS[project].name} · {study}/{MONSTER_PROJECTS[project].maxLevel}</strong>
        <p>{ready ? "Study at the Grand Library." : "Win a stage in " + zone.name + " to unlock this study."}
          {" "}Each rank adds 2% stage Gold and raises variant odds by 10% of the base chance.</p>
      </div>}
    </>}
  </section>;
}

function Portrait({ creature, habitat, variant }: Selection & { variant?: MonsterVariant }) {
  return <span className="creature-portrait" aria-hidden="true">
    <MenuBackdrop scene={zoneScenery(habitat.zone)} />
    <span className="entry-art"><SpriteImage name={creature.sprite} portrait variant={variant} region={habitat.zone.id}/></span>
  </span>;
}

function GalleryTile({ creature, habitat, profile, open }: Selection & { profile: Profile; open: () => void }) {
  const { zone, kind } = habitat;
  const { unlocked, first, reached } = habitatProgress(profile, habitat);
  const rare = creature.rare && rareProgress(profile, session.content, zone);
  const stage = first ? first.index + 1 : undefined;
  const mark = rare ? rare.found + "/" + rare.total : stage && "S" + stage;
  const met = rare ? rare.found > 0 : stage && reached >= stage;
  const status = !unlocked ? "Locked" : rare ? mark + " class drops discovered"
    : "First on stage " + stage + (met ? ", stage reached" : "");
  const { rank, defeats, variants } = knowledgeOf(profile, creature);
  const found = marks.filter(id => variants[id]);
  return <button type="button" className="creature-tile" data-creature={creature.id} data-kind={kind}
    aria-label={[creature.name, kind, zone.name, status, "Knowledge " + rank, number(defeats) + (defeats === 1 ? " defeat" : " defeats"),
      ...found.map(id => VARIANTS[id].name)].join(", ")} aria-haspopup="dialog" onClick={open}>
    <Portrait creature={creature} habitat={habitat} />
    <span className="creature-kind">{kind}</span>
    <span className="creature-rank"><Seal rank={rank}/>{rank}</span>
    {found.length > 0 && <span className="creature-marks">{found.slice(0, 3).map(id => <Seal key={id} variant={id}/>)}</span>}
    {found.length > 3 && <span className="creature-marks">{found.slice(3).map(id => <Seal key={id} variant={id}/>)}</span>}
    <strong>{creature.name}</strong>
    <span className="creature-caption"><span>{zone.name}</span>
      <b data-reached={!!met}>{!unlocked ? <NavIcon name="lock" />
        : <>{rare ? <NavIcon name="gear" /> : met && "✓"}{mark}</>}</b>
    </span>
  </button>;
}

const statNames = { normal: "Normal", elite: "Elite", boss: "Boss" };
function StageGuide({ profile, creature, habitat }: Selection & { profile: Profile }) {
  const { content } = session;
  const enemy = creature.enemy!;
  const { zone, stages } = habitat;
  const { reached, unlocked, cleared } = habitatProgress(profile, habitat);
  const fight = stages.find(s => s.role === "boss");
  const tactic = fight && bossGuide(content, zone.id, fight.index);
  const sources = stageSources(habitat, content);
  const bonus = normalDropBonusBp(profile.paths?.shrine, profile.library?.levels);
  const scaled = sources.find(s => s.fullChanceMs);
  const progress = !unlocked ? "Locked" : cleared ? "Region cleared" : reached ? "Reached stage " + reached : "Region open";
  return <>
    <div className="creature-profile">
      <Portrait creature={creature} habitat={habitat} />
      <div>
        <b>{enemy.damageType === "magic" ? "Magic" : "Physical"} damage</b>
        <span>{enemy.armor} Armor · {rate(enemy.attackRateMilli)} attacks</span>
        <strong>{progress}</strong>
      </div>
    </div>
    {tactic ? <BossTactics guide={tactic} /> : <p className="small">{encounterHint(enemy, habitat)}</p>}
    <section className="creature-stages" aria-label="Source stages">
      <div className="row spread"><b>Stages</b><span>Gear roll per win</span></div>
      <div className="creature-stage-track" aria-hidden="true">
        {zone.stages.map(stage => <i key={stage.index} data-present={stages.includes(stage)} data-reached={stage.index < reached} />)}
      </div>
      {sources.map(({ role, ranges, table, fullChanceMs }) => <div key={role} className="creature-source">
        <b>{statNames[role]}</b><span>{ranges}</span>
        <span>{fullChanceMs ? "Up to " : ""}{pct(Math.min(BP, table.dropChanceBp + (role === "normal" ? bonus : 0)))}</span>
      </div>)}
      <small>One roll per group.{scaled && " “Up to” rates reach full odds at " + scaled.fullChanceMs / 1000 + "s."}
        {" "}Caches and targets roll separately.</small>
    </section>
  </>;
}

function Ambush({ profile, zone }: { profile: Profile; zone: ZoneDef }) {
  const { content } = session;
  const tuning = content.snapshot.config.uniqueEncounters!;
  const { last } = rareProgress(profile, content, zone);
  return <p className="small creature-ambush">
    <strong>{pct(tuning.chanceBp)} per {tuning.intervalMs / 1000}s</strong> of combat in won normal or elite stages.
    {" "}Time carries across regions.
    {last && <b>Last encounter · {last === "victory" ? "Victory" : last === "defeat" ? "Defeat" : last === "timeout" ? "Time ran out" : "Left"}</b>}
  </p>;
}

function Details({ profile, view, close, onZone, onGear, onFarm }: BestiaryProps & { view: Selection; close: () => void }) {
  const { creature } = view;
  const [habitat, setHabitat] = useState(view.habitat);
  const [reading, study] = useState(false);
  const record = knowledgeOf(profile, creature);
  const { rank, defeats, next, thresholds } = record;
  const { zone } = habitat;
  const { unlocked, cleared, canFarm } = habitatProgress(profile, habitat);
  const requires = !unlocked && session.content.snapshot.zones.find(z => z.unlocks.includes(zone.id));
  function go(destination: (zoneId: string) => void) {
    close();
    destination(zone.id);
  }
  return <Sheet label={creature.name} className="bestiary-sheet" onClose={close} scrollKey={reading ? "notes" : "guide"}>
    <div className="row spread"><h2>{creature.name}</h2><button className="btn small" onClick={close}>Back</button></div>
    <div className="stack">
      <div className="creature-habitat">
        <strong>{habitat.kind}</strong>
        {creature.habitats.length > 1 ?
          <select aria-label="Habitat" value={zone.id}
            onChange={event => setHabitat(creature.habitats.find(h => h.zone.id === event.target.value)!)}>
            {creature.habitats.map(h => <option key={h.zone.id} value={h.zone.id}>{h.zone.name}</option>)}
          </select> : <span>{zone.name}</span>}
      </div>
      {requires && <p className="small muted">Clear {requires.name} to open {zone.name}.</p>}
      <button className="field-rank" aria-expanded={reading} onClick={() => study(!reading)}>
        <Seal rank={rank}/><strong>Knowledge {rank}/{thresholds.length}</strong>
        <span>{number(defeats)}{next && " / " + number(next)} {next === 1 ? "defeat" : "defeats"}</span>
        <i aria-hidden="true">{reading ? "▴" : "▾"}</i>
        <span className="sr-only">{reading ? "Show tactics and loot" : creature.rare ? "Show rank thresholds" : "Show rank thresholds and variant chances"}</span>
        <progress aria-label="Defeats toward next rank" value={defeats} max={next ?? defeats}/>
      </button>
      {reading ? <FieldNotes profile={profile} creature={creature} habitat={habitat} record={record}/>
        : creature.rare ? <Ambush profile={profile} zone={zone} />
        : <StageGuide profile={profile} creature={creature} habitat={habitat} />}
      <div className="creature-routes">
        <button type="button" className="btn" aria-label={"View " + zone.name} onClick={() => go(onZone)}>Region</button>
        <button type="button" className="btn" aria-label={"Gear in " + zone.name} onClick={() => go(onGear)}>Gear</button>
        {canFarm && <button type="button" className="btn gold" aria-label={"Farm " + zone.name} onClick={() => go(onFarm)}>Farm</button>}
      </div>
      {canFarm && !cleared && <p className="small muted">Farm repeats stage {zone.trailStageIndex + 1} until the first clear.</p>}
      {creature.rare && !reading && <UniqueLootGuide zone={zone} classId={profile.character.activeClassId} discoveries={profile.discoveries} browse />}
    </div>
  </Sheet>;
}

/** Only include entries the caller has revealed. The empty value always
 * restores the full index, including creatures with several habitats. */
export function RegionJump({ regions, value, label, onChange }: {
  regions: readonly { id: string; name: string }[];
  value: string;
  label: string;
  onChange: (region: string) => void;
}) {
  const choices = [{ id: "", name: "All regions" }, ...regions];
  const index = Math.max(0, choices.findIndex(option => option.id === value));
  const step = (direction: -1 | 1) => onChange(choices[(index + direction + choices.length) % choices.length]!.id);
  return <div className="region-jump">
    <button className="btn" type="button" aria-label="Previous region" disabled={!regions.length} onClick={() => step(-1)}>‹</button>
    <select aria-label={label} value={value} onChange={event => onChange(event.target.value)}>
      {choices.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}
    </select>
    <button className="btn" type="button" aria-label="Next region" disabled={!regions.length} onClick={() => step(1)}>›</button>
  </div>;
}

export function Bestiary(props: BestiaryProps) {
  const { profile } = props;
  const { content } = session;
  const { regions, creatures } = useMemo(() => bestiaryIndex(content), [content]);
  const [region, choose] = useState("");
  const [search, find] = useState("");
  const [view, inspect] = useState<Selection>();
  const gallery = useRef<HTMLElement>(null);
  const query = search.trim().toLowerCase();
  const foundByName = query && marks.some(id => id.includes(query));
  // Extend the current search vocabulary only with defeats actually recorded.
  const searchable = !foundByName ? creatures : creatures.map(c => {
    const seen = knowledgeOf(profile, c).variants;
    return { ...c, keywords: [c.keywords, ...marks.filter(id => seen[id])].join(" ") };
  });
  const entries = bestiaryMatches(searchable, region, search);
  const records = forgottenBestiary(profile);
  const discovered = [...new Map(records.map(e => [e.region.id, e.region])).values()];
  const paths = records.filter(e => (!region || e.region.id === region) &&
    [e.name, e.region.name, e.damage, e.boss ? "boss" : "hidden", ...e.trails.map(t => t.name)]
      .some(term => term.toLowerCase().includes(query)));
  const total = entries.length + paths.length;
  const open = regions.filter(z => profile.adventure.zones[z.id]?.unlocked).length + discovered.length;
  function changeRegion(id: string) {
    choose(id);
    gallery.current?.closest("main")?.scrollTo(0, 0);
  }
  return <section ref={gallery} className="bestiary" aria-label="Bestiary entries">
    <div className="creature-filters">
      <input type="search" className="text-input" aria-label="Search bestiary" placeholder="Name or variant"
        value={search} onChange={event => find(event.target.value)} />
      <div className="creature-summary" role="status">
        <b>{total} {total === 1 ? "creature" : "creatures"}</b>
        <span className="creature-legend">✓ {paths.length && !entries.length ? "Rooms cleared" : "Stage reached"}</span>
        <span>{open}/{regions.length + discovered.length} regions open</span>
      </div>
    </div>
    <RegionJump regions={[...regions,...discovered]} label="Bestiary region" value={region} onChange={changeRegion} />
    {total ?
      <div className="creature-gallery">{entries.map(entry =>
        <GalleryTile key={entry.creature.id} {...entry} profile={profile} open={() => inspect(entry)} />)}
        {paths.map(entry => <ForgottenCreature key={entry.id} entry={entry}/>)}
      </div> : <div className="stack">
        <p>No creatures match these filters.</p>
        <button className="btn" onClick={() => { find(""); choose(""); }}>Clear filters</button>
      </div>}
    {view && <Details {...props} view={view} close={() => inspect(undefined)} />}
  </section>;
}
