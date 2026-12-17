import { type CSSProperties, type RefObject, useEffect, useMemo, useRef, useState } from "react";
import { spriteDataUrl, spriteCanvas } from "../../render/pixelArt";


import { actorPack } from "../../art/darkwood";
import { isRefinedEnemy } from "../../art/refinedEnemies";
import type { ItemDef, SlotId, ZoneDef } from "@emberbound/shared-types";
import type { Profile } from "@emberbound/game-core";
import { session } from "../../game/session";
import { starterAppearance, equippedAppearance, gearSkin, isHeroClass, type HeroClass, type HeroAppearance } from "../../art/gearSkins";
import { gearIcon, portraitAtlas } from "../../art/gearArt";
import { loadRefinedHero, refinedReady, REFINED_PIXEL_SCALE } from "../../art/refinedPixelArt";
import { ICONS } from "../../art/placeholderIcons";
import { asset, actorId, SLOT_ICONS } from "../../art/manifest";
import { sceneryFile, zoneScenery } from "../../art/scenery";
import { ArtScope, frameCanvas } from "../../art/load";
import type { ArtAsset, ArtId } from "../../art/types";

const cache = new Map<string, string>();

function useRefinedHero(name: HeroClass, needed = true): boolean {
  const [ready, setReady] = useState(() => refinedReady(name));
  useEffect(() => {
    if (!needed) return;
    let active = true; setReady(refinedReady(name));
    void loadRefinedHero(name).then(() => { if (active) setReady(true); }).catch(() => {});
    return () => { active = false; };
  }, [name, needed]);
  return ready && refinedReady(name);
}

function iconUrl(name: string): string {
  let url = cache.get(name);
  if (url === undefined) {
    const def = ICONS[name] ?? ICONS.blade!;
    url = spriteCanvas(def).toDataURL();
    cache.set(name, url);
  }
  return url;
}

export function spriteUrl(name: string, scale = 4): string {
  const key = `sprite:${name}:${scale}`;
  let url = cache.get(key);
  if (url === undefined) {
    url = spriteDataUrl(name, scale);
    cache.set(key, url);
  }
  return url;
}

function useArt(id: ArtId, fallback: string): string {
  const [loaded, setLoaded] = useState<{ id: ArtId; url: string } | null>(null);
  useEffect(() => {
    const a = asset(id);
    if (!a) return;
    const scope = new ArtScope();
    let active = true;
    void scope.load(a).then(image => {
      if (active) setLoaded({ id, url: frameCanvas(a, image, a.clips.idle.frames[0]!).toDataURL() });
    }).catch(() => { /* Safe placeholder; art never blocks interaction. */ });
    return () => { active = false; scope.dispose(); };
  }, [id]);
  return loaded?.id === id ? loaded.url : fallback;
}

export function ItemIcon({ icon, item, rarityColor, size = 44 }: { icon: string; item?: ItemDef | null; rarityColor: string; size?: number }) {
  const classId = item?.classId ?? (item?.uniqueEncounterId ? session.profile?.character.activeClassId ?? "monk" : "");
  if (item && isHeroClass(classId)) return <EquippedItemIcon item={item} classId={classId} rarityColor={rarityColor} size={size} />;
  return <LegacyItemIcon icon={icon} rarityColor={rarityColor} size={size} />;
}

export function EmptySlotIcon({ slot, classId }: { slot: SlotId; classId: string }) {
  const weapon = session.content.snapshot.starterWeapons?.[classId];
  const icon = slot === "weapon" && weapon ? session.content.item(weapon).icon : SLOT_ICONS[slot];
  return <span className="item-icon item-icon-empty" aria-hidden="true">
    <img className="pixelated" src={iconUrl(icon)} width="24" height="24" alt="" />
  </span>;
}

export function RegionThumbnail({ zone }: { zone: ZoneDef }) {
  return <img className="region-thumbnail pixelated" alt="" loading="lazy"
    src={`${import.meta.env.BASE_URL}${sceneryFile(zoneScenery(zone))}`} width="54" height="40" />;
}

