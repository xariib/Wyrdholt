import { useState, type ReactNode } from "react";
import { bossProgress, canUseItem, masteryRank, riftUnlocked, TALENT_TIER_LEVELS, type Profile } from "@emberbound/game-core";
import type { ZoneDef } from "@emberbound/shared-types";
import { FORGE_V1 } from "@emberbound/game-content";
import { skillArt } from "../../art/skillArt";
import { zoneScenery } from "../../art/scenery";
import { session } from "../../game/session";
import { ItemIcon, NavIcon, RegionThumbnail, SpriteImage } from "../components/icons";
import { pct, rarityColor, rate, SLOT_LABELS } from "../format";
import { statRows } from "../gearModel";
import { COMBAT_CUES } from "./Character";
import { DetailPage, MenuPages } from "../components/Common";
import { LockedChallenge } from "../components/LockedChallenge";
import { GuideDetail, GuideFacts, GuideIcon, MasteryGlyph, type GuideFact, type GuideGlyph } from "../components/FieldGuide";
import { classScene, MenuBackdrop } from "../components/MenuArt";
import { UniqueLootGuide, uniqueGearSource } from "../components/UniqueEncounter";
import { inventoryPage } from "../inventoryModel";

const sections = ["Guide", "Classes", "Gear", "Bestiary", "Regions", "Challenges"] as const;
type Section = typeof sections[number];
const sectionIcons: Record<Section, GuideGlyph> = {
  Guide: "book", Classes: "character", Gear: "gear", Bestiary: "bestiary", Regions: "trail", Challenges: "challenges",
};

function Entry({ name, detail, art, children }: { name: string; detail: string; art?: ReactNode; children: ReactNode }) {
  return <DetailPage title={name} className="encyclopedia-entry" trigger={<>
      {art && <span className="entry-art" aria-hidden="true">{art}</span>}
      <span className="entry-heading"><b>{name}</b><small>{detail}</small></span>
    </>}>{children}</DetailPage>;
}

function ClassGuide({ classId }: { classId: string }) {
  const { content } = session;
  const cls = content.classDef(classId);
  const tree = content.talentTrees.get(classId);
  const [chapter, setChapter] = useState("Mastery");
  const branch = tree?.branches.find(b => b.name === chapter);
  const promotion = content.promotions.get(classId);
  return <>
    <div className="guide-scene guide-class-scene">
      <MenuBackdrop scene={classScene(classId)} />
      <SpriteImage name={cls.sprite} portrait />
      <p>{cls.tagline}</p>
    </div>
    <label className="row small">Read about
      <select value={chapter} onChange={event => setChapter(event.target.value)}>
        {["Mastery", ...(tree?.branches.map(b => b.name) ?? []), "Stats", "Rift Arts"].map(name => <option key={name}>{name}</option>)}
      </select>
    </label>
    {chapter === "Mastery" && <>
      <ol role="list" aria-label="Mastery techniques" className="guide-node-list guide-skill-path">
        {content.track(cls.masteryTrackId).techniques.map(technique =>
          <GuideDetail key={technique.id} title={technique.name} requirement={`Mastery ${technique.unlockRank}`}
            icon={<MasteryGlyph techniqueId={technique.id} />}>{technique.description}</GuideDetail>)}
        {promotion && <GuideDetail title={promotion.name} requirement="Trial" icon={<GuideIcon name="lock" />}>
          <GuideFacts label="Trial requirements and reward" facts={[
            { icon: "trail", label: content.zone(promotion.boss.unlockZoneId).name, caption: "Clear region" },
            { icon: "character", label: `Level ${promotion.level}`, caption: `Mastery ${promotion.mastery}` },
            { icon: "attack", label: `+${pct(promotion.attackBp)} Attack`, caption: "Win the trial" },
          ]} route />
        </GuideDetail>}
      </ol>
      <details className="guide-extra">
        <summary>Combat cues</summary>
        <p>{COMBAT_CUES[classId]}</p>
      </details>
    </>}
    {branch && <>
      <small className="muted">{branch.description}</small>
      <ol role="list" aria-label={branch.name + " skills"} className="guide-node-list guide-skill-path">
        {branch.nodes.map((node, i) => <GuideDetail key={node.id} title={node.name} requirement={`Lv ${TALENT_TIER_LEVELS[i]}`}
          icon={<img className="guide-icon pixelated" alt="" src={skillArt(node.id)} />}>{node.description}</GuideDetail>)}
      </ol>
    </>}
    {chapter === "Stats" && <>
      <GuideFacts label="Base stats" facts={[
        { icon: "health", label: String(cls.base.hp), caption: "Base HP" },
        { icon: "attack", label: String(cls.base.attack), caption: "Attack" },
        { icon: "armor", label: String(cls.base.armor), caption: "Armor" },
      ]} />
      <ul role="list" aria-label="Stat tracks" className="guide-node-list">
        {tree?.statTracks?.map(track => <GuideDetail key={track.name} title={track.name} requirement={`${track.ranks.length} ranks`}
          icon={<GuideIcon name="skill" />}>{track.ranks[0]?.description}</GuideDetail>)}
      </ul>
    </>}
    {chapter === "Rift Arts" && <ul role="list" aria-label="Rift Arts" className="guide-node-list">
      {[...content.riftArts.values()].filter(art => art.classId === classId).map(art =>
        <GuideDetail key={art.id} title={art.name} icon={<GuideIcon name="magic" />}>
          <div>{art.description}</div>
          <GuideFacts label="Shard costs by rank" facts={art.ranks.map((rank, i) => ({
            icon: "skill", label: `Rank ${i + 1}`, caption: `${rank.cost} Shards`,
          }))} />
        </GuideDetail>)}
    </ul>}
  </>;
}

