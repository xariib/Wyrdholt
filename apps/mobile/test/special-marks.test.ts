import { describe, expect, it } from "vitest";
import { CONTENT } from "@emberbound/game-content";
import { ContentIndex, collectionSource } from "@emberbound/game-core";
import { specialMark } from "../src/ui/components/specialGear";

const content = new ContentIndex(CONTENT);
describe("special gear identities", () => {
  it("uses a distinct silhouette per special drop family or named power, separate from set crests", () => {
    const paths = new Map<string,string>();
    for (const item of CONTENT.items) {
      const mark = specialMark(item);
      const {kind, base} = collectionSource(content, item);
      if (item.gearSetId || (kind === "ordinary" && !item.effect)) {
        expect(mark, item.id).toBeUndefined();
        continue;
      }
      expect(mark, item.id).toBeDefined();
      const id = base.signature?.source ?? base.uniqueEncounterId ?? base.huntId ?? base.dungeonId ?? base.effect?.name;
      const family = kind + "/" + id;
      expect(mark!.path).toMatch(/^M/);
      expect(mark!.color).toMatch(/^#[a-f0-9]{6}$/);
      if (paths.has(family)) expect(mark!.path, item.id).toBe(paths.get(family));
      else paths.set(family, mark!.path);
      if (item.promotionBase) expect(mark).toEqual(specialMark(base));
      if (kind === "ordinary") expect(mark!.name).toBe(item.effect!.name);
      else if (kind === "unique") {
        const zone = CONTENT.zones.find(z => z.uniqueEncounter?.id === item.uniqueEncounterId);
        expect(zone!.uniqueEncounter!.name).toContain(mark!.name);
      } else expect(collectionSource(content, item).label).toContain(mark!.name);
    }
    expect(new Set(paths.values()).size).toBe(paths.size);
  });
});
