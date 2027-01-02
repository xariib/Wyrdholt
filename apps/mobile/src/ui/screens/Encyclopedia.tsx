import { RewardTarget } from "../components/RewardTarget";
import { GearBook } from "../collection/GearBook";
import { Bestiary } from "../collection/Bestiary";
import { Runewords } from "../collection/Runewords";
import { useId, useRef, useState, type ReactNode } from "react";
import type { TalentTreeDef } from "@emberbound/shared-types";
import { bossProgress, forgeGoldCost, masteryRank, previewShrineMastery, riftUnlocked, TALENT_TIER_LEVELS, type Profile } from "@emberbound/game-core";
import { FORGE_V1 } from "@emberbound/game-content";
import { session } from "../../game/session";
import { RegionThumbnail, SpriteImage } from "../components/icons";
import { pct } from "../format";
import { COMBAT_CUES, TechniqueList } from "./Character";
import { DetailPage, MenuPages } from "../components/Common";
import { LockedChallenge } from "../components/LockedChallenge";
import { MenuBackdrop, SheetBack } from "../components/MenuArt";
import { Treasure } from "../components/FieldMissionBoard";
import { inventoryPage } from "../inventoryModel";
import { skillArt } from "../../art/skillArt";

const sections = ["Guide", "Classes", "Gear", "Bestiary", "Regions", "Challenges", "Runewords"] as const;
type Section = typeof sections[number];
const guideIcons = {
  "Push and farm": "compass", "Offline progress": "lantern", "Skills and stats": "mana",
  "Target rewards": "track", "Equipment sets": "blade", "Loadouts and salvage": "chest",
  "Party and raids": "seal", "Fusion recipes": "hammer",
} as const;

function Entry({ name, detail, art, children }: { name: string; detail: string; art?: ReactNode; children: ReactNode }) {
  return <DetailPage title={name} className="encyclopedia-entry" trigger={<>
      {art && <span className="entry-art" aria-hidden="true">{art}</span>}
      <span className="entry-heading"><b>{name}</b><small>{detail}</small></span>
    </>}>{children}</DetailPage>;
}

function CombatPathGuide({ branch }: { branch: TalentTreeDef["branches"][number] }) {
  const [index, setIndex] = useState(0);
  const detailId = useId();
  const selected = branch.nodes[index];
  if (!selected) return null;
  return <>
    <p className="small muted">{branch.description}</p>
    <div className="guide-skills" role="group" aria-label={branch.name + " skills"}>
      {branch.nodes.map((node, i) => <button key={node.id} type="button" className="btn"
        aria-label={node.name + ", level " + TALENT_TIER_LEVELS[i]} aria-pressed={i === index}
        aria-controls={detailId} onClick={() => setIndex(i)}>
        <img className="pixelated" src={skillArt(node.id)} alt="" width="30" height="30" />
        <span><small>Lv {TALENT_TIER_LEVELS[i]}</small><strong>{node.name}</strong></span>
      </button>)}
    </div>
    <div className="guide-skill-effect" id={detailId} aria-live="polite">
      <strong>{selected.name}</strong>
      <p className="small">{selected.description}</p>
    </div>
  </>;
}