const guideTopics = (offlineCapHours: number) => [
  ["Push and farm", "Adventure", "Push to clear a region and open the next one. Enter the new region manually. Farm to repeat fights for gear and XP. You keep rewards earned before a defeat.", "adventure"],
  ["Offline progress", "Time away", `Your adventure can simulate up to ${offlineCapHours} hours per return. Your current build fights automatically, including unique encounters.`, "clock"],
  ["Skills and stats", "Character", "The first combat skill you learn chooses that class’s path. The Character badge appears when a combat skill can be learned. Stat points are separate. A free tree reset refunds both for that class.", "skill"],
  ["Target rewards", "Gear collection", "Choose a signature weapon in the activity’s rewards. Eligible clears advance that item’s guarantee. Switching targets preserves your progress on each weapon.", "target"],
  ["Loadouts and salvage", "Gear", "Save equipment for each class in Build summary. Locked, equipped, queued and saved-loadout copies are protected from salvage and fusion. Exchange Forge Scrap for Gold in the Forge.", "pack"],
  ["Fusion recipes", "Forge", "Choose spare gear of the same slot and rarity. Review the Gold cost and any last-copy effects you will lose before forging. Bulk Forge keeps a copy of each effect.", "forge"],
] as const;
type GuideTopic = ReturnType<typeof guideTopics>[number][0];

