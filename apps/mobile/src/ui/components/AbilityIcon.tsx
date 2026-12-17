import { skillArt } from "../../art/skillArt";

/** Paired with an ability name on the enclosing control or heading. */
export function AbilityIcon({ id }: { id: string }) {
  return <span className="ability-icon" aria-hidden="true">
    <img className="pixelated" src={skillArt(id)} width="24" height="24" alt="" draggable={false} />
  </span>;
}