function EquippedItemIcon({ item, classId, rarityColor, size }: { item: ItemDef; classId: HeroClass; rarityColor: string; size: number }) {
  const ready = useRefinedHero(classId);
  const src = useMemo(() => gearIcon(gearSkin(item, classId)).toDataURL(), [item, classId, ready]);
  return <span className="item-icon" data-gear-skin={item.id} style={{ borderColor: rarityColor, width: size, height: size }}>
    <img className="pixelated" src={src} alt="" draggable={false} style={{ width: size * 0.82, height: size * 0.82 }} />
  </span>;
}

function LegacyItemIcon({ icon, rarityColor, size }: { icon: string; rarityColor: string; size: number }) {
  const fallback = useMemo(() => iconUrl(icon), [icon]);
  const src = useArt(`icons/${icon}`, fallback);
  return (
    <span className="item-icon" style={{ borderColor: rarityColor, width: size, height: size }}>
      <img className="pixelated" src={src} alt="" draggable={false} style={{ width: size * 0.68, height: size * 0.68 }} />
    </span>
  );
}

export function SpriteImage({ name, className, portrait = false, profile, equipment }: { name: string; className?: string; portrait?: boolean; profile?: Profile; equipment?: Profile["equipment"] }) {
  if (isHeroClass(name)) return <EquippedSprite name={name} className={className} portrait={portrait} profile={profile} equipment={equipment} />;
  const enemy = portrait && isRefinedEnemy(name) && asset(actorId(name));
  if (enemy) return <EnemyPortrait art={enemy} />;
  return <LegacySprite name={name} className={className} />;
}

export function EquippedSprite({ name, className, portrait, profile, equipment, appearance }: {
  name: HeroClass; className?: string; portrait: boolean; profile?: Profile; equipment?: Profile["equipment"]; appearance?: HeroAppearance;
}) {
  const look = appearance ?? (profile ? equippedAppearance(profile, session.content, equipment ?? profile.equipment, name) : starterAppearance(name, session.content));
  const dressed = Object.keys(look.slots).length > 0;
  const ready = useRefinedHero(name, dressed);
  const images = useMemo(() => {
    if (!dressed || !ready) {
      const file = import.meta.env.BASE_URL + "art/refined-pixel/portraits/" + name;
      return { atlas: file + "-idle.png", first: file + ".png" };
    }
    const atlas = portraitAtlas(name, look);
    const first = document.createElement("canvas"); first.width = actorPack[name]!.animations.idle.frame[0]! * REFINED_PIXEL_SCALE; first.height = atlas.height;
    first.getContext("2d")!.drawImage(atlas, 0, 0);
    return { atlas: atlas.toDataURL(), first: first.toDataURL() };
  }, [name, look.key, ready, dressed]);
  const appearanceKey = dressed && !ready ? name + ":bare" : look.key;
  if (portrait) return <AnimatedPortrait key={name} name={name} fallback={images.first} source={images.atlas} appearanceKey={appearanceKey} />;
  return <img className={`pixelated ${className ?? ""}`} data-appearance={appearanceKey} src={images.first} alt="" draggable={false} />;
}

function LegacySprite({ name, className }: { name: string; className?: string }) {
  const fallback = useMemo(() => spriteUrl(name, 4), [name]);
  const src = useArt(actorId(name), fallback);
  return <img className={`pixelated ${className ?? ""}`} src={src} alt="" draggable={false} />;
}

