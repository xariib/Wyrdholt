import { useLayoutEffect, useRef, useState } from "react";
import { activeBossAttempt, DELVE_IDS, DELVES, forgeLantern, forgottenProgress, type Profile } from "@emberbound/game-core";
import { zoneScenery } from "../../art/scenery";
import { brush } from "../../art/village/ink";
import { beacon } from "../../art/village/beacon";
import { session } from "../../game/session";
import { beaconTrail, nextBeacon, letters, type Beacon } from "../beaconModel";
import { DetailPage } from "../components/Common";
import { MenuBackdrop, SheetBack } from "../components/MenuArt";
import { ItemIcon } from "../components/icons";
import { BossTactics, bossGuide } from "../components/BossTell";
import { SourceActions, useTracked } from "../components/GearSources";
import { FindSources } from "../collection/FindSources";
import { rarityColor } from "../format";

function Brazier({ lights }: { lights: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0,0,52,46);
    ctx.save();
    ctx.translate(26,41);
    const stone = brush(ctx);
    stone.oval(0, 1, 25, 3, "#141922");
    stone.oval(0, 0, 22, 2, "#34323b");
    for (const x of [-21, -17, 15, 19]) stone.line(x, 0, x+3, -1, "#716053");
    beacon(stone, lights);
    ctx.restore();
  }, [lights]);
  return <canvas ref={ref} width={52} height={46} role="img" aria-label={lights + " of 3 beacon fires lit"} />;
}

function Treasures({ profile, place }: { profile: Profile; place: Beacon }) {
  const { pieces } = place;
  const tracked = useTracked(profile,profile.character.activeClassId);
  const [picked, pick] = useState<string>();
  const current = pieces.find(p => p.item.id === (picked ?? tracked?.id)) ?? pieces.find(p => !p.found) ?? pieces[0]!;
  return <>
    <div className="beacon-pieces" role="group" aria-label="Regional gear">
      {pieces.map(p => <button key={p.item.id} type="button" className="btn"
        aria-label={p.item.name + (p.found ? " · Found" : " · Missing")}
        aria-pressed={p === current} onClick={() => pick(p.item.id)}>
        <ItemIcon item={p.item} icon={p.item.icon} rarityColor={rarityColor(session.content,p.item.rarity)} size={32} />
        {p.found && <i aria-hidden="true">✓</i>}
      </button>)}
    </div>
    <strong aria-live="polite">{current.item.name} · {current.found ? "Found" : "Missing"}</strong>
    <SourceActions profile={profile} item={current.item} region={place.zone.id} />
    <FindSources profile={profile} item={current.item} />
  </>;
}

