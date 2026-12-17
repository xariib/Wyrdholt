import type { SoloBossDef } from "@emberbound/shared-types";
import { sceneryFile, zoneScenery, type SceneryId } from "../../art/scenery";
import { session } from "../../game/session";
import { SpriteImage } from "./icons";

type Interior = "archive" | "armory";
const classScenes: Record<string, SceneryId> = { monk: "greenfields", warrior: "ashen", ranger: "darkwood", mage: "wisp_fen" };

export function classScene(id: string): SceneryId { return classScenes[id] ?? "greenfields"; }

export function MenuBackdrop({ scene }: { scene: SceneryId | Interior }) {
  const file = scene === "archive" || scene === "armory" ? "art/interiors/" + scene + ".png" : sceneryFile(scene);
  return <img className="menu-backdrop" alt="" draggable={false} src={import.meta.env.BASE_URL + file} />;
}

export function EncounterHeading({ boss, title = boss.name, detail, minor }: { boss: SoloBossDef; title?: string; detail?: string; minor?: boolean }) {
  const Heading = minor ? "h3" : "h2";
  const zone = session.content.zone(boss.unlockZoneId);
  return <header className="encounter-heading quarry-heading">
    <MenuBackdrop scene={zoneScenery(zone)} />
    <div><Heading>{title}</Heading>{detail && <span className="encounter-detail">{detail}</span>}</div>
    <span className="hunt-figure" aria-hidden="true"><SpriteImage name={boss.sprite} portrait /></span>
  </header>;
}

export function SheetBack({ label, onBack }: { label: string; onBack: () => void }) {
  return <button type="button" className="btn ghost sheet-back" aria-label={label} onClick={onBack}>
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m14 5-7 7 7 7" /></svg>
  </button>;
}