interface AtlasStep { x: number; y: number; duration: number }
function useAtlasMotion(image: RefObject<HTMLImageElement | null>, steps: AtlasStep[], disabled = false) {
  useEffect(() => {
    const node = image.current;
    if (!node || disabled || steps.length === 0) return;
    const total = steps.reduce((sum, step) => sum + step.duration, 0);
    let elapsed = 0;
    const frames = steps.map(step => {
      const keyframe = { transform: `translate(${-step.x}%,${-step.y}%)`, offset: elapsed / total, easing: "steps(1, end)" };
      elapsed += step.duration;
      return keyframe;
    });
    frames.push({ ...frames[frames.length - 1]!, offset: 1 });
    const animation = node.animate(frames, { duration: total, iterations: Infinity });
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    const sync = () => {
      if (preference.matches) { animation.pause(); animation.currentTime = 0; }
      else if (visible && !document.hidden) animation.play();
      else animation.pause();
    };
    const observer = new IntersectionObserver(entries => { visible = entries[0]?.isIntersecting ?? false; sync(); });
    observer.observe(node.parentElement!);
    preference.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    sync();
    return () => {
      observer.disconnect(); animation.cancel();
      preference.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [image, steps, disabled]);
}

function EnemyPortrait({ art }: { art: ArtAsset }) {
  const frame = art.frames[art.clips.idle.frames[0]!]!;
  return <span className="enemy-portrait" style={{ aspectRatio: art.width + "/" + art.height,
    "--foot-x": `${100 * art.anchor.x / art.width}%`, "--foot-y": `${100 * art.anchor.y / art.height}%` } as CSSProperties}>
    <img alt="" draggable={false} src={import.meta.env.BASE_URL + art.file}
      style={{ width: (100 * art.atlasWidth / art.width) + "%", height: (100 * art.atlasHeight / art.height) + "%",
        transform: `translate(${-100 * frame.x / art.atlasWidth}%,${-100 * frame.y / art.atlasHeight}%)` }} />
  </span>;
}

/** Portraits use the same timed frames and equipment as the combat rig. */
function AnimatedPortrait({ name, fallback, source, appearanceKey }: { name: string; fallback: string; source: string; appearanceKey: string }) {
  const clip = actorPack[name]!.animations.idle;
  const image = useRef<HTMLImageElement>(null);
  const [failed, setFailed] = useState(false);
  const steps = useMemo(() => clip.ms.map((duration, i) => ({ x: 100 * i / clip.ms.length, y: 0, duration })), [clip]);
  useAtlasMotion(image, steps, failed);
  return <span className="production-portrait" data-actor={name} data-appearance={appearanceKey} data-logical-height="48" data-visual-height={clip.frame[1]}
    style={{ "--frame-width": clip.frame[0], "--frame-height": clip.frame[1],
      "--foot-x": `${100 * clip.anchor[0]! / clip.frame[0]!}%`, "--foot-y": `${100 * clip.anchor[1]! / clip.frame[1]!}%` } as CSSProperties}>
    <span className="portrait-window">
      <img ref={image} className="pixelated" src={failed ? fallback : source} onError={() => setFailed(true)} alt={name} draggable={false}
        style={{ width: `${100 * (failed ? 1 : clip.ms.length)}%`, height: "100%" }} />
    </span>
  </span>;
}

export function NavIcon({ name }: { name: "adventure" | "character" | "gear" | "challenges" | "menu" | "book" | "update" | "lock" | "clan" | "party" | "leaderboard" | "skills" | "stats" | "cloud" | "forge" | "reset" }) {
  switch (name) {
    case "skills":
      return <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 1l4 4-4 4-4-4zM2 7h6v6H2zm14 0h6v6h-6zM9 17h6v6H9z"/>
        <path d="M5 11v4l7 3 7-3v-4m-7 7V7" stroke="currentColor" strokeWidth="2" fill="none" />
      </svg>;
    case "stats":
      return <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
        <path d="M2 14h5v7H2zM10 9h5v12h-5zM18 4h5v17h-5z"/>
      </svg>;
    case "cloud":
      return <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
        <path fillRule="evenodd" d="M5 19a5 5 0 0 1-1-10 8 8 0 0 1 15-1 5.6 5.6 0 0 1 0 11H5zm6-9-3 3-1-1 4-5 5 5-1 1-2-2v5h-2z"/>
      </svg>;
    case "forge":
      return <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
        <path d="M1 6h13V4h9v5h-2l-4 4H9L4 10zM10 13h6v3l4 2v3H6v-3l4-2z"/>
      </svg>;
    case "reset":
      return <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
        <path d="M5 5a10 10 0 1 1-2 11l2.5-1A7.3 7.3 0 1 0 7 7l3 3H2V2z"/>
      </svg>;
    case "party":
      return <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
        <path d="M9 3h6v7H9zM8 12h8l2 3v6H6v-6z" />
        <path opacity=".75" d="M2 6h5v5H2zm0 7h3l-1 2v4H0v-4zm15-7h5v5h-5zm2 7h3l2 2v4h-4v-4z" />
      </svg>;
    case "clan":
      return <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
        <path d="M4 3h2v18H4zM7 4h13l-3 4 3 4H7z" /><path opacity=".6" d="M8 14h9l-3 5-6-2z" />
      </svg>;
    case "leaderboard":
      return <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
        <path d="M9 10h6v11H9zM2 14h6v7H2zm14 3h6v4h-6zM12 1l1.5 2.5 3 .5-2.1 2.1.3 2.8-2.7-1.3-2.7 1.3.3-2.8L7.5 4l3-.5z"/>
      </svg>;
    case "adventure":
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
          <path fillRule="evenodd" d="M10 1h4v2h3l4 4v3h1v5h-1v2l-4 4h-3v1h-4v-1H7l-4-4v-3H2v-4h1V7l4-4h3zm-2 4L5 8v8l3 3h8l3-3V8l-3-3z"/>
          <path d="m17 7-3 7-4-4z"/><path opacity=".6" d="m7 17 3-7 4 4z"/>
        </svg>
      );
    case "character":
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
          <path fillRule="evenodd" d="M8 3h6l4 4v5l-3 3-3-2-4 1-3-3V7zm2 4-2 3 3 1 4-1V8l-3 1z"/>
          <path d="m7 14 5 1 4 2-3 4H2v-3zm10 1 4 3v3h-6l3-4z"/>
        </svg>
      );
    case "gear":
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
          <path d="M8 5V3l2-2h4l2 2v2h-2V4l-1-1h-2l-1 1v1zM4 6h16v5l-3 2h-3v-2h-4v2H7l-3-2z"/>
          <path opacity=".7" d="m3 13 3 2h4v2h4v-2h4l3-2v6l-3 2H6l-3-2z"/>
          <path d="M11 12h2v4h-2z"/>
        </svg>
      );
    case "challenges":
      return (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
          <path d="M3 3h18v2H3zm3 3h12v13l-6-3-6 3z" fillRule="evenodd"/>
          <path d="m12 7 3 3-3 4-3-4z" fill="var(--bg)"/>
          <path opacity=".65" d="m6 20 6-3 6 3v2l-6-3-6 3z"/>
        </svg>
      );
    case "menu":
      return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
        <path d="M9 6h11M9 12h11M9 18h11" />
        <path fill="currentColor" stroke="none" d="m5 4-2 2 2 2 2-2zm0 6-2 2 2 2 2-2zm0 6-2 2 2 2 2-2z" />
      </svg>;
    case "book":
      return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 6c-3-2-6-2.5-10-1v14c4-1.5 7-1 10 1 3-2 6-2.5 10-1V5c-4-1.5-7-1-10 1zm0 0v14M5 9l4 1m6 0 4-1" />
      </svg>;
    case "update":
      return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round">
        <path d="M12 2v13m-5-5 5 5 5-5M4 16v5h16v-5" />
      </svg>;
    case "lock":
      return <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
        <path fillRule="evenodd" d="M8 3h8v2h2v5h2v11H4V10h2V5h2V3zm1 3v4h6V6H9zm2 7v5h2v-5h-2z" />
      </svg>;
  }
}

export function MasteryIcon() {
  return <svg className="mastery-symbol" aria-hidden="true" viewBox="0 0 16 16" fill="currentColor">
    <path d="M8 0l4 5-4 5-4-5zM0 5l4 2 4 5 4-5 4-2-2 5-6 5-6-5z"/>
    <path fill="#f3e7cd" d="M8 2v5L6 5z"/>
  </svg>;
}

export function PushIcon() {
  return (
    <svg className="activity-icon" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
      <path d="M6 26 20 12M20 12l2-6 4-2-2 4-6 2M8 18l6 6M26 26 12 12M12 12 10 6 6 4l2 4 6 2M24 18l-6 6" />
    </svg>
  );
}

export function FarmIcon() {
  return (
    <svg className="activity-icon" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
      <path d="M16 28V14M16 16c-6 0-9-4-9-9 6 0 9 4 9 9zM16 18c0-6 4-9 9-9 0 6-4 9-9 9z" />
    </svg>
  );
}
