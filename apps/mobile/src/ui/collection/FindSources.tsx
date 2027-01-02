import { useMemo, useRef, useState } from "react";
import {
  activeBossAttempt, bossProgress, collectionForge, collectionSource, dailyHuntsAt, firstZoneSignature, masteryRank,
  ordinarySources, riftUnlocked, riftWindowAt, seasonTierOpenAt, selectedTarget, targetOdds,
  type Profile, type StageChance,
} from "@emberbound/game-core";
import type { HuntDef, ItemDef } from "@emberbound/shared-types";
import { session } from "../../game/session";
import { RegionThumbnail, SpriteImage } from "../components/icons";
import { uniqueHunt } from "./uniqueHunt";
import { number, pct, SLOT_LABELS } from "../format";
import { useChallengeClock } from "../useChallengeClock";
import "../../styles/find-sources.css";

type Props = { item: ItemDef; profile: Profile };

function percentage(numerator: number, denominator: number) {
  const exact = 100 * numerator / denominator;
  const shown = Number(exact.toPrecision(3));
  return (Math.abs(shown - exact) > 1e-10 ? "≈" : "") + shown + "%";
}

function stages(numbers: number[]) {
  const intervals: string[] = [];
  for (let i = 0; i < numbers.length; i++) {
    const first = numbers[i]!;
    while (numbers[i + 1] === numbers[i]! + 1) i++;
    intervals.push(first === numbers[i] ? String(first) : first + "–" + numbers[i]);
  }
  return intervals.join(", ");
}

