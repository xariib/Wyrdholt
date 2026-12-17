import { useEffect, useState } from "react";
import { SLOT_ORDER, type ClanBuild, type ClanMember } from "@emberbound/shared-types";
import { gearSkin, isHeroClass, type HeroAppearance } from "../../art/gearSkins";
import { session } from "../../game/session";
import { authorityRequest, type OnlineAccount } from "../../platform/onlineAccount";
import { number, pct, rate, SLOT_LABELS } from "../format";
import { EquippedSprite } from "./icons";
import { ItemHeading, ItemProperties } from "./ItemInspection";

export interface ClanContext {
  id: string;
  account: OnlineAccount;
  busy?: boolean;
  remove?: (id: string) => Promise<{ ok: boolean; error?: string }>;
}

export function MemberBuild({ clan, hero, removeId }: { clan: ClanContext; hero: ClanMember; removeId?: string }) {
  const { account, id } = clan;
  const [build, setBuild] = useState<ClanBuild>();
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ id, member: hero.buildKey ?? "" });
    void authorityRequest<{ build: ClanBuild }>(account, "guilds/build?" + params)
      .then(data => { if (active) setBuild(data.build); })
      .catch(e => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [account, id, hero.buildKey]);
  return <>
    {build ? <BuildSummary build={build} /> : !error && <p role="status">Loading build…</p>}
    {error && <p role="alert">{error}</p>}
    {removeId && clan.remove && (confirm ? <>
      <p>Remove {hero.name} from the clan? They’ll need a new invitation to return.</p>
      <div className="row">
        <button className="btn" disabled={clan.busy} onClick={() => setConfirm(false)}>Cancel</button>
        <button className="btn danger" disabled={clan.busy} onClick={async () => {
          const result = await clan.remove!(removeId);
          if (!result.ok) setError(result.error ?? "Could not remove this member.");
        }}>Confirm removal</button>
      </div>
    </> : <button className="btn block" onClick={() => setConfirm(true)}>Remove member</button>)}
  </>;
}

function BuildSummary({ build }: { build: ClanBuild }) {
  const [tab, setTab] = useState<"Equipment" | "Skills">("Equipment");
  const { classId, equipment, stats, talentIds, riftArt } = build;
  const content = session.content;
  if (!isHeroClass(classId)) return <p>Update the game to see this class.</p>;
  const slots: HeroAppearance["slots"] = {};
  const sets = new Map<string, number>();
  const gear = SLOT_ORDER.map(slot => {
    const item = content.items.get(equipment[slot] ?? "");
    if (item) slots[slot] = gearSkin(item, classId);
    if (item?.gearSetId) sets.set(item.gearSetId, (sets.get(item.gearSetId) ?? 0) + 1);
    return { slot, item };
  });
  const appearance = { classId, slots, key: classId + ":" + SLOT_ORDER.map(slot => slots[slot]?.id ?? "-").join("|") };
  const talents = new Set(talentIds);
  const tree = content.talentTrees.get(classId);
  const path = tree?.branches.find(branch => branch.nodes.some(node => talents.has(node.id)));
  const training = tree?.statTracks?.flatMap(track => {
    const count = track.ranks.filter(node => talents.has(node.id)).length;
    return count ? [track.name + " +" + count] : [];
  });
  return <>
    <div className="clan-build">
      <EquippedSprite name={classId} portrait={false} appearance={appearance} />
      <div>
        <strong>Lv {build.level} {content.classDef(classId).name} · M{build.masteryRank}</strong>
        <p>{number(stats.hp)} HP · {stats.attack} ATK · {stats.armor} Armor</p>
        <p>{rate(stats.attackRateMilli)} · {pct(stats.critBp)} Crit</p>
        <b className="gold">{path?.name ?? "No skill path"}</b>
      </div>
    </div>
    <div className="world-segments" role="group" aria-label="Build">
      {(["Equipment", "Skills"] as const).map(value => <button key={value} className="btn"
        aria-pressed={tab === value} onClick={() => setTab(value)}>{value}</button>)}
    </div>
    {tab === "Equipment" ? <div className="clan-equipment">
      {gear.map(({ slot, item }) => item ? <details key={slot}>
        <summary><ItemHeading item={item} /></summary>
        <ItemProperties item={item} setCount={sets.get(item.gearSetId ?? "") ?? 0} />
      </details> : <p key={slot} className="small muted">{SLOT_LABELS[slot]} · Empty</p>)}
    </div> : <>
      <h3>Stat training</h3>
      <p className="small">{training?.join(" · ") || "No stat points spent"}</p>
      {build.promoted && <b>Promoted</b>}
      {!!build.artifactAttackBp && <p>Ashen Crown · +{pct(build.artifactAttackBp)} Attack</p>}
      <p className="small">{riftArt ? content.riftArts.get(riftArt.id)?.name + " · Rank " + riftArt.rank : "No Rift Art equipped"}</p>
      {path?.nodes.filter(node => talents.has(node.id)).map(node => <details className="world-settings" key={node.id}>
        <summary>{node.name}</summary><p className="small">{node.description}</p>
      </details>)}
    </>}
  </>;
}
