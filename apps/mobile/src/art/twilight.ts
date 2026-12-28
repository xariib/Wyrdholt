import type { SceneryId } from "./scenery";

// Shadow, reflected sky, ground. Paint once on the cached scenery, before actors and effects.
type Light = readonly [string, string, string];
const lights: Record<SceneryId | "village", Light> = {
  greenfields: ["#150d22", "#9d3134", "#1a1120"],
  darkwood: ["#090817", "#343154", "#100d19"],
  ashen: ["#210c1f", "#9d2326", "#160c17"],
  wisp_fen: ["#140e24", "#334155", "#110e19"],
  cinder_spire: ["#140a1b", "#6b152b", "#120a19"],
  frostveil_peaks: ["#0f1023", "#41314e", "#161423"],
  sunken_kingdom: ["#100d23", "#343252", "#0c1021"],
  worldtree: ["#170e1b", "#912615", "#130918"],
  hollow_realm: ["#150919", "#7c193e", "#100918"],
  village: ["#1e0e22", "#561a35", "#1b1020"],
};

export function twilight(canvas: HTMLCanvasElement, zone: keyof typeof lights, ground: number) {
  const c = canvas.getContext("2d")!;
  const [ink, sky, earth] = lights[zone];
  const village = zone === "village";
  const { width, height } = canvas;
  c.save();
  c.globalCompositeOperation = "multiply";
  const falloff = c.createLinearGradient(0, 0, 0, ground);
  falloff.addColorStop(0, ink + "b8");
  falloff.addColorStop(village ? .16 : .52, sky + "58");
  falloff.addColorStop(.83, earth + (village ? "65" : "4c"));
  falloff.addColorStop(1, earth + "47");
  c.fillStyle = falloff;
  c.fillRect(0, 0, width, height);
  c.restore();
}