function ClassGuide({ classId }: { classId: string }) {
  const { content } = session;
  const cls = content.classDef(classId);
  const tree = content.talentTrees.get(classId);
  const [chapter, setChapter] = useState("Mastery");
  const branch = tree?.branches.find(b => b.name === chapter);
  const promotion = content.promotions.get(classId);
  return <>
    <label className="row small guide-chapter">Read about
      <select value={chapter} onChange={event => setChapter(event.target.value)}>
        {["Mastery", ...(tree?.branches.map(b => b.name) ?? []), "Stats", "Rift Arts"].map(name => <option key={name}>{name}</option>)}
      </select>
    </label>
    {chapter === "Mastery" && <>
      <TechniqueList classId={cls.id} rank={content.track(cls.masteryTrackId).maxRank} nextId={null} />
      <details className="guide-note"><summary>Combat cues</summary><p className="small muted">{COMBAT_CUES[classId]}</p></details>
      {promotion && <details className="guide-note"><summary>{promotion.name} · +{pct(promotion.attackBp)} Attack</summary>
        <p className="small">Clear {content.zone(promotion.boss.unlockZoneId).name} · Lv {promotion.level} · Mastery {promotion.mastery} · Win the trial</p></details>}
    </>}
    {branch && <CombatPathGuide key={branch.name} branch={branch} />}
    {chapter === "Stats" && <><p>{cls.base.hp} base HP · {cls.base.attack} Attack · {cls.base.armor} Armor</p>
      {tree?.statTracks?.map(t => <details className="guide-note" key={t.name}>
        <summary>{t.name} · {t.ranks.length} ranks</summary><p className="small">{t.ranks[0]?.description}</p>
      </details>)}</>}
    {chapter === "Rift Arts" && [...content.riftArts.values()].filter(a => a.classId === classId).map(a =>
      <p key={a.id}><b>{a.name}</b> · {a.description}<br /><small>{a.ranks.map(r => r.cost).join(" / ")} Shards per rank</small></p>)}
  </>;
}

