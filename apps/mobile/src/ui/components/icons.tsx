import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import { spriteDataUrl, spriteCanvas } from "../../render/pixelArt";


import { actorPack } from "../../art/darkwood";
import type { ItemDef } from "@emberbound/shared-types";
import type { Profile } from "@emberbound/game-core";
import { session } from "../../game/session";
import { starterAppearance, equippedAppearance, gearSkin, isHeroClass, type HeroClass } from "../../art/gearSkins";
import { gearIcon, portraitAtlas } from "../../art/gearArt";
import { loadRefinedHero, refinedReady, REFINED_PIXEL_SCALE } from "../../art/refinedPixelArt";
import { ICONS } from "../../art/placeholderIcons";
import { asset, actorId } from "../../art/manifest";
import { ArtScope, frameCanvas } from "../../art/load";
import type { ArtId } from "../../art/types";

const cache = new Map<string, string>();

function useRefinedHero(name: HeroClass): boolean {
  const [ready, setReady] = useState(() => refinedReady(name));
  useEffect(() => {
    let active = true; setReady(refinedReady(name));
    void loadRefinedHero(name).then(() => { if (active) setReady(true); }).catch(() => {});
    return () => { active = false; };
  }, [name]);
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
  if (item && isHeroClass(item.classId ?? "")) return <EquippedItemIcon item={item} rarityColor={rarityColor} size={size} />;
  return <LegacyItemIcon icon={icon} rarityColor={rarityColor} size={size} />;
}

function EquippedItemIcon({ item, rarityColor, size }: { item: ItemDef; rarityColor: string; size: number }) {
  const ready = useRefinedHero(item.classId as HeroClass);
  const src = useMemo(() => gearIcon(gearSkin(item, item.classId as HeroClass)).toDataURL(), [item, ready]);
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
  return <LegacySprite name={name} className={className} />;
}

function EquippedSprite({ name, className, portrait, profile, equipment }: { name: HeroClass; className?: string; portrait: boolean; profile?: Profile; equipment?: Profile["equipment"] }) {
  const ready = useRefinedHero(name);
  const look = profile ? equippedAppearance(profile, session.content, equipment ?? profile.equipment, name) : starterAppearance(name, session.content);
  const images = useMemo(() => {
    const atlas = portraitAtlas(name, look);
    const first = document.createElement("canvas"); first.width = actorPack[name]!.animations.idle.frame[0]! * (ready ? REFINED_PIXEL_SCALE : 1); first.height = atlas.height;
    first.getContext("2d")!.drawImage(atlas, 0, 0);
    return { atlas: atlas.toDataURL(), first: first.toDataURL() };
  }, [name, look.key, ready]);
  if (portrait) return <AnimatedPortrait key={name} name={name} fallback={images.first} source={images.atlas} appearanceKey={look.key} />;
  return <img className={`pixelated ${className ?? ""}`} data-appearance={look.key} src={images.first} alt="" draggable={false} />;
}

function LegacySprite({ name, className }: { name: string; className?: string }) {
  const fallback = useMemo(() => spriteUrl(name, 4), [name]);
  const src = useArt(actorId(name), fallback);
  return <img className={`pixelated ${className ?? ""}`} src={src} alt="" draggable={false} />;
}

/** One atlas, no React frame loop; pause hidden portraits and respect reduced motion. */
function AnimatedPortrait({ name, fallback, source, appearanceKey }: { name: string; fallback: string; source: string; appearanceKey: string }) {
  const clip = actorPack[name]!.animations.idle;
  const image = useRef<HTMLImageElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const node = image.current;
    if (!node || failed) return;
    const total = clip.ms.reduce((sum, ms) => sum + ms, 0);
    let elapsed = 0;
    const frames = clip.ms.map((ms, i) => {
      const keyframe = { transform: `translateX(${-i * clip.frame[0]! * 3}px)`, offset: elapsed / total, easing: "steps(1, end)" };
      elapsed += ms;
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
  }, [clip, failed]);
  return <span className="production-portrait" data-actor={name} data-appearance={appearanceKey} data-logical-height="48" data-visual-height={clip.frame[1]}>
    <span className="portrait-window" style={{ width: clip.frame[0]! * 3, height: clip.frame[1]! * 3,
      "--foot-x": `${clip.anchor[0]! * 3}px`, "--foot-y": `${clip.anchor[1]! * 3}px` } as CSSProperties}>
      <img ref={image} className="pixelated" src={failed ? fallback : source} onError={() => setFailed(true)} alt={name} draggable={false}
        style={{ width: clip.frame[0]! * 3 * (failed ? 1 : clip.ms.length), height: clip.frame[1]! * 3 }} />
    </span>
  </span>;
}

export function NavIcon({ name }: { name: "adventure" | "character" | "gear" | "challenges" | "menu" | "book" }) {
  switch (name) {
    case "adventure":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="9" />
          <path d="M15.5 8.5 13.5 13.5 8.5 15.5 10.5 10.5z" fill="currentColor" stroke="none" />
        </svg>
      );
    case "character":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor">
          <circle cx="12" cy="7.5" r="4" />
          <path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8z" />
        </svg>
      );
    case "gear":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor">
          <path d="M9 3h6a2 2 0 0 1 2 2v1h1a3 3 0 0 1 3 3v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a3 3 0 0 1 3-3h1V5a2 2 0 0 1 2-2zm0 3h6V5H9zm-3 6v2h12v-2z" />
        </svg>
      );
    case "challenges":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor">
          <path d="M3 8l4.5 3.5L12 4l4.5 7.5L21 8l-2 10H5z" />
          <rect x="5" y="19" width="14" height="2" rx="1" />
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
  }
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
