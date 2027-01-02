import { useLayoutEffect, useRef, useState } from "react";
import { VILLAGE_CHAPTERS } from "@emberbound/game-content";
import { dailyHuntsAt, DELVE_IDS, DELVES, forgeLantern, forgottenProgress, riftWindowAt, villageLevel, villageVisit, type Profile } from "@emberbound/game-core";
import { zoneScenery } from "../../art/scenery";
import { session } from "../../game/session";
import { NavIcon } from "../components/icons";
import { MenuBackdrop } from "../components/MenuArt";
import { useChallengeClock } from "../useChallengeClock";
import { TavernArt } from "./TavernArt";
import "../../styles/village-tavern.css";

interface Props {
  profile: Profile;
  onAdventure: () => void;
  onChallenge: (destination: "hunt" | "king") => void;
}

export function VillageTavern({ profile, onAdventure, onChallenge }: Props) {
  const { content } = session;
  const level = villageLevel(profile);
  const [chapterIndex, select] = useState(() => Math.min(level, VILLAGE_CHAPTERS.length - 1));
  const [page, turn] = useState<number | null>(0);
  const index = Math.min(chapterIndex, level);
  const chapters = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const strip = chapters.current;
    const selected = strip?.children[index];
    if (!strip || !selected) return;
    const parent = strip.getBoundingClientRect(), button = selected.getBoundingClientRect();
    strip.scrollLeft += Math.max(0,button.right-parent.right) + Math.min(0,button.left-parent.left);
  }, [index]);
  const chapter = VILLAGE_CHAPTERS[index]!;
  const visit = villageVisit(profile, content, chapter.zoneId);
  const zone = content.zone(chapter.zoneId);
  const pages = [chapter.opening, ...(visit.discovered ? [chapter.discovery] : []),
    ...(visit.cleared ? [chapter.aftermath, chapter.request] : []),
    ...(visit.complete ? [chapter.homecoming] : [])];
  const reading = page !== null && page < pages.length;
  const more = reading && page + 1 < pages.length;
  const hidden = visit.complete && DELVE_IDS.find(id=>DELVES[id].zoneId===zone.id);
  const clue = hidden && forgottenProgress(profile,content,hidden);
  const objective = hidden && clue ? clue.collected ? "See the "+DELVES[hidden].token+" in the Village."
    : clue.clue || "Seek "+DELVES[hidden].name+" in Challenges → Paths."
    : zone.id === "greenfields" && visit.complete
    ? forgeLantern(profile) ? "The Hart Lantern hangs at my forge." : "Hear that knock? Win at all three workshops in Challenges → Paths."
    : visit.cleared ? chapter.objective :
    visit.discovered ? "Clear " + zone.name : "Beat stage 10 in " + zone.name;
  const challenge = !visit.cleared ? null :
    zone.id === "ashen_mountains" ? "king" : zone.id === "darkwood" ? "hunt" : null;
  const huntOpen = challenge === "hunt" && !visit.complete;
  const now = useChallengeClock(profile.clock.lastSettledWallMs, huntOpen);
  const hasGloamweaver = (time: number) => dailyHuntsAt(content, time).some(h => h.boss.id === "hunt_gloamweaver");
  const rotation = !huntOpen ? "" : hasGloamweaver(now) ? " · Hunt today" :
    hasGloamweaver(riftWindowAt(now).endsAtMs) ? " · Next reset" : " · Rotates";
  const next = VILLAGE_CHAPTERS[index + 1];
  function choose(i: number) { select(i); turn(0); }
  const action = more ? "Next" : visit.complete ? next ? "Chapter " + next.numeral : "Adventure" :
    challenge === "king" ? "Ashen King" : challenge === "hunt" ? "Daily Hunts" : "Adventure";
  function proceed() {
    if (more) turn(page + 1);
    else if (visit.complete && next) choose(index + 1);
    else if (challenge && !visit.complete) onChallenge(challenge);
    else onAdventure();
  }
  return <section className="tavern" aria-label="Tavern stories">
    <div ref={chapters} className="tavern-chapters" role="group" aria-label="Chapters">
      {VILLAGE_CHAPTERS.map((part, i) => <button key={part.zoneId} type="button" disabled={i > level}
        aria-label={"Chapter " + part.numeral + " · " + content.zone(part.zoneId).name +
          (i > level ? " · locked" : i < level ? " · cleared" : "")}
        aria-pressed={i === index} onClick={() => choose(i)}>
        {part.numeral}
        {i > level ? <NavIcon name="lock" /> : i < level ? <i aria-hidden="true" /> : null}
      </button>)}
    </div>
    <article className="tavern-story">
      <div className="tavern-scene">
        <MenuBackdrop scene={zoneScenery(zone)} />
        <TavernArt chapter={chapter} />
        <div className="tavern-host">
          <strong>{chapter.name}</strong>
          <span>{chapter.trade}</span>
        </div>
      </div>
      <div className="tavern-text" aria-live="polite" aria-atomic="true">
        <div className="tavern-locale">
          <span>{zone.name}</span>
          {reading && <span aria-label={"Scene " + (page + 1) + " of " + pages.length}>{page + 1} / {pages.length}</span>}
        </div>
        <h3>{chapter.title}</h3>
        {reading ? <p>“{pages[page]}”</p> :
          <p>{visit.cleared ? chapter.change : "Visit again after " +
            (visit.discovered ? "clearing " + zone.name : "beating the second elite") + "."}</p>}
      </div>
      <div className="tavern-task" data-done={visit.complete}>
        <TavernArt chapter={chapter} small />
        <div>
          <strong>{visit.complete ? "Quest complete" : visit.cleared ? chapter.name + "’s quest" + rotation : "Next scene"}</strong>
          <span>{objective}</span>
        </div>
        {visit.cleared && <b>{visit.achieved} / {visit.required}</b>}
      </div>
    </article>
    <div className="tavern-actions">
      <button type="button" className="btn ghost" onClick={() => turn(reading ? null : 0)}>
        {reading ? "Skip" : "Replay"}
      </button>
      <button type="button" className="btn gold" onClick={proceed}>{action}</button>
    </div>
  </section>;
}
