import { useMemo, useState } from "react";
import { session, type OfflineView } from "../../game/session";
import { Sheet } from "../components/Common";
import { ItemIcon, NavIcon, SpriteImage } from "../components/icons";
import { duration, number } from "../format";
import { returnLoot } from "../returnLoot";

function GearIcon({ id, size }: { id: string; size: number }) {
  const item = session.content.item(id);
  return <ItemIcon item={item} icon={item.icon} size={size} rarityColor={session.content.rarity(item.rarity).color} />;
}

function HuntRewards({ hunt }: { hunt: ReturnType<typeof returnLoot>["encounters"][number] }) {
  const { zoneId, wins, escapes, drops } = hunt;
  const content = session.content;
  const zone = content.zone(zoneId);
  const enemy = zone.uniqueEncounter!;
  const rows = [...drops].map(([id, count]) => ({ item: content.item(id), count }));
  const sharedClass = rows.every(r => r.item.classId === rows[0]?.item.classId) && rows[0]?.item.classId;
  const sharedRarity = rows.every(r => r.item.rarity === rows[0]?.item.rarity) && rows[0]?.item.rarity;
  return <section className="return-hunt">
    <div className="return-source">
      <SpriteImage name={enemy.sprite} portrait />
      <div><small>{zone.name}</small>
        <strong>{enemy.name} {wins ? `defeated ×${number(wins)}` : "escaped"}</strong>
      </div>
    </div>
    {!!drops.size && <>
      <small className="return-locked"><NavIcon name="lock" />
        {sharedRarity && content.rarity(sharedRarity).name + " · "}
        {sharedClass && content.classDef(sharedClass).name + " only · "}Locked on delivery
      </small>
      <ul data-testid="unique-drops" aria-label={enemy.name + " drops"}>
        {rows.map(({ item, count }) => {
          const traits = [!sharedRarity && content.rarity(item.rarity).name,
            !sharedClass && item.classId && content.classDef(item.classId).name + " only"].filter(Boolean);
          return <li key={item.id} data-item-id={item.id} data-copies={count}>
            <GearIcon id={item.id} size={40} />
            <span>{item.name}{!!traits.length && <small>{traits.join(" · ")}</small>}</span>
            <b>×{number(count)}</b>
          </li>;
        })}
      </ul>
    </>}
    {!!escapes.timeout && <div>Escaped on timeout ×{number(escapes.timeout)}</div>}
    {!!escapes.defeat && <div>Escaped after defeating you ×{number(escapes.defeat)}</div>}
    {!!escapes.left && <div>Left encounter ×{number(escapes.left)}</div>}
  </section>;
}

export function ReturnRewards({ data, featured, changes, onReview }: {
  data: OfflineView; featured?: string; changes: string; onReview: () => void;
}) {
  const { summary: s, notable, telemetry } = data;
  const content = session.content;
  const [open, setOpen] = useState(false);
  const loot = useMemo(() => returnLoot(s.uniqueResults, notable, featured), [s.uniqueResults, notable, featured]);
  const rarities = content.raritiesByOrder.filter(r => (s.gearByRarity?.[r.id] ?? 0) > 0);
  const count = number(s.itemsFound) + (s.itemsFound === 1 ? " item" : " items");
  const escapes = loot.encounters.reduce((n, { escapes: e }) => n + e.left + e.defeat + e.timeout, 0);
  const extra = loot.exclusive ? number(loot.exclusive) + " exclusive" :
    escapes ? number(escapes) + (escapes === 1 ? " escape" : " escapes") : "";
  const caption = [s.itemsFound && count, extra].filter(Boolean).join(" · ") || (s.lootHandled ? "No gear kept" : "No gear found");
  const classes = Object.entries(telemetry.masteryByClass);
  return <>
    <button className="return-more" aria-haspopup="dialog" aria-label="All rewards" aria-describedby="return-count" onClick={() => setOpen(true)}>
      <span>All rewards<small id="return-count">{caption}</small></span>
      <span className="return-preview" aria-hidden="true">
        {loot.preview.map(id => <GearIcon id={id} size={36} key={id} />)}
      </span>
      <span aria-hidden="true">›</span>
    </button>
    {open && <Sheet label="All rewards" className="return-details" onClose={() => setOpen(false)}>
      <div className="row spread"><h2>All rewards</h2><button className="btn" onClick={() => setOpen(false)}>Back</button></div>
      {!data.kept && <strong>Preview only</strong>}
      <section>
        {!!s.itemsFound && <div className="row spread"><h3>{count}</h3>
          {data.kept && <button className="btn" onClick={onReview}>Review new gear</button>}
        </div>}
        <div className="return-rarities" data-testid="offline-items">
          {rarities.length ? rarities.map(r => <span key={r.id} style={{ borderColor: r.color }}>
            {r.name} ×{number(s.gearByRarity![r.id]!)}
          </span>) : s.lootHandled ? "No gear kept" : "No gear found"}
        </div>
        {s.lootHandled && <div>{number(s.lootHandled.salvaged)} auto-salvaged · {number(s.lootHandled.merges)} merges · +{number(s.lootHandled.scrap)} Forge Scrap</div>}
      </section>
      {loot.encounters.map(hunt => <HuntRewards key={hunt.zoneId} hunt={hunt} />)}
      {!!loot.other.length && <section>
        <h3>Notable gear</h3>
        <ul>{loot.other.map(({ baseId }) => <li key={baseId}>
          <GearIcon id={baseId} size={36} />{content.item(baseId).name}
        </li>)}</ul>
      </section>}
      <section>
        <h3>Progress</h3>
        <div>{s.gold >= 0 ? "+" : ""}{number(s.gold)} Gold · +{number(s.xp)} XP</div>
        <div>Level {s.levelBefore}{s.levelBefore !== s.levelAfter && " → " + s.levelAfter} · +{number(s.mastery)} Mastery XP</div>
        {(classes.length > 1 || classes[0]?.[0] !== telemetry.classAtEnd) &&
          classes.map(([id, xp]) => <div key={id}>{content.classDef(id).name} · +{number(xp)} Mastery XP</div>)}
        <div>{content.classDef(telemetry.classAtEnd).name} rank {telemetry.masteryRankBefore}
          {telemetry.masteryRankBefore !== telemetry.masteryRankAfter && " → " + telemetry.masteryRankAfter}</div>
        {!!s.riftShards && <div>+{number(s.riftShards)} Rift Shards</div>}
      </section>
      <section>
        <h3>Adventure</h3>
        <div>{duration(s.requestedMs)} away · {duration(s.simulatedMs)} rewarded</div>
        <div>{number(s.fights)} {s.fights === 1 ? "fight" : "fights"} · {number(s.victories)} {s.victories === 1 ? "win" : "wins"} · {number(s.defeats)} {s.defeats === 1 ? "defeat" : "defeats"}</div>
        {telemetry.targets.map((segment, i) => <div key={i}>{content.zone(segment.zoneId).name} · {segment.mode} · {duration(segment.ms)}</div>)}
        {changes && <div>{changes}</div>}
      </section>
    </Sheet>}
  </>;
}
