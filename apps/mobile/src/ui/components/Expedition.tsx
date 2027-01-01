import { useEffect, useRef, useState } from "react";
import type { BellwardenFight, BellwardenPhase } from "@emberbound/game-core";
import { BellwardenScene } from "./BellwardenScene";
import { DetailPage, Sheet } from "./Common";
import { Treasure } from "./FieldMissionBoard";
import { duration, number } from "../format";
import "../../styles/expedition.css";

interface Stage { cycle: number; phase: BellwardenPhase }
interface Receipt extends Stage { serial: number; guildId: string; progress: number; fight: BellwardenFight }
export interface ExpeditionView {
  version: 1;
  nowMs: number;
  readyAtMs: number;
  serial: number;
  current?: Stage & { guildId: string; progress: number; goal: number; mine: number; totalMine: number; gold: number };
  rewards: (Stage & { id: string; guildName: string; gold: number })[];
  earnedGold: number;
  completedPhases?: number;
  pages: BellwardenPhase[];
  last?: Receipt;
}

const stages = [1, 2, 3] as const;
const chapter = {
  1: { name: "Drowned Choir", short: "Choir", tip: "Two singers attack together. Try cleave or retaliation.",
    story: "Two voices rose from the lake. On the shore, two empty boats tugged at a single rope." },
  2: { name: "Bronze Veil", short: "Veil", tip: "The veil halves physical or magic hits in turn every 2.5 seconds. Damage over time slips through.",
    story: "On the bell’s inner rim we found two names, scratched deep beneath the green bronze. The keeper had been counting every tide." },
  3: { name: "Last Toll", short: "Toll", tip: "Every second strike leaves a curse. At half health the keeper winds up a heavy wave for two seconds. Finish it early or bring sustain.",
    story: "At the last toll the rope went slack. Two sets of wet footprints led up through the reeds, towards the village lights." },
};

// A reading order over the existing lifetime phase receipts. No items to claim.
const keepsakes = [
  { at: 4, token: "compass", name: "Ferry compass",
    story: "On the old ferryman’s table the needle swung between two empty chairs. He set a bowl of broth at each place." },
  { at: 6, token: "bead", name: "Singer’s bead",
    story: "A bead rolled from the first bowl. His daughter used to count the shallows with it, one tap for every stone." },
  { at: 9, token: "tonic", name: "Bottle of mist",
    story: "His son had bottled a scrap of fog. When we drew the cork, a boy’s voice called out the depth of the lake." },
  { at: 12, token: "chest", name: "Cedar chest",
    story: "We sounded the lake until the boy’s echo answered. Under the keel lay a chest of letters, each addressed to the keeper." },
  { at: 16, token: "seal", name: "Broken seal",
    story: "The last letter bore the ferryman’s mark. “Keep them singing until I can light the way across.”" },
  { at: 21, token: "blade", name: "Rigging knife",
    story: "He cut the rope between the two boats. This time we followed the one that drifted against the wind." },
  { at: 27, token: "hammer", name: "Bellsmith’s hammer",
    story: "The keeper lent us his hammer. We struck the bell once for each stone the girl had counted. A causeway broke the surface." },
  { at: 36, token: "lantern", name: "Porch light",
    story: "The ferryman hung his lamp above the door. Two wet coats steamed by the fire. From far across the water came a single, sleepy toll." },
] as const;

function Keepsakes({ count, found }: { count: number; found: number }) {
  const [picked, setPicked] = useState<number>();
  const selected = picked ?? Math.max(0, found - 1);
  const entry = keepsakes[selected]!;
  const next = keepsakes[found];
  return <section className="expedition-keepsakes" aria-label="The ferryman’s family">
    <strong>The ferryman’s family</strong>
    <div role="group" aria-label="Choose a keepsake">
      {keepsakes.map(({ at, token, name }, index) => <button key={at} type="button" className="btn"
        aria-label={name + (at <= count ? " · Found" : " · Locked until " + at + " phases")}
        aria-pressed={selected === index} data-found={at <= count} onClick={() => setPicked(index)}>
        <Treasure token={token} size={24} /><span>{at <= count ? "✓" : at}</span>
      </button>)}
    </div>
    <div className="expedition-page" role="status" aria-atomic="true">
      <h3>{entry.name}</h3>
      <p className="small">{count >= entry.at ? entry.story : "Locked · Help finish " + (entry.at - count) + " more " + (entry.at - count === 1 ? "phase" : "phases") + "."}</p>
    </div>
    {next ? <p className="small gold">Next · {next.name} · {count}/{next.at} phases</p>
      : <p className="small gold">Collection complete · {number(count)} phases</p>}
    <p className="small">Each phase you help finish counts once, across all clans. These stories stay in your journal.</p>
  </section>;
}

