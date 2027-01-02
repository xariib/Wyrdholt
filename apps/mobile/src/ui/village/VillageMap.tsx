import { useLayoutEffect, useRef } from "react";
import { useChallengeClock } from "../useChallengeClock";
import { paintSeason } from "../../art/worldWeather";
import { type WorldEvent, worldEventAt, WORLD_EVENTS, DELVE_IDS, DELVES, delveTokens, forgeLantern, type DelveId, type Profile } from "@emberbound/game-core";
import { brush, companion, hero, places, type Point, type VillagePlace, type VillageScene } from "../../art/village/ink";
import { villagePlate } from "../../art/village/scene";
import { onlinePlayEnabled as clan } from "../../platform/onlineMode";
import { outfitThread } from "../components/Collection";
import { SpriteImage } from "../components/icons";
import { VillageCompanion } from "./VillageCompanion";
import "../../styles/village-map.css";

export type { VillagePlace };

const anchor = ([u, v]: Point) => ({ left: u * 100 + "%", top: v * 100 + "%" });

// Each location corresponds to the keepsake's story, above the painted map
// and below the building buttons and wandering characters.
const ornaments: Record<DelveId,Point> = {
  forgotten_watch:[.135,.121], silent_kiln:[.865,.16], drowned_lanterns:[.386,.397],
  broken_crown:[.757,.798], white_silence:[.521,.115], city_below:[.596,.227],
  mirror_kingdom:[.659,.397], first_root:[.438,.775],
};

/** Local light and weather are purely visual. Keep one offscreen plate and
 * one small canvas for the moving pixels while the village is visible. */
function watchMap(node: HTMLCanvasElement, level: number, event?: WorldEvent) {
  const ctx=node.getContext("2d",{alpha:false})!;
  const target = brush(ctx);
  const preference = matchMedia("(prefers-reduced-motion: reduce)");
  let visible = true, tick = 0, timer: number | undefined, previous = "";
  let draw: ReturnType<typeof villagePlate>;
  function sync() {
    window.clearInterval(timer);
    if (!visible || document.hidden) return;
    const hour = new Date().getHours();
    const weather: VillageScene["weather"] = event ? "clear" : hour % 6 === 3 ? "rain" : hour % 3 === 1 ? "leaves" : "clear";
    const night = event?.id==="festival" || event?.id==="fallingStars" || event?.id==="bloodMoon" || hour < 6 || hour >= 19;
    const width = Math.max(1, Math.round(node.clientWidth / 2));
    const height = Math.max(1, Math.round(node.clientHeight / 2));
    if (width < 2 || height < 2) return;
    const key = [width, height, night, weather].join("/");
    if (previous !== key) {
      node.width = width;
      node.height = height;
      node.dataset.light = night ? "night" : "day";
      node.dataset.weather = weather;
      draw = villagePlate({ width, height, level, night, weather, clan });
      previous = key;
    }
    const quiet = preference.matches;
    function paint(t:number) {
      draw(target,t);
      if(!event)return;
      ctx.save();
      paintSeason(event.id,width,height,height,t,(x,y,w,h,color,alpha=1)=>{
        ctx.globalAlpha=alpha;
        target.box(x,y,w,h,"#"+color.toString(16).padStart(6,"0"));
      },true);
      ctx.restore();
    }
    paint(quiet ? 8 : tick);
    timer = window.setInterval(() => {
      if (new Date().getHours() !== hour) sync();
      else if (!quiet) paint(++tick);
    }, quiet ? 60_000 : 125);
  }
  const resize = new ResizeObserver(sync);
  const visibility = new IntersectionObserver(entries => {
    visible = !!entries[0]?.isIntersecting;
    sync();
  });
  document.addEventListener("visibilitychange", sync);
  preference.addEventListener("change", sync);
  resize.observe(node);
  visibility.observe(node);
  sync();
  return () => {
    window.clearInterval(timer);
    resize.disconnect();
    visibility.disconnect();
    preference.removeEventListener("change", sync);
    document.removeEventListener("visibilitychange", sync);
  };
}

export function VillageMap({ profile, level, onOpen }: {
  profile: Profile; level: number; onOpen: (place: VillagePlace) => void;
}) {
  const map = useRef<HTMLCanvasElement>(null);
  const season = worldEventAt(useChallengeClock(profile.clock.lastSettledWallMs));
  useLayoutEffect(() => watchMap(map.current!, level,season), [level,season]);
  return <section className="village-map" data-level={level} aria-label="Village map">
    <canvas ref={map} aria-hidden="true" />
    {season && <details className="sky-sign" key={season.id} data-season={season.id}>
      <summary aria-label={"World Event · "+season.name}>
        <i aria-hidden="true" style={{backgroundPositionX:-48*WORLD_EVENTS.indexOf(season)}}/>
      </summary>
      <div><strong>{season.name}</strong>
        <p>{season.sign} in Adventure. Look for {season.title} enemies every fifth stage and on your travels.</p>
        <p>Rare variants take priority. Stats and rewards stay the same.</p>
      </div>
    </details>}
    {delveTokens(profile).map(id=><i key={id} role="img" aria-label={DELVES[id].token}
      className="delve-token" style={{...anchor(ornaments[id]),backgroundPositionX:-24*DELVE_IDS.indexOf(id)}}/>)}
    <div className="village-hero" style={anchor(hero)}>
      <SpriteImage name={profile.character.activeClassId} profile={profile} thread={outfitThread(profile)} portrait />
    </div>
    <div className="village-pet" style={anchor(companion)}>
      <VillageCompanion profile={profile} />
    </div>
    {places.map(([id, label, name, x, y]) => id === "clan" && !clan ? null :
      <button key={id} type="button" className="village-place" data-place={id}
        aria-label={name.toLowerCase().includes(label.toLowerCase()) ? name : name + " · " + label}
        onClick={() => onOpen(id)} style={anchor([x, y])}>
        {id === "smith" && forgeLantern(profile) && <img className="smith-lantern" alt="The Hart Lantern"
          src="/art/buried-forge/smithy.png" width={96} height={60}/>}
        <span>{label}</span>
      </button>)}
  </section>;
}
