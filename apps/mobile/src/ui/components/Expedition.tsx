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

function Journal({ view }: { view?: ExpeditionView }) {
  return <DetailPage className="btn" title="Expedition journal" trigger={view ? "Journal · " + view.pages.length + "/3" : "How to play"}>
    <p className="small">Fight alone for your clan. Each run adds the percentage of enemy health you removed, up to the remaining goal. Try again after four hours. Progress never expires.</p>
    <p className="small">Contribute to a phase to earn its Gold and story page when the clan finishes it. Both stay yours across clan changes. The third phase opens a fresh voyage.</p>
    {view && <strong className="gold">{number(view.earnedGold)} Gold earned · {view.current?.totalMine ?? 0} contributed this voyage</strong>}
    {stages.map(id => <article key={id} className="expedition-page">
      <h3>{id} · {chapter[id].name}</h3>
      <p className="small">{chapter[id].tip}</p>
      <p className="small gold">{view?.pages.includes(id) ? chapter[id].story : "Page locked · Help finish phase " + id}</p>
    </article>)}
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