function JournalPages({ view, found }: { view?: ExpeditionView; found: number }) {
  const count = view?.completedPhases;
  const [stories, setStories] = useState(count !== undefined && count >= 3);
  const [phase, setPhase] = useState(view?.current?.phase ?? 1);
  return <>
    {view && <strong className="small gold">{number(view.earnedGold)} Gold earned · {view.current?.totalMine ?? 0} contributed this voyage</strong>}
    {count !== undefined && <div className="world-segments" role="group" aria-label="Journal sections">
      <button type="button" className="btn" aria-pressed={!stories} onClick={() => setStories(false)}>Phases · {view?.pages.length}/3</button>
      <button type="button" className="btn" aria-pressed={stories} onClick={() => setStories(true)}>Keepsakes · {found}/{keepsakes.length}</button>
    </div>}
    {stories && count !== undefined ? <Keepsakes count={count} found={found} /> : <>
      <p className="small">The percentage of enemy health you remove goes to the clan, up to the phase goal. Fight again after four hours. Progress never expires.</p>
      <p className="small">Help finish a phase for Gold and a story page. Both stay yours across clan changes. The third phase opens a fresh voyage.</p>
      <div className="world-segments" role="group" aria-label="Choose a phase">
        {stages.map(id => <button key={id} type="button" className="btn"
          aria-pressed={phase === id} onClick={() => setPhase(id)}>{id} {chapter[id].short}</button>)}
      </div>
      <div className="expedition-page" role="status" aria-atomic="true">
        <h3>{chapter[phase].name}</h3>
        <p className="small">{chapter[phase].tip}</p>
        <p className="small gold">{view?.pages.includes(phase) ? chapter[phase].story : "Page locked · Help finish phase " + phase}</p>
      </div>
    </>}
  </>;
}

function Journal({ view }: { view?: ExpeditionView }) {
  const count = view?.completedPhases ?? 0;
  const found = keepsakes.filter(item => item.at <= count).length;
  const trigger = view ? <>Journal · {view.pages.length}/3{count >= 3 && <small>Keepsakes {found}/{keepsakes.length}</small>}</> : "How to play";
  return <DetailPage className="btn expedition-journal" title="Expedition journal" trigger={trigger}>
    <JournalPages view={view} found={found} />
  </DetailPage>;
}

export function Expedition({ view, busy, mutate, guest }: {
  view?: ExpeditionView; busy?: boolean; guest?: boolean;
  mutate?: (path: string, body: Record<string, unknown>) => Promise<{ ok: boolean }>;
}) {
  const [watch, setWatch] = useState<number>();
  const replay = useRef<HTMLButtonElement>(null);
  const restore = useRef(false);
  const current = view?.current;
  const phase = current?.phase ?? 1;
  const last = view?.last;
  const film = last && watch === last.serial ? last : undefined;
  const wait = view ? view.readyAtMs - view.nowMs : 0;
  const cleared = film && current?.guildId === film.guildId && (current.cycle !== film.cycle || current.phase !== film.phase);
  useEffect(() => {
    if (film) restore.current = true;
    else if (restore.current) {
      replay.current?.focus({ preventScroll: true });
      restore.current = false;
    }
  }, [film]);
  async function fight() {
    if (!current || !view || !mutate) return;
    const { guildId, cycle, phase } = current;
    const result = await mutate("expeditions/contribute", { guildId, cycle, phase, serial: view.serial });
    if (result.ok) setWatch(view.serial);
  }
  return <section className="expedition" aria-label="Clan expedition">
    <div className="expedition-title">
      <Treasure token="compass" />
      <div><small>Clan expedition{current && " · Voyage " + current.cycle}</small><h2>The Bellwarden</h2></div>
      <Journal view={view} />
    </div>
    {!film && <BellwardenScene phase={phase} />}
    {current ? <>
      <ol className="expedition-trail" aria-label="Expedition phases">
        {stages.map(id => <li key={id} aria-current={id === phase ? "step" : undefined}>
          {id < phase ? "✓" : id} {chapter[id].short}
        </li>)}
      </ol>
      <div className="expedition-info"><strong>{chapter[phase].name}</strong><span>You · {current.mine}</span></div>
      <progress aria-label="Clan phase progress" max={current.goal} value={current.progress} />
      <div className="expedition-info"><span>Clan · {current.progress}/{current.goal}</span>
        <span className="gold"><i className="coin" aria-hidden="true" /> {current.gold} Gold at goal</span></div>
      <div className="expedition-actions">
        <button className="btn primary" disabled={busy || wait > 0} onClick={() => void fight()}>
          {wait > 0 ? "Rest · " + duration(wait) : "Fight solo"}
        </button>
        {last && <button className="btn" ref={replay} aria-haspopup="dialog" onClick={() => setWatch(last.serial)}>Replay · +{last.progress}</button>}
      </div>
    </> : <p className="small">{guest ? "Fight on your own schedule. Share three goals with your clan for Gold and a story. A clan of one can finish it all." :
      "Start or join a clan below. Even a clan of one can earn all three pages and Gold."}</p>}
    {!!view?.rewards.length && <div className="expedition-rewards" aria-label="Earned rewards" role="group">
      {view.rewards.map(r => <button key={r.id} className="btn gold" disabled={busy}
        onClick={() => void mutate?.("expeditions/claim", { id: r.id })}>
        <Treasure token="chest" /><span>Claim {r.gold} Gold<small>{r.guildName} · Voyage {r.cycle} · {chapter[r.phase].short}</small></span>
      </button>)}
    </div>}
    {!current && last && <button className="btn" ref={replay} aria-haspopup="dialog" onClick={() => setWatch(last.serial)}>Replay · +{last.progress}</button>}
    {film && <Sheet label="Expedition replay" className="expedition-film" onClose={() => setWatch(undefined)}>
      <div className="row spread"><h2>{chapter[film.phase].name}</h2><button className="btn" onClick={() => setWatch(undefined)}>Back</button></div>
      <BellwardenScene phase={film.phase} fight={film.fight} />
      <strong className="gold" role="status">Voyage {film.cycle} · +{film.progress} to the clan</strong>
      {cleared && <span className="small">Phase cleared · Next up, {chapter[phase].name}</span>}
      <p className="small">{chapter[cleared ? phase : film.phase].tip}</p>
    </Sheet>}
  </section>;
}
