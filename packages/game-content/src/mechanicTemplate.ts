import type { MechanicDef } from "@emberbound/shared-types";

// A finisher's ID selects its combat behavior. Only ordinary mechanics can
// receive generated identifiers from item families or legacy talent builders.
type TemplateKind = Exclude<MechanicDef["kind"], "path_finisher">;
export type MechanicTemplate = {
  [K in TemplateKind]: Omit<Extract<MechanicDef, { kind: K }>, "id">
}[TemplateKind];

export function withMechanicId(source: MechanicDef, id: string): MechanicDef {
  if (source.kind === "path_finisher") throw new Error("Cannot assign a path finisher to gear");
  return { ...source, id };
}