function GuideTopicBody({ topic }: { topic: GuideTopic }) {
  const { content } = session;
  const facts = (label: string, rows: GuideFact[], route = false) => <GuideFacts label={label} facts={rows} route={route} />;
  switch (topic) {
    case "Push and farm":
      return <>
        {facts("Push route", [
          { icon: "push", label: "Push" }, { icon: "check", label: "Clear region" }, { icon: "trail", label: "Next region", caption: "Enter manually" },
        ], true)}
        {facts("Farm route", [
          { icon: "farm", label: "Farm" }, { icon: "adventure", label: "Repeat fights" }, { icon: "gear", label: "Gear and XP" },
        ], true)}
        <div className="guide-note"><GuideIcon name="pack" />Earned rewards are kept on defeat.</div>
      </>;
    case "Offline progress":
      return facts("Offline progress", [
        { icon: "clock", label: `Up to ${content.snapshot.config.offlineCapMs / 3_600_000} hours`, caption: "Per return" },
        { icon: "character", label: "Current build", caption: "Fights automatically" },
        { icon: "bestiary", label: "Unique encounters", caption: "Included" },
      ]);
    case "Skills and stats":
      return facts("Skill and stat rules", [
        { icon: "skill", label: "First combat skill", caption: "Chooses this class’s path" },
        { icon: "character", label: "Character badge", caption: "A skill is ready to learn" },
        { icon: "armor", label: "Stat points", caption: "Spent separately" },
        { icon: "adventure", label: "Free tree reset", caption: "Refunds both pools for this class" },
      ]);
    case "Target rewards":
      return <>
        {facts("Target reward route", [
          { icon: "target", label: "Choose signature weapon", caption: "In activity rewards" },
          { icon: "challenges", label: "Eligible clears", caption: "Fill its guarantee" },
          { icon: "attack", label: "Earn weapon", caption: "At full progress" },
        ], true)}
        <div className="guide-note"><GuideIcon name="check" />Switching targets keeps each weapon’s progress.</div>
      </>;
    case "Loadouts and salvage":
      return <>
        {facts("Loadouts and scrap", [
          { icon: "gear", label: "Class loadouts", caption: "Save in Build summary" },
          { icon: "coin", label: "Scrap → Gold", caption: "Exchange in Forge" },
        ])}
        {facts("Protected from salvage and fusion", [
          { icon: "lock", label: "Protected copies", caption: "Locked, equipped, queued or saved in a loadout" },
        ])}
      </>;
    case "Fusion recipes":
      return <>
        {facts("Fusion route", [
          { icon: "gear", label: "Spare gear", caption: "Same slot and rarity" },
          { icon: "forge", label: "Fuse" },
          { icon: "upgrade", label: "Next rarity" },
        ], true)}
        <ul role="list" aria-label="Fusion recipes by rarity" className="guide-recipe-list">
          {FORGE_V1.rarities.slice(0, -1).map((rarity, i) => {
            const recipe = FORGE_V1.recipes[rarity]!;
            const result = FORGE_V1.rarities[i + 1]!;
            const gate = FORGE_V1.gates.find(g => FORGE_V1.rarities.indexOf(g.maxRarity) >= i + 1)!;
            return <li key={rarity} className="guide-recipe">
              <b style={{ color: rarityColor(content, result) }}>{content.rarity(result).name}</b>
              <span><GuideIcon name="gear" />{recipe.count} {content.rarity(rarity).name} copies</span>
              <span><GuideIcon name="coin" />{recipe.gold.toLocaleString()} Gold</span>
              <small><GuideIcon name="lock" />Clear {content.zone(gate.zoneId).name}</small>
            </li>;
          })}
        </ul>
        <div className="guide-note"><GuideIcon name="lock" />Bulk Forge keeps one copy of each effect.</div>
        <small className="muted">Review the Gold cost and the effects you could lose before fusing.</small>
      </>;
  }
}

function RegionGuide({ zone, progress }: { zone: ZoneDef; progress: Profile["adventure"]["zones"][string] | undefined }) {
  const { content } = session;
  const total = zone.stages.length;
  const best = Math.min(progress?.bestStage ?? 0, total);
  const state = progress?.cleared ? "Cleared" : progress?.unlocked ? "Open" : "Locked";
  return <>
    <div className="guide-scene guide-region-scene">
      <MenuBackdrop scene={zoneScenery(zone)} />
      <span className="guide-region-state"><GuideIcon name={state === "Cleared" ? "check" : state === "Locked" ? "lock" : "trail"} />{state}</span>
      <p>{zone.description}</p>
    </div>
    <div className="guide-trail">
      <div className="guide-trail-label"><b>Furthest stage reached</b><span>{best} / {total}</span></div>
      <progress aria-label="Furthest stage reached" value={best} max={total} />
      <div className="guide-trail-marks" aria-hidden="true">
        {zone.stages.map(stage => <span key={stage.index} data-reached={stage.index < best} data-role={stage.role} />)}
      </div>
    </div>
    <ol role="list" aria-label="Region milestones" className="guide-milestones">
      {zone.stages.filter(stage => stage.role !== "normal").map(stage => <li key={stage.index}>
        <GuideIcon name={stage.role === "boss" ? "challenges" : "bestiary"} />
        <small>Stage {stage.index + 1} · {stage.role === "boss" ? "Boss" : "Elite"}</small>
        <b>{stage.enemies.map(id => content.enemy(id).name).join(", ")}</b>
      </li>)}
    </ol>
    <GuideFacts label="Region finds" facts={[
      { icon: "gear", label: content.rarity(content.lootTable(zone.lootTableId).maxRarity).name, caption: "Highest normal drop" },
      ...(zone.uniqueEncounter ? [{ icon: "bestiary" as const, label: zone.uniqueEncounter.name, caption: "Unique enemy" }] : []),
    ]} />
  </>;
}