export function EncyclopediaScreen({ profile, onBack, onFarm, region, collection }: { collection?: boolean; region?:string; profile: Profile; onBack: () => void; onFarm: (zoneId: string) => void }) {
  const classId = profile.character.activeClassId;
  const [section, setSection] = useState<Section>(region !== undefined ? "Regions" : collection ? "Gear" : "Classes");
  const [search, setSearch] = useState(region??"");
  const [page, setPage] = useState(0);
  const [gearRegion, filterRegion] = useState("");
  const screen = useRef<HTMLElement>(null);
  function browse(category: Section, zoneId = "") {
    // The pinned categories can be reached from the last page of a long gallery.
    // A new chapter should always open at its first result and search controls.
    screen.current?.scrollTo(0, 0);
    filterRegion(category === "Gear" ? zoneId : "");
    setSection(category);
    setSearch(category === "Regions" && zoneId ? session.content.zone(zoneId).name : "");
    setPage(0);
  }
  const content = session.content;
  const zones = content.snapshot.zones.filter(zone => zone.implemented && !zone.hidden);
  const query = search.trim().toLowerCase();
  const matches = (...parts: string[]) => parts.some(part => part.toLowerCase().includes(query));
  let entries: ReactNode[];

  switch (section) {
    case "Guide": {
      const topics = [
        ["Push and farm", "Adventure", "Push to clear a region and open the next one. Enter the new region manually. Farm for gear and XP. HP carries over and recovers after wins. Defeat keeps earned rewards."],
        ["Offline progress", "Time away", `Your adventure can simulate up to ${content.snapshot.config.offlineCapMs / 3_600_000} hours per return. Your current build fights automatically, including unique encounters.`],
        ["Skills and stats", "Character", "Open Skill tree to learn a combat skill. Your first choice sets your path. Spend stat points separately in Stat tree. A free reset can keep your stat ranks or refund both trees."],
        ["Target rewards", "Gear collection", "Tap a target in Regions or Challenges to choose a weapon and see how many eligible rolls guarantee it. Each weapon keeps its progress when you switch targets."],
        ["Equipment sets", "Gear", "Two matching pieces awaken their traits. Four unlock another bonus. Six add a bonus and a full-set talent. Tap a set in Build → Effects for its rules."],
        ["Loadouts and salvage", "Gear", "Build → Loadouts saves three builds per class with gear, skills, stat ranks and Rift Art. Salvage and fusion protect locked, equipped, queued and saved copies. Trade Forge Scrap for Gold in the Forge."],
        ["Party and raids", "Clan", "Online progress is separate. Clear Greenfields online, then choose two friends or clanmates who share their builds. For raids, join the same clan and stay in the raid lobby. Everyone must ready up again for each attempt."],
        ["Fusion recipes", "Forge", "Choose spare gear of the same slot and rarity. Review the Gold cost and any last-copy effects you will lose before forging. Bulk Forge keeps a copy of each effect."],
      ] as const;
      entries = topics.filter(row => matches(...row)).map(([title, detail, body]) =>
        <Entry key={title} name={title} detail={detail} art={<Treasure token={guideIcons[title]} />}>
          <p>{body}</p>
          {title === "Fusion recipes" && FORGE_V1.rarities.slice(0, -1).map((rarity, i) => {
            const recipe = FORGE_V1.recipes[rarity]!;
            const gate = FORGE_V1.gates.find(g => FORGE_V1.rarities.indexOf(g.maxRarity) >= i + 1)!;
            return <p className="small" key={rarity}><b>{content.rarity(FORGE_V1.rarities[i + 1]!).name}</b> · {recipe.count} {content.rarity(rarity).name} copies · {forgeGoldCost(profile, recipe.gold).toLocaleString()} Gold · Clear {content.zone(gate.zoneId).name}</p>;
          })}
        </Entry>);
      break;
    }
    case "Classes":
      entries = content.snapshot.classes.filter(cls => cls.implemented && cls.tier === 1).flatMap(cls => {
        const track = content.track(cls.masteryTrackId);
        const promotion = content.promotions.get(cls.id);
        const branches = content.talentTrees.get(cls.id)?.branches ?? [];
        const arts = [...content.riftArts.values()].filter(art => art.classId === cls.id);
        if (!matches(cls.name, cls.tagline, ...cls.identity, promotion?.name ?? "", ...track.techniques.map(technique => technique.name),
          ...branches.flatMap(b => [b.name, ...b.nodes.map(n => n.name)]), ...arts.map(a => a.name))) return [];
        return <Entry key={cls.id} name={cls.name} detail={cls.identity.join(" · ")} art={<SpriteImage name={cls.sprite} portrait />}>
          <ClassGuide classId={cls.id} />
        </Entry>;
      });
      break;
    case "Gear":
    case "Runewords":
    case "Bestiary":
      entries = [];
      break;
    case "Regions":
      entries = zones.filter(zone => matches(zone.name, zone.description)).map(zone => <Entry key={zone.id} name={zone.name} detail={`${zone.stages.length} stages · ${profile.adventure.zones[zone.id]?.unlocked ? "Open" : "Locked"}`} art={<RegionThumbnail zone={zone} />}>
        <p>{zone.description}</p>
        <div className="row">
          <button className="btn" onClick={() => browse("Gear", zone.id)}>Browse drops</button>
          {profile.adventure.zones[zone.id]?.unlocked &&
            <button className="btn" onClick={() => onFarm(zone.id)}>Farm {zone.name}</button>}
        </div>
        <RewardTarget profile={profile} source={zone.id} />
        {zone.uniqueEncounter && <p className="small">Unique enemy · {zone.uniqueEncounter.name}</p>}
        <p className="small muted">Normal encounters can drop up to {content.rarity(content.lootTable(zone.lootTableId).maxRarity).name} gear.</p>
        {zone.stages.filter(stage => stage.role !== "normal").map(stage => <div className="row spread small" key={stage.index}>
          <b>Stage {stage.index + 1} · {stage.role === "boss" ? "Boss" : "Elite"}</b>
          <span>{stage.enemies.map(id => content.enemy(id).name).join(", ")}</span>
        </div>)}
      </Entry>);
      break;
    case "Challenges":
      entries = [...content.soloBosses.values()].flatMap(boss => {
        const region = content.zone(boss.unlockZoneId).name;
        const season = content.seasons.get(boss.id);
        const promotion = [...content.promotions.values()].find(path => path.boss.id === boss.id);
        const hunt = content.hunts.get(boss.id);
        const mastery = hunt && previewShrineMastery(profile, classId, hunt.mastery).toLocaleString();
        const type = hunt?.rift ? "Rift Hunt" : hunt ? "Daily Hunt" : season ? season.name : promotion ? "Promotion trial" : "Solo Boss";
        const at = Math.max(Date.now(), profile.clock.lastSettledWallMs);
        let requirement = "";
        if (hunt?.rift ? !riftUnlocked(profile) : !profile.adventure.zones[boss.unlockZoneId]?.cleared) {
          requirement = hunt?.rift ? "Defeat the Greenfields stage 5 elite." : `Clear ${region}.`;
        }
        if (promotion && !bossProgress(profile, boss.id)?.highestClearedTier && (profile.character.level < promotion.level
          || masteryRank(content, promotion.classId, profile.character.masteryXp[promotion.classId] ?? 0) < promotion.mastery
          || (profile.pending?.activeClassId ?? classId) !== promotion.classId)) {
          requirement += ` Use ${content.classDef(promotion.classId).name} at Mastery ${promotion.mastery} and character level ${promotion.level}.`;
        }
        if (season && (at < season.startMs || at >= season.endMs)) requirement += at < season.startMs
          ? ` Opens ${new Date(season.startMs).toISOString().slice(0, 10)} UTC.` : " This season has ended.";
        if (requirement) return matches(boss.name, type, requirement)
          ? [<LockedChallenge key={boss.id} title={boss.name} requirement={requirement.trim()} />] : [];
        if (!matches(boss.name, region, type, season?.rule.name ?? "")) return [];
        return <Entry key={boss.id} name={boss.name} detail={hunt ? type : boss.endless ? `${type} · Endless tiers` : `${type} · ${boss.tiers.length} ${boss.tiers.length === 1 ? "tier" : "tiers"}`} art={<SpriteImage name={boss.sprite} portrait />}>
          <p>{hunt?.rift ? "Opens after the Greenfields stage 5 elite." : `Entry requires a ${region} clear.`}</p>
          {promotion && <p className="small muted">Requires {content.classDef(promotion.classId).name} Mastery {promotion.mastery} and Character Level {promotion.level}.</p>}
          {season && <p className="small muted">{season.rule.name} · Relic {season.relicName}</p>}
          {hunt && <p className="small muted">{hunt.rift
            ? `Rotates at 00:00 UTC. One win awards ${hunt.xp.toLocaleString()} XP, ${mastery} Mastery XP, ${hunt.rift.shards} Rift Shards and ${content.item(hunt.rewards[classId]!).name}.`
            : `Win once per UTC day for ${content.item(hunt.rewards[classId]!).name}, ${hunt.xp.toLocaleString()} XP, ${mastery} Mastery XP and ${hunt.gold.toLocaleString()} Gold. Your first daily Hunt win with each class also earns a skill point.`}</p>}
        </Entry>;
      });
      break;
  }

  const pagination = inventoryPage(entries, page, 4);
  return <main ref={screen} className="screen encyclopedia-screen" aria-labelledby="encyclopedia-title">
    <div className="guide-index">
      <div className="row encyclopedia-title">
        <MenuBackdrop scene="archive" />
        <SheetBack label={collection ? "Back to village" : "Back to menu"} onBack={onBack} />
        <h2 id="encyclopedia-title">{collection ? "Collection" : "Encyclopedia"}</h2>
      </div>
      <div className="encyclopedia-filters" role="group" aria-label="Encyclopedia categories">
        {sections.map(category => <button key={category} className="btn" aria-pressed={category === section} onClick={() => browse(category)}>{category}</button>)}
      </div>
    </div>
    {section === "Gear" ? <GearBook profile={profile} initialRegion={gearRegion} onFarm={onFarm} />
      : section === "Runewords" ? <Runewords profile={profile}/>
      : section === "Bestiary" ? <Bestiary profile={profile} onFarm={onFarm}
          onZone={id => browse("Regions", id)} onGear={id => browse("Gear", id)} />
      : <>
    <div className="row guide-search">
      <input type="search" className="text-input" aria-label={`Search ${section.toLowerCase()}`}
        placeholder={`Search ${section.toLowerCase()}`} value={search} onChange={event => { setSearch(event.target.value); setPage(0); }} />
      <span role="status" className="sr-only">{entries.length} entries</span>
    </div>
    <MenuPages page={pagination.page} pages={pagination.pages} onChange={setPage} noun="entries" />
    <div className="stack" key={`${section}-${search}-${page}`} aria-label={`${section} entries`}>{entries.length ? pagination.rows : <p className="small muted">No entries match your search.</p>}</div>
    </>}
  </main>;
}
