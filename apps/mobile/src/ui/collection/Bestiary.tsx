import { useMemo, useState } from "react";
import { BP, normalDropBonusBp, type Profile } from "@emberbound/game-core";
import type { ZoneDef } from "@emberbound/shared-types";
import { zoneScenery } from "../../art/scenery";
import { session } from "../../game/session";
import { pct, rate } from "../format";
import { Sheet } from "../components/Common";
import { MenuBackdrop } from "../components/MenuArt";
import { NavIcon, SpriteImage } from "../components/icons";
import { bossGuide, BossTactics } from "../components/BossTell";
import { UniqueLootGuide } from "../components/UniqueEncounter";
import {
  bestiaryIndex, bestiaryMatches, encounterHint, habitatProgress, rareProgress, stageSources,
  type Creature, type Habitat,
} from "./bestiaryModel";
import "../../styles/bestiary.css";

interface BestiaryProps {
  profile: Profile;
  onZone: (zoneId: string) => void;
  onGear: (zoneId: string) => void;
  onFarm: (zoneId: string) => void;
}
interface Selection { creature: Creature; habitat: Habitat }

function Portrait({ creature, habitat }: Selection) {
  return <span className="creature-portrait" aria-hidden="true">
    <MenuBackdrop scene={zoneScenery(habitat.zone)} />
    <span className="entry-art"><SpriteImage name={creature.sprite} portrait /></span>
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
  return <button type="button" className="creature-tile" data-creature={creature.id} data-kind={kind}
    aria-label={[creature.name, kind, zone.name, status].join(", ")} aria-haspopup="dialog" onClick={open}>
    <Portrait creature={creature} habitat={habitat} />
    <span className="creature-kind">{kind}</span>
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
  const { zone } = habitat;
  const { unlocked, cleared, canFarm } = habitatProgress(profile, habitat);
  const requires = !unlocked && session.content.snapshot.zones.find(z => z.unlocks.includes(zone.id));
  function go(destination: (zoneId: string) => void) {
    close();
    destination(zone.id);
  }
  return <Sheet label={creature.name} className="bestiary-sheet" onClose={close}>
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
      {creature.rare ? <Ambush profile={profile} zone={zone} />
        : <StageGuide profile={profile} creature={creature} habitat={habitat} />}
      <div className="creature-routes">
        <button type="button" className="btn" aria-label={"View " + zone.name} onClick={() => go(onZone)}>Region</button>
        <button type="button" className="btn" aria-label={"Gear in " + zone.name} onClick={() => go(onGear)}>Gear</button>
        {canFarm && <button type="button" className="btn gold" aria-label={"Farm " + zone.name} onClick={() => go(onFarm)}>Farm</button>}
      </div>
      {canFarm && !cleared && <p className="small muted">Farm repeats stage {zone.trailStageIndex + 1} until the first clear.</p>}
      {creature.rare && <UniqueLootGuide zone={zone} classId={profile.character.activeClassId} discoveries={profile.discoveries} browse />}
    </div>
  </Sheet>;
}

export function Bestiary(props: BestiaryProps) {
  const { profile } = props;
  const { content } = session;
  const { regions, creatures } = useMemo(() => bestiaryIndex(content), [content]);
  const [region, choose] = useState("");
  const [search, find] = useState("");
  const [view, inspect] = useState<Selection>();
  const entries = bestiaryMatches(creatures, region, search);
  const open = regions.filter(z => profile.adventure.zones[z.id]?.unlocked).length;
  return <section className="bestiary" aria-label="Bestiary entries">
    <div className="creature-filters">
      <input type="search" className="text-input" aria-label="Search bestiary" placeholder="Search bestiary"
        value={search} onChange={event => find(event.target.value)} />
      <select aria-label="Bestiary region" value={region} onChange={event => choose(event.target.value)}>
        <option value="">All regions</option>
        {regions.map(z => <option key={z.id} value={z.id}>{z.name}</option>)}
      </select>
    </div>
    <div className="creature-summary" role="status">
      <b>{entries.length} {entries.length === 1 ? "creature" : "creatures"}</b>
      <span className="creature-legend">✓ Stage reached</span>
      <span>{open}/{regions.length} regions open</span>
    </div>
    {entries.length ?
      <div className="creature-gallery">{entries.map(entry =>
        <GalleryTile key={entry.creature.id} {...entry} profile={profile} open={() => inspect(entry)} />)}
      </div> : <div className="stack">
        <p>No creatures match these filters.</p>
        <button className="btn" onClick={() => { find(""); choose(""); }}>Clear filters</button>
      </div>}
    {view && <Details {...props} view={view} close={() => inspect(undefined)} />}
  </section>;
}
