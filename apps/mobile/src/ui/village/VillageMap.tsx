import { useLayoutEffect, useRef } from "react";
import { forgeLantern, type Profile } from "@emberbound/game-core";
import { brush, companion, hero, places, type Point, type VillagePlace, type VillageScene } from "../../art/village/ink";
import { villagePlate } from "../../art/village/scene";
import { onlinePlayEnabled as clan } from "../../platform/onlineMode";
import { outfitThread } from "../components/Collection";
import { SpriteImage } from "../components/icons";
import { VillageCompanion } from "./VillageCompanion";
import "../../styles/village-map.css";

export type { VillagePlace };

const anchor = ([u, v]: Point) => ({ left: u * 100 + "%", top: v * 100 + "%" });

/** Local light and weather are purely visual. Keep one offscreen plate and
 * one small canvas for the moving pixels while the village is visible. */
function watchMap(node: HTMLCanvasElement, level: number) {
  const target = brush(node.getContext("2d", { alpha: false })!);
  const preference = matchMedia("(prefers-reduced-motion: reduce)");
  let visible = true, tick = 0, timer: number | undefined, previous = "";
  let draw: ReturnType<typeof villagePlate>;
  function sync() {
    window.clearInterval(timer);
    if (!visible || document.hidden) return;
    const hour = new Date().getHours();
    const weather: VillageScene["weather"] = hour % 6 === 3 ? "rain" : hour % 3 === 1 ? "leaves" : "clear";
    const night = hour < 6 || hour >= 19;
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
    draw(target, quiet ? 0 : tick);
    timer = window.setInterval(() => {
      if (new Date().getHours() !== hour) sync();
      else if (!quiet) draw(target, ++tick);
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
  useLayoutEffect(() => watchMap(map.current!, level), [level]);
  return <section className="village-map" data-level={level} aria-label="Village map">
    <canvas ref={map} aria-hidden="true" />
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