export function EncyclopediaScreen({ profile, onBack, onFarm }: { profile: Profile; onBack: () => void; onFarm: (zoneId: string) => void }) {
  const classId = profile.character.activeClassId;
  const [section, setSection] = useState<Section>("Classes");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [gearClass, setGearClass] = useState(classId);
  const content = session.content;
  const zones = content.snapshot.zones.filter(zone => zone.implemented && !zone.hidden);
  const offlineCapHours = content.snapshot.config.offlineCapMs / 3_600_000;
  const query = search.trim().toLowerCase();
  const matches = (...parts: string[]) => parts.some(part => part.toLowerCase().includes(query));
  let entries: ReactNode[];

  switch (section) {
    case "Guide": {
      entries = guideTopics(offlineCapHours).filter(([title, detail, body]) => matches(title, detail, body))
        .map(([title, detail, , icon]) => <Entry key={title} name={title} detail={detail} art={<GuideIcon name={icon} />}>
          <GuideTopicBody topic={title} />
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
      entries = content.snapshot.items.flatMap(item => {
        if (item.uniqueEncounterId && !item.uniqueZoneId) return [];
        if (!canUseItem(item, gearClass)) return [];
        const rarity = content.rarity(item.rarity);
        const slot = SLOT_LABELS[item.slot] ?? item.slot;
        const className = item.classId ? content.classDef(item.classId).name : "";
        const source = item.uniqueEncounterId ? uniqueGearSource(item.uniqueEncounterId) : undefined;
        const hunt = item.huntId ? content.hunts.get(item.huntId) : undefined;
        const target = item.signature;
        const origin = item.promotionBase ? `Forge promotion from ${content.item(item.promotionBase).name}.`
          : source ? `Exclusive gear from ${source.uniqueEncounter!.name} in ${source.name}.`
          : target && content.zones.has(target.source) ? `${content.zone(target.source).name} · Elite 15 and the zone boss.`
          : target ? `${content.soloBosses.get(target.source)?.name} · Tier ${target.minTier} or higher.`
          : hunt ? `${hunt.rift ? "Rift Hunt" : "Weekly Hunt"} reward from ${hunt.boss.name}.`
          : `Minimum encounter level ${item.minEncounterLevel}.`;
        if (!matches(item.name, className, rarity.name, slot, origin, item.effect?.name ?? "", item.effect?.description ?? "", ...item.tags)) return [];
        return <Entry key={item.id} name={item.name} detail={`${rarity.name} · ${slot}${className ? ` · ${className} only` : ""}`} art={<ItemIcon item={item} icon={item.icon} rarityColor={rarityColor(content, item.rarity)} size={34} />}>
          <div className="chips">{statRows(null, item, { pct, rate }).map(stat => <span className="tag" key={stat.key}>{stat.format(stat.candidate)} {stat.label}</span>)}</div>
          {item.effect && <p><b>{item.effect.name}</b> · {item.effect.description}</p>}
          <p className="small muted">{origin}</p>
          {item.minFindLevel && <p className="small">Can drop or be forged from character level {item.minFindLevel}.</p>}
        </Entry>;
      });
      break;
    case "Bestiary":
      entries = zones.flatMap(zone => {
        const def = zone.uniqueEncounter;
        if (!def || !matches(def.name, "unique encounter", zone.name, def.description,
          ...content.uniqueRewardPool(zone.id, classId).map(id => content.item(id).name))) return [];
        return <Entry key={def.id} name={def.name} detail={`Unique encounter · ${zone.name}`} art={<SpriteImage name={def.sprite} portrait />}>
          <UniqueLootGuide zone={zone} classId={classId} discoveries={profile.discoveries} browse />
          {profile.adventure.zones[zone.id]?.unlocked &&
            <button type="button" className="btn small" onClick={() => onFarm(zone.id)}>Farm {zone.name}</button>}
        </Entry>;
      }).concat(content.snapshot.enemies.flatMap(enemy => {
        const habitats = zones.filter(zone => zone.stages.some(stage => stage.enemies.includes(enemy.id))).map(zone => zone.name);
        if (habitats.length === 0 || !matches(enemy.name, enemy.damageType, ...habitats)) return [];
        return <Entry key={enemy.id} name={enemy.name} detail={habitats.join(" · ")} art={<SpriteImage name={enemy.sprite} portrait />}>
          <GuideFacts label="Enemy combat stats" facts={[
          { icon: enemy.damageType === "magic" ? "magic" : "attack", label: enemy.damageType === "magic" ? "Magic" : "Physical", caption: "Damage" },
          { icon: "armor", label: String(enemy.armor), caption: "Armor" },
          { icon: "clock", label: rate(enemy.attackRateMilli), caption: "Attack rate" },
        ]} />
        </Entry>;
      }));
      break;
    case "Regions":
      entries = zones.filter(zone => matches(zone.name, zone.description)).map(zone => <Entry key={zone.id} name={zone.name} detail={`${zone.stages.length} stages`} art={<RegionThumbnail zone={zone} />}>
        <RegionGuide zone={zone} progress={profile.adventure.zones[zone.id]} />
      </Entry>);
      break;
    case "Challenges":
      entries = [...content.soloBosses.values()].flatMap(boss => {
        const region = content.zone(boss.unlockZoneId).name;
        const season = content.seasons.get(boss.id);
        const promotion = [...content.promotions.values()].find(path => path.boss.id === boss.id);
        const hunt = content.hunts.get(boss.id);
        const type = hunt?.rift ? "Rift Hunt" : hunt ? "Weekly Hunt" : season ? season.name : promotion ? "Promotion trial" : "Solo Boss";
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
          <GuideFacts label="Entry requirements" facts={[
            { icon: "trail", label: region, caption: hunt?.rift ? "Defeat the stage 5 elite" : "Clear region" },
            ...(promotion ? [{ icon: "character" as const, label: `${content.classDef(promotion.classId).name} · Lv ${promotion.level}`, caption: `Mastery ${promotion.mastery}` }] : []),
          ]} />
          {season && <GuideFacts label="Season" facts={[
            { icon: "challenges", label: season.rule.name, caption: "Season rule" },
            { icon: "gear", label: season.relicName, caption: "Relic" },
          ]} />}
          {hunt && <>
            <GuideFacts label="Hunt schedule and gear" facts={[
              { icon: "clock", label: hunt.rift ? `${hunt.rift.half === 0 ? "Monday" : "Thursday"} · 00:00 UTC` : "Once per UTC week",
                caption: hunt.rift ? "Opens" : "Rewarded win" },
              { icon: "gear", label: content.item(hunt.rewards[classId]!).name, caption: "Gear on one win" },
            ]} />
            <GuideFacts label="Other hunt rewards" facts={hunt.rift
              ? [{ icon: "magic", label: `${hunt.rift.shards} Rift Shards` }]
              : [
                { icon: "character", label: `${hunt.xp.toLocaleString()} XP` },
                { icon: "challenges", label: `${hunt.mastery.toLocaleString()} Mastery XP` },
                { icon: "coin", label: `${hunt.gold.toLocaleString()} Gold` },
                { icon: "skill", label: "Skill point", caption: "First weekly Hunt win for this class" },
              ]} />
          </>}
        </Entry>;
      });
      break;
  }

  const pagination = inventoryPage(entries, page, 4);
  return <main className="screen encyclopedia-screen" aria-labelledby="encyclopedia-title">
    <div className="row spread encyclopedia-title">
      <MenuBackdrop scene="archive" />
      <span className="row"><NavIcon name="book" /><h2 id="encyclopedia-title">Encyclopedia</h2></span>
      <button className="btn small" onClick={onBack}>Back to menu</button>
    </div>
    <div className="encyclopedia-filters" role="group" aria-label="Encyclopedia categories">
      {sections.map(category => <button key={category} className="btn" aria-pressed={category === section} onClick={() => { setSection(category); setSearch(""); setPage(0); }}><GuideIcon name={sectionIcons[category]} />{category}</button>)}
    </div>
    {section === "Gear" && <label className="row small">Gear for
      <select aria-label="Gear class" value={gearClass} onChange={event => { setGearClass(event.target.value); setPage(0); }}>
        {content.snapshot.classes.filter(c => c.implemented && c.tier === 1).map(c =>
          <option value={c.id} key={c.id}>{c.name}{c.id === classId ? " (active)" : ""}</option>)}
      </select>
    </label>}
    <label className="stack small">Search {section.toLowerCase()}
      <input type="search" className="text-input" value={search} onChange={event => { setSearch(event.target.value); setPage(0); }} />
    </label>
    <p className="small muted menu-result-count">{entries.length} entries</p>
    <MenuPages page={pagination.page} pages={pagination.pages} onChange={setPage} noun="entries" />
    <div className="stack" key={`${section}-${search}-${page}`} aria-label={`${section} entries`}>{entries.length ? pagination.rows : <p className="small muted">No entries match your search.</p>}</div>
  </main>;
}
