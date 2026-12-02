import { COCOON_MITTS_ART } from "./cocoonMitts";

/** Native pixel assets for the Darkwood review slice. Item keys are cosmetic lookups. */
export const DARKWOOD_WARRIOR_GEAR = [
    "iron_vow", "silkshroud_hood", "broodveil_coat", "shuttlegrips", "spindlewalk_boots", "loomstone_ring",
] as const;

export const DARKWOOD_WARRIOR_ATLAS = { file: "art/refined-pixel/warrior-darkwood-kit.png", width: 384, height: 64 };
export const DARKWOOD_ENEMY_ART: Readonly<Record<string, string>> = {
    spider: "art/refined-pixel/enemies/spider-darkwood.png",
    shuttlewidow: "art/refined-pixel/enemies/shuttlewidow-darkwood.png",
};
export const DARKWOOD_IMPACT_ART: Readonly<Record<string, string>> = {
    warrior_impact: "art/refined-pixel/vfx/iron-impact.png",
    warrior_impact_crit: "art/refined-pixel/vfx/iron-impact-crit.png",
};

export function darkwoodIllustration(classId: string, itemId: string): string | undefined {
    if (itemId === "cocoon_mitts") return COCOON_MITTS_ART;
    return classId === "warrior" && DARKWOOD_WARRIOR_GEAR.some(id => id === itemId) ? `darkwood_${itemId}` : undefined;
}
