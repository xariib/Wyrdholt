import type { CombatEvent } from "@emberbound/shared-types";
import type { ArtAsset } from "./types";

// Triggered gear effects share a single sheet. Passive bonuses require no textures.
const names = ["thorn", "venom", "ember", "echo", "ward", "blood", "storm", "sand", "oath", "phoenix"] as const;
type LoreCue = typeof names[number];
const reactions: Readonly<Record<string, LoreCue>> = {
  rune_thorns: "thorn", rune_venom: "venom", rune_embers: "ember", rune_hunger: "blood", rune_echoes: "echo",
  relic_bloodfang: "blood", relic_thornheart: "thorn", relic_stormglass: "storm", relic_ashenHourglass: "sand",
  relic_moonstone: "ward", relic_phoenixFeather: "phoenix",
  word_brierCrown: "thorn", word_cinderVeil: "ward", word_duskFeast: "blood", word_strikingGlass: "sand",
  word_rootsong: "oath", word_twinFangs: "venom", word_wildfire: "ember", word_winterKeep: "echo",
  word_blackSun: "blood", word_warmHearth: "ward", word_graveToll: "echo", word_wovenOath: "oath",
};

export function loreClip(id: unknown): LoreCue | undefined {
  return typeof id === "string" && Object.hasOwn(reactions, id) ? reactions[id] : undefined;
}

/** Damage over time uses one cue on application. Ticks retain their pip and numbers. */
export function loreCue(event: CombatEvent): LoreCue | undefined {
  switch (event.type) {
    case "status": return loreClip(event.status);
    case "hit": return event.phoenix === 1 ? "phoenix" : loreClip(event.via);
    case "heal": return Number(event.eff) > 0 ? loreClip(event.via) : undefined;
    case "ward": return Number(event.amt) > 0 ? loreClip(event.via) : undefined;
    default: return;
  }
}

const width = 46, height = 40, anchor = { x: 23, y: 25 };
export const loreClips: ArtAsset[] = names.map((cue, row) => {
  const frames = Array.from({ length: 8 }, (_, i) => ({ x: i * width, y: row * height, durationMs: cue === "phoenix" ? 65 : 38 }));
  const clip = { frames: frames.map((_, i) => i), loop: false };
  return {
    id: `vfx/lore/${cue}`, file: "art/refined-pixel/vfx/lore.png",
    width, height, anchor, atlasWidth: 8 * width, atlasHeight: names.length * height,
    approved: true, pixelsPerUnit: 1, facing: "right",
    attachments: { head: anchor, chest: anchor, feet: anchor }, frames,
    clips: { idle: clip, attack: clip, hit: clip, death: clip },
  };
});
