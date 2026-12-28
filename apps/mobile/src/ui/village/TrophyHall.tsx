import { useState } from "react";
import { bossProgress, type Profile } from "@emberbound/game-core";
import { session } from "../../game/session";
import { ItemIcon, NavIcon, SpriteImage } from "../components/icons";
import { MenuBackdrop } from "../components/MenuArt";
import { MenuPages } from "../components/Common";
import { zoneScenery } from "../../art/scenery";
import { compactNumber, number, rarityColor } from "../format";

const sections = ["Bosses", "Treasures", "Records"] as const;

export function TrophyHall({ profile, onBook, onHunts }: {
  profile: Profile; onBook: () => void; onHunts: () => void;
}) {
  const { content } = session;
  const [section, select] = useState<typeof sections[number]>("Bosses");
  const [index, setIndex] = useState(0);
  const regions = content.snapshot.zones.filter(z => z.implemented && !z.hidden);
  const defeated = [...content.soloBosses.values()].flatMap(boss => {
    const p = bossProgress(profile, boss.id);
    return p && (p.highestClearedTier > 0 || p.huntCompletedDay !== undefined || p.huntCompletedWeek !== undefined)
      ? [{ boss, progress: p }] : [];
  });
  const records = defeated.flatMap(({ boss, progress }) => Object.entries(progress.riftBests ?? {})
    .map(([cls, best]) => ({ boss, cls, ...best })));
  const prizes = Object.entries(profile.discoveries ?? {}).flatMap(([id, entry]) => {
    const item = content.items.get(id);
    return entry.copies > 0 && item ? [{ item, copies: entry.copies }] : [];
  }).sort((a,b) => b.copies - a.copies || a.item.name.localeCompare(b.item.name));
  const pages = Math.ceil(prizes.length / 6);
  const page = Math.max(0, Math.min(index, pages - 1));
  return <section className="trophy-room">
    <div role="group" aria-label="Displays" className="trophy-tabs">
      {sections.map(name => <button key={name} className="btn" aria-pressed={section === name}
        onClick={() => select(name)}>{name}</button>)}
    </div>
    {section === "Bosses" && <>
      <div className="trophy-wall">
        {regions.map(zone => {
          const progress = profile.adventure.zones[zone.id];
          const boss = content.enemy(zone.stages.at(-1)!.enemies[0]!);
          return <div key={zone.id} className="trophy-mount" data-earned={!!progress?.cleared}>
            <MenuBackdrop scene={zoneScenery(zone)} />
            <span className="trophy-art" aria-hidden="true"><SpriteImage name={boss.sprite} portrait /></span>
            <div><strong>{boss.name}</strong><small>{zone.name}</small></div>
            <span>{progress?.cleared ? "✓ " + compactNumber(Math.max(1, progress.completions))
              : progress?.unlocked ? "Stage " + Math.max(1, progress.bestStage) : "Locked"}</span>
          </div>;
        })}
      </div>
      {defeated.length > 0 && <h3>Challenges</h3>}
      {defeated.map(({ boss, progress }) => <div key={boss.id} className="trophy-mount">
        <span className="trophy-art" aria-hidden="true"><SpriteImage name={boss.sprite} portrait /></span>
        <strong>{boss.name}</strong>
        <span>{content.hunts.has(boss.id) ? "✓ Won" : "Tier " + progress.highestClearedTier}</span>
      </div>)}
      <button className="btn block" onClick={onHunts}>Daily Hunts</button>
    </>}
    {section === "Treasures" && <>
      <button className="btn block village-hunt" onClick={onBook}><NavIcon name="book" /> Browse collections</button>
      <h3>Rare finds · {number(prizes.length)}</h3>
      {!prizes.length && <p className="small">Win signature gear, a Hunt prize or a rare encounter drop to display it here.</p>}
      {prizes.slice(page * 6, page * 6 + 6).map(({ item, copies }) =>
        <div className="trophy-mount" key={item.id}>
          <ItemIcon item={item} icon={item.icon} rarityColor={rarityColor(content, item.rarity)} size={40} />
          <div><strong>{item.name}</strong><small>{content.rarity(item.rarity).name}</small></div>
          <span>{compactNumber(copies)} found</span>
        </div>)}
      {pages > 1 && <MenuPages page={page} pages={pages} onChange={setIndex} noun="finds" />}
    </>}
    {section === "Records" && <>
      <div className="village-stats">
        {([["Victories", profile.stats.victories], ["Items found", profile.stats.itemsFound],
          ["Runs cleared", profile.stats.runsCompleted]] as const).map(([label, total]) =>
          <span key={label} aria-label={label + " " + number(total)}><strong>{compactNumber(total)}</strong>{label}</span>)}
      </div>
      <h3>Rift records</h3>
      <p className="small muted">Fastest clear at each class’s highest winning level.</p>
      {!records.length && <p className="small">Win a Rift Hunt to set a record.</p>}
      {records.map(({ boss, level, durationMs, cls }) => <div key={boss.id + cls} className="trophy-mount">
        <span className="trophy-art" aria-hidden="true"><SpriteImage name={boss.sprite} portrait /></span>
        <div><strong>{boss.name}</strong><small>{content.classDef(cls).name} · Lv {level}</small></div>
        <span>{(durationMs / 1000).toFixed(2)}s</span>
      </div>)}
    </>}
  </section>;
}