export function Beacons({ profile, initial, selectZone, onClose, onAdventure, onGear }: {
  profile: Profile; initial?: string; selectZone: (id: string) => void; onClose: () => void;
  onAdventure: () => void; onGear: () => void;
}) {
  const { content } = session;
  const trail = beaconTrail(profile, content);
  const [zoneId, setZone] = useState(() => nextBeacon(trail, initial).zone.id);
  const [error, fail] = useState("");
  const [busy, setBusy] = useState(false);
  const picker = useRef<HTMLSelectElement>(null);
  useLayoutEffect(() => { picker.current?.focus({ preventScroll: true }); }, []);
  const place = nextBeacon(trail, zoneId);
  const index = trail.indexOf(place);
  const { zone, state, pieces, lights, count, half } = place;
  const hidden = DELVE_IDS.find(id=>DELVES[id].zoneId===zone.id);
  const path = hidden && forgottenProgress(profile,content,hidden);
  const lit = trail.filter(b => b.lights > 0).length;
  const cls = content.classDef(profile.character.activeClassId).name;
  const boss = content.enemy(zone.stages.at(-1)!.enemies[0]!);
  const guide = bossGuide(content, zone.id, zone.stages.length-1);
  const source = trail.find(b => b.zone.unlocks.includes(zone.id));
  const move = (id: string) => { setZone(id); selectZone(id); fail(""); };
  const action = state?.cleared ? "startFarm" : "startPush";
  const ongoing = profile.adventure.run?.zoneId === zone.id && profile.adventure.activity === (state?.cleared ? "farm" : "push");
  const inChallenge = !!activeBossAttempt(profile);
  const switchPush = !ongoing && profile.adventure.activity === "push";
  async function travel() {
    if (busy || !state?.unlocked || inChallenge) return;
    if (!ongoing) {
      setBusy(true);
      try {
        const outcome = await session.changeActivity(action, zone.id);
        if (!outcome.ok) { fail(outcome.error ?? "Could not start this route."); return; }
      } catch {
        fail("Could not change activity. Check your save and try again.");
        return;
      } finally { setBusy(false); }
    }
    onAdventure();
  }
  const clue = !state?.unlocked ? "Clear " + (source?.zone.name ?? "the previous region") :
    !lights ? "Defeat " + boss.name : lights < 3 ? "Find " + (lights === 1 ? half : pieces.length) + " different " + cls + " pieces" :
      "All three fires lit";
  return <main className="screen beacon-screen">
    <header className="beacon-header">
      <SheetBack label="Back" onBack={onClose} />
      <h2>Beacons</h2>
      <DetailPage className="btn" title="The lantern road" trigger={lit + "/" + trail.length + " lit"}>
        <p>Win a region’s final battle to light its beacon. Each fire reveals a line from a traveller’s letter.</p>
        <p>Find half the regional unique gear for your class to light the left bowl. Complete the set to light the right one. Found designs still count after salvage.</p>
        <p>Fight in that region to meet its unique creature. Offline victories count. Switching class shows that class’s collection.</p>
        <p>Take as long as you like. The fires grant stories only.</p>
      </DetailPage>
    </header>
    <div className="beacon-columns">
      <section className="beacon-place" aria-label="Beacon road">
        <div className="beacon-scene">
          <MenuBackdrop scene={zoneScenery(zone)} />
          <Brazier lights={lights} />
          <div className="beacon-trail" aria-label="Regional beacons" role="img">
            {trail.map(b => <i key={b.zone.id} data-lit={b.lights > 0} data-selected={b === place} />)}
          </div>
        </div>
        <div className="beacon-picker">
          <button className="btn" aria-label="Previous region" onClick={() => move(trail[(index+trail.length-1)%trail.length]!.zone.id)}>‹</button>
          <select ref={picker} aria-label="Beacon region" value={zone.id} onChange={e => move(e.target.value)}>
            {trail.map(b => <option key={b.zone.id} value={b.zone.id}>{b.zone.name}</option>)}
          </select>
          <button className="btn" aria-label="Next region" onClick={() => move(trail[(index+1)%trail.length]!.zone.id)}>›</button>
        </div>
      </section>
      <section className="beacon-goal" key={zone.id} aria-label="Beacon goal">
        <div aria-live="polite" className="beacon-next">
          <strong>{clue}</strong>
          <span>{lights ? zone.uniqueEncounter?.name : state?.unlocked ? "Best stage" : "Locked"}</span>
          <b>{lights ? count + "/" + pieces.length : (state?.bestStage ?? 0) + "/" + zone.stages.length}</b>
          <progress aria-label={lights ? "Regional designs found" : "Best stage reached"}
            value={lights ? count : state?.bestStage ?? 0} max={lights ? pieces.length : zone.stages.length} />
        </div>
        <div className="beacon-buttons">
          {!state?.unlocked && source ? <button className="btn primary" onClick={() => move(source.zone.id)}>View {source.zone.name}</button> :
            <button type="button" className="btn primary" disabled={busy || inChallenge || !state?.unlocked}
              onClick={() => void travel()}>{switchPush && "End Push · "}{ongoing ? "Watch " : state?.cleared ? "Farm " : "Push "}{zone.name}</button>}
          {pieces.length > 0 && <DetailPage className="btn" title={zone.name + " finds"} trigger={"Finds · " + count + "/" + pieces.length}>
            <Treasures profile={profile} place={place} />
          </DetailPage>}
        </div>
        {inChallenge && <small>Finish your challenge before travelling.</small>}
        {error && <span role="alert">{error}</span>}
        {lights ? <article className="beacon-letter">
          <h3>The lantern road · {index+1}</h3>
          <p>{letters[zone.id]?.slice(0,lights).join(" ")}</p>
          {zone.id === "greenfields" && <p>{forgeLantern(profile) ? "Her hart now shines above Brann’s forge."
            : "Brann heard a second knock under the roots. Ask at the Tavern in Chapter I."}</p>}
          {hidden && path && <p>{path.collected ? DELVES[hidden].keeper+" brought the "+DELVES[hidden].token+" home."
            : path.clue || DELVES[hidden].keeper+" marked "+DELVES[hidden].name+" in Challenges → Paths."}</p>}
          {lights === 3 && trail.some(b => b.state?.unlocked && b.lights < 3) &&
            <button className="btn block" onClick={() => move(nextBeacon(trail).zone.id)}>Next unfinished beacon</button>}
        </article> : state?.unlocked && <>
          {guide && <BossTactics guide={guide} />}
          <button className="btn block" onClick={onGear}>Review gear</button>
        </>}
      </section>
    </div>
  </main>;
}