function date(ms: number) {
  return new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

function rate(chance: StageChance) {
  return (chance.timed ? "Up to " : "") + percentage(chance.numerator, chance.denominator);
}

function StageRow({ chance, first }: { chance: StageChance; first: boolean }) {
  const roll = chance.kind === "cache" ? first ? "First clear cache" : "Repeat cache"
    : ({ normal: "Stage", elite: "Elite", boss: "Boss" } as const)[chance.kind] + " " + stages(chance.stages);
  return <li>
    <span>{roll}</span><b>{rate(chance)}</b>
    <small>{chance.gateBp < 10_000 && `${pct(chance.gateBp)} cache × `}
      {chance.dropBp < 10_000 && `${pct(chance.dropBp)} drop × `}
      {percentage(chance.weight, chance.totalWeight)} rarity ÷ {chance.poolSize} items</small>
  </li>;
}

function AdventureOdds({ item, profile }: Props) {
  const { content } = session;
  const level = Math.max(profile.character.level, item.minFindLevel ?? 1);
  const progress = Object.values(profile.adventure.zones)
    .map(z => [z.cleared, z.unlocked, z.milestone].join("/")).join("|");
  const regions = useMemo(() => ordinarySources(content, item, {
    ...profile, character: { ...profile.character, level },
  }), [profile, item, content, level, profile.character.activeClassId, progress]);
  const full = content.snapshot.config.lootFullChanceMs;
  return <>
    {level > profile.character.level && <p>Drop preview at character level {level}.</p>}
    {regions.some(r => r.chances.some(c => c.timed)) && <p>
      Per win. Normal and boss chances peak at {full / 1000}s and fall proportionally for faster wins.
    </p>}
    {regions.map(({ zone, unlocked, chances, milestones, firstClear }) => {
      const best = chances.reduce<StageChance | undefined>((top, row) =>
        !top || row.numerator / row.denominator > top.numerator / top.denominator ? row : top, undefined);
      return <details key={zone.id} className="find-zone">
        <summary>
          <RegionThumbnail zone={zone}/>
          <span>{zone.name}<small>{!unlocked && "Locked · "}{milestones.length ? "First elite clear"
            : best?.kind === "cache" ? firstClear ? "First clear cache" : "Repeat cache" : "Best roll"}</small></span>
          <b>{milestones.length ? "100%" : rate(best!)}</b>
        </summary>
        <ul>
          {milestones.map(n => <li key={n}><span>First elite {n} win</span><b>100%</b></li>)}
          {chances.map(chance => <StageRow key={chance.kind + chance.stages[0]} chance={chance} first={firstClear}/>)}
        </ul>
      </details>;
    })}
  </>;
}

function ForgeOdds({ item, profile }: Props) {
  const { content } = session;
  const level = Math.max(profile.character.level, item.minFindLevel ?? 1);
  const preview = level > profile.character.level && !item.promotionBase;
  const forge = collectionForge(content, item, preview ? {
    ...profile, character: { ...profile.character, level },
  } : profile);
  if (!forge) return null;
  const { recipe, input, anchor, gate, poolSize, unlocked } = forge;
  return <details className="find-forge">
    <summary><span>Forge<small>{preview ? "Preview at level " + level
      : !unlocked && gate ? "Clear " + content.zone(gate).name : "Recipe unlocked"}</small></span>
      <b>{anchor ? "Promotion" : "1 in " + poolSize}</b>
    </summary>
    {preview && !unlocked && gate && <p>Clear {content.zone(gate).name} to unlock this tier.</p>}
    <p>{SLOT_LABELS[item.slot]} · {recipe.count} × {content.rarity(input).name} · {number(recipe.gold)} Gold</p>
    {anchor && <p>Include <strong>{anchor.name}</strong>. The oldest Hunt or signature piece sets the result.
      Otherwise the oldest Legendary sets the Mythic result. Unique encounter gear never sets the result.</p>}
    {poolSize > 0 && <p>Without a promotion, the {poolSize} eligible items in this slot have equal chances
      ({percentage(1, poolSize)} each). Encounter level does not apply.</p>}
  </details>;
}

function HuntWindow({ hunt, profile, target }: { hunt: HuntDef; profile: Profile; target: boolean }) {
  const { content } = session;
  const now = useChallengeClock(profile.clock.lastSettledWallMs);
  const { index, endsAtMs } = riftWindowAt(now);
  const claimed = bossProgress(profile, hunt.boss.id)?.huntCompletedDay === index;
  const unlocked = hunt.rift ? riftUnlocked(profile) : profile.adventure.zones[hunt.boss.unlockZoneId]?.cleared;
  const current = dailyHuntsAt(content, now).includes(hunt);
  let next = endsAtMs;
  for (let i = 0; i < content.hunts.size && !dailyHuntsAt(content, next).includes(hunt); i++) {
    next = riftWindowAt(next).endsAtMs;
  }
  return <p>
    {!unlocked && (hunt.rift ? "Reach Greenfields stage 6. " : `Clear ${content.zone(hunt.boss.unlockZoneId).name}. `)}
    {claimed && !target && "Claimed today. "}
    {current && (target || !claimed) ? "In rotation until 00:00 UTC." : `Next rotation ${date(next)} UTC.`}
  </p>;
}

function Signature({ item, profile }: Props) {
  const { content } = session;
  const [message, report] = useState("");
  const [saving, setSaving] = useState(false);
  const pending = useRef(false);
  const classId = item.classId!;
  const rule = item.signature!;
  const chosen = selectedTarget(profile, content, rule.source, classId)?.id === item.id;
  const history = profile.discoveries?.[item.id];
  const odds = targetOdds(rule, history?.misses ?? 0, history?.copies ?? 0);
  const maximum = targetOdds(rule, 0, history?.copies ?? 0).remaining;
  const zone = content.zones.get(rule.source);
  const boss = content.soloBosses.get(rule.source);
  const hunt = content.hunts.get(rule.source);
  const season = content.seasons.get(rule.source);
  const now = useChallengeClock(profile.clock.lastSettledWallMs, !!season);
  const trial = content.promotions.get(classId);
  const progress = zone && profile.adventure.zones[zone.id];
  const promised = zone && !progress?.cleared && firstZoneSignature(profile, content, zone.id, classId)?.id === item.id;
  const text = odds.remaining === 1 ? "Guaranteed on the next eligible roll" : `Guaranteed within ${odds.remaining} eligible rolls`;
  const planned = profile.pending?.activeClassId ?? profile.character.activeClassId;
  const locked = planned !== classId ? "Select " + content.classDef(classId).name + " first."
    : activeBossAttempt(profile)?.record.encounter.bossId === rule.source ? "Finish this attempt to change the target."
    : session.getSnapshot().busy ? "Another action is saving." : "";
  async function select() {
    if (pending.current || locked) return;
    pending.current = true;
    setSaving(true);
    report("");
    try {
      const saved = await session.selectTarget(rule.source, item.id);
      report(saved.ok ? "" : saved.error);
    } catch {
      report("Could not save your target. Try again.");
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }
  return <>
    <div className="find-rate">
      <strong>{chosen ? "Selected target" : "If selected"} · {pct(odds.chanceBp)}</strong>
      <progress aria-label="Signature guarantee" value={maximum - odds.remaining} max={maximum} aria-valuetext={text}/>
      <span>{text}{history?.copies ? " · Repeat" : ""}</span>
    </div>
    {zone && <>
      <p>{!progress?.unlocked && "Region locked. "}Win elite {rule.minTier} or the zone boss.</p>
      {promised && <p>Also guaranteed on your first zone clear if still missing and the selection stays the same.</p>}
    </>}
    {boss && <p>Win tier {rule.minTier} or higher. {hunt ? "Target farming gives no extra daily reward."
      : !profile.adventure.zones[boss.unlockZoneId]?.cleared && `Clear ${content.zone(boss.unlockZoneId).name} first.`}</p>}
    {hunt && <HuntWindow hunt={hunt} profile={profile} target/>}
    {season && <p>{now >= season.endMs ? "Season ended." : now < seasonTierOpenAt(season, rule.minTier)
      ? "Opens " + date(seasonTierOpenAt(season, rule.minTier)) + " UTC." : "Until " + date(season.endMs) + " UTC."}</p>}
    {trial?.boss.id === rule.source && <p>Requires level {trial.level} and Mastery {trial.mastery}.
      Current Mastery {masteryRank(content, classId, profile.character.masteryXp[classId] ?? 0)}.</p>}
    {!chosen && <button type="button" className="btn gold" disabled={saving || !!locked} onClick={() => void select()}>
      {saving ? "Saving…" : "Select reward target"}
    </button>}
    {!saving && !chosen && locked && <p>{locked}</p>}
    {message && <p role="alert">{message}</p>}
  </>;
}

function Unique({ item, profile }: Props) {
  const { content } = session;
  const hunt = uniqueHunt(profile, content, item);
  if (!hunt) return <p>Archived encounter reward.</p>;
  const { zone, enemy, config, count, found, credit, remaining } = hunt;
  return <>
    <div className="find-hunt" role="group" aria-label="Unique hunt">
      <SpriteImage name={enemy.sprite} portrait />
      <div>
        <strong>1 in {count} per win</strong>
        <span>{content.classDef(item.classId!).name} · {found}/{count} found</span>
        <span>Win in under {config.durationMs / 1000}s</span>
      </div>
    </div>
    {!profile.adventure.zones[zone.id]?.unlocked && <strong className="gold">Region locked</strong>}
    <div className="find-rate">
      <strong>{remaining}s of wins to next {pct(config.chanceBp)} roll</strong>
      <progress aria-label="Combat credit for next appearance roll" value={credit} max={config.intervalMs}
        aria-valuetext={remaining + " seconds of winning combat left"} />
      <span>Normal and elite fights · All regions</span>
    </div>
    <details className="find-hunt-rules">
      <summary>How encounters work</summary>
      <p>Every {config.intervalMs / 1000}s of winning combat gives a {pct(config.chanceBp)} chance to meet the local unique enemy.
        Time carries across regions. Only one can appear per stage.</p>
      <p>Win in {zone.name} as {content.classDef(item.classId!).name} to hunt this piece.
        The triggering victory sets the class. Offline wins count. Drops arrive locked and can repeat.</p>
    </details>
  </>;
}

export function FindSources({ item, profile }: Props) {
  const { content } = session;
  const { kind, label, base } = collectionSource(content, item);
  const promoted = item.id !== base.id && kind !== "ordinary";
  const classId = item.classId ?? profile.character.activeClassId;
  const dungeon = base.dungeonId && content.dungeons.get(base.dungeonId);
  return <section aria-label="Where to find" className="find-sources">
    <h3>{label}</h3>
    {classId !== profile.character.activeClassId && <p className="gold">
      {profile.pending?.activeClassId === classId ? "Queued class" : "Play as"} {content.classDef(classId).name}.
    </p>}
    {promoted && <p>Promote <strong>{base.name}</strong>. Chances below are for the base piece.</p>}
    {base.roadZoneId && <>
      <p>Every boss win has a 10% chance to drop one of six set pieces. Each piece has a 1 in 60 chance.</p>
      {base.slot === "boots" && <strong>Guaranteed on first clear</strong>}
      {base.huntId && <><strong>Guaranteed on the first rewarded Hunt win each day</strong>
        <HuntWindow hunt={content.hunts.get(base.huntId)!} profile={profile} target={false}/></>}
      {["weapon","chest","ring"].includes(base.slot) && <strong>First clear of stage {base.slot==="weapon"?5:base.slot==="chest"?10:15}</strong>}
    </>}
    {kind === "ordinary" && !base.roadZoneId && <AdventureOdds item={item} profile={profile}/>}
    {kind === "signature" && <Signature key={base.id} item={base} profile={profile}/>}
    {kind === "unique" && <Unique item={base} profile={profile}/>}
    {kind === "ancient" && <>
      <p>Ancient Forge · Gear or Challenges → Paths</p>
      <p>{base.gearSetId ? "Spend 10 Wyrdsteel for a missing piece or 25 to choose this one." :
        base.slot==="weapon" ? "Forge this class weapon for 60 Wyrdsteel." : "Forge this ring for 80 Wyrdsteel."} Your active class determines the design.</p>
    </>}
    {kind === "path" && <>
      <strong>Guaranteed after wave 50 on any difficulty</strong>
      <p>Clear Greenfields stage 4, then enter The Last Stand in Challenges. Your first owned copy arrives locked.</p>
    </>}
    {kind === "hunt" && <>
      <strong>Guaranteed on the first rewarded win of the day</strong>
      <HuntWindow hunt={content.hunts.get(base.huntId!)!} profile={profile} target={false}/>
      <p>Entry class determines the reward. Target farming does not count.</p>
    </>}
    {dungeon && <>
      <strong>7.5% for this piece per rewarded lead win</strong>
      <p>Clear {content.zone(dungeon.unlockZoneId).name}, then lead with two borrowed heroes online.
        One lead attempt per UTC day. Only the first three daily wins qualify, including borrowed wins.</p>
      <p>Only the leader rolls for entry-class gear.</p>
    </>}
    <ForgeOdds item={item} profile={profile}/>
  </section>;
}
