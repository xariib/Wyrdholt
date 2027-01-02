import { Sprite, type Container } from "pixi.js";
import { quietCombat } from "../platform/combatMotion";
import { realmCuts } from "../art/realmCuts";
import { chargeId, gestureId, type RealmCut } from "../art/realmGestures";
import type { ArtId, Pose } from "../art/types";
import type { EffectPoint } from "./attackEffects";
import type { TextureBank, SpriteTextures } from "./textures";

const melee = new Set(["wolf","brute","icebound","tide_lancer","thorn_rat","briar_squire","harvest_hart","aurora_stag","boar", "boar_elite", "hound", "warden", "warlord", "golem", "firn_wolf",
  "pass_guard", "reef_crab", "reef_warden", "glass_fox", "veil_knight", "wake_crow", "gallows_knight"]);

function mounted(bank: TextureBank, id: ArtId, sprite: Sprite) {
  const tex = bank.optional(id);
  if (!tex?.asset) return;
  sprite.anchor.set(tex.anchorX / tex.width, tex.anchorY / tex.height);
  sprite.scale.set(tex.scale);
  return tex;
}

/** Disposable actor children. The scene TextureBank owns both shared sources. */
export class RealmGesture {
  private readonly rear = new Sprite();
  private readonly light = new Sprite();
  private anatomy?: SpriteTextures;
  private flare?: SpriteTextures;
  private readonly closes: boolean;
  private constructor(private readonly cut: RealmCut, private readonly bank: TextureBank, root: Container, aura: Sprite) {
    this.closes = melee.has(cut.sprite);
    this.rear.visible = this.light.visible = false;
    root.addChildAt(this.rear, root.getChildIndex(aura));
    root.addChild(this.light);
    this.anatomy = mounted(bank, gestureId(cut), this.rear);
    if (!quietCombat()) this.flare = mounted(bank, chargeId(cut.region), this.light);
  }

  static forActor(region: string, sprite: string, bank: TextureBank, root: Container, aura: Sprite) {
    const cut = realmCuts.find(c => c.region === region && c.sprite === sprite);
    return cut && new RealmGesture(cut, bank, root, aura);
  }

  /** Reach the hero's leading edge, giving ground if the hero also steps in.
   * Keep the multi-enemy lanes open for followers and additional casters. */
  approach(distance: number, elapsed: number, timing: readonly number[]) {
    if (!this.closes) return 0;
    const wind = timing[0]!, contact = timing[1]!;
    const reach = Math.max(0, distance + this.cut.contact[0] - 6);
    const t = elapsed < wind
      ? Math.max(0, (elapsed / wind - .48) / .52)
      : 1 - Math.min(1, Math.max(0, (elapsed - wind - contact) / (timing[2]! + timing[3]!)));
    return reach * t * t * (3 - 2 * t);
  }

  sample(pose: Pose, key: number, elapsed: number, timing: readonly number[], quiet: boolean,
    held: boolean, hit?: EffectPoint): EffectPoint | undefined {
    const attack = pose === "attack";
    let progress = 0;
    if (attack && !held) {
      let local = elapsed;
      for (let i = 0; i < key; i++) local -= timing[i]!;
      progress = Math.max(0, Math.min(.999, local / Math.max(1, timing[key]!)));
    }
    const cel = attack ? 4 + 2 * key + (progress >= .5 ? 1 : 0)
      : pose === "idle" ? key : pose === "hit" ? 12 + key : 14 + key;
    this.anatomy ??= mounted(this.bank, gestureId(this.cut), this.rear);
    const rear = this.anatomy?.frames[cel];
    this.rear.visible = !!rear;
    if (rear) this.rear.texture = rear.normal;
    this.light.visible = false;
    if (!attack || quiet || held || key > 2) return;
    this.flare ??= mounted(this.bank, chargeId(this.cut.region), this.light);
    const f = key === 0 ? Math.floor(progress * 5) : key === 1 ? 5 + Math.floor(progress * 3) : 8 + Math.floor(progress * 2);
    const frame = this.flare?.frames[f];
    const point = key === 0 ? this.cut.windup : this.cut.contact;
    if (frame) {
      this.light.visible = true;
      this.light.texture = frame.normal;
      // The spider already sends a venom glob. Do not double the projectile.
      if (key > 0 && hit && this.cut.sprite !== "spider") {
        const travel = key === 1 ? Math.min(1, progress * 1.65) : 1;
        this.light.position.set(Math.round(point[0] + (hit[0] - point[0]) * travel),
          Math.round(point[1] + (hit[1] - point[1]) * travel));
      } else this.light.position.set(...point);
    }
    return key === 1 && this.closes ? point : undefined;
  }
}
