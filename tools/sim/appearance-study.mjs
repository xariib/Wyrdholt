// node --import tsx tools/sim/appearance-study.mjs [--groups]
// The only page is a blank, intercepted Playwright fixture. No game session,
// saves, live server, external requests, screenshots or generated files.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { build } from "esbuild";
import { chromium } from "playwright";
import { CONTENT } from "@emberbound/game-content";
import { canUseItem, ContentIndex, createInstance, createProfile, serializeSave } from "@emberbound/game-core";
import { equippedAppearance, gearSkin, GEAR_SLOTS, HERO_CLASSES, heroAttackName } from "../../apps/mobile/src/art/gearSkins.ts";

const catalog = new ContentIndex(CONTENT).forFightVersion("emberbound-content/0.28.0-class-identity");
assert.equal(catalog.hash, "7ecf8165007ab03c298c1af7bf9ee51df5fa3b7c6cbd7f806991215483e020a0");
const print = row => console.log(JSON.stringify(row));
const keys = new Set();
function fixture(cls) {
  const alternate = cls === "mage" ? "monk" : "mage";
  const p = createProfile(catalog, { name: "Look", masterSeed: 17, nowWallMs: 0,
    activeClassId: cls, alternateClassId: alternate });
  const items = catalog.snapshot.items.filter(i => canUseItem(i, cls) && (!i.uniqueEncounterId || i.uniqueZoneId));
  assert.equal(items.length, 240);
  const copies = items.map(i => createInstance(p, i.id, { isNew: false }));
  const saved = serializeSave(p, 0);
  assert.equal(heroAttackName(equippedAppearance(p, catalog)), "unarmed");
  const skins = items.map((item, n) => {
    const equipment = { [item.slot]: copies[n].id };
    const look = equippedAppearance(p, catalog, equipment, cls);
    const skin = gearSkin(item, cls);
    assert.deepEqual(look.slots, { [item.slot]: skin });
    assert.equal(skin.id, cls + "/" + item.id);
    assert.equal(skin.slot, item.slot);
    assert.equal(heroAttackName(look), item.slot === "weapon" ? cls : "unarmed");
    assert.deepEqual(equippedAppearance(p, catalog, equipment, alternate).slots, {});
    const wrong = GEAR_SLOTS.find(slot => slot !== item.slot);
    assert.deepEqual(equippedAppearance(p, catalog, { [wrong]: copies[n].id }).slots, {});
    const pinned = { ...copies[n], id: 10000 };
    assert.deepEqual(equippedAppearance(p, catalog, { [item.slot]: pinned.id }, cls, [pinned]), look);
    assert(!keys.has(look.key));
    keys.add(look.key);
    return skin;
  });
  assert.equal(serializeSave(p, 0), saved);
  return { cls, skins, slots: GEAR_SLOTS };
}
const fixtures = HERO_CLASSES.map(fixture);
assert.equal(keys.size, 960);

// Bundle the same modules as production without creating a dev server or cache.
const bundle = await build({
  stdin: { resolveDir: resolve("apps/mobile/src/art"), contents: `
    export { gearAtlas, gearIcon, portraitAtlas } from "./gearArt";
    export { asset } from "./manifest";
    export { heroAnimationAsset } from "./heroAnimation";
    export { loadRefinedHero, refinedItems } from "./refinedPixelAssets";` },
  bundle: true, write: false, format: "iife", globalName: "art", define: { "import.meta.env.BASE_URL": '"/"' },
});
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH, args: ["--disable-gpu"] });
const rows = [];
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin !== "http://127.0.0.1") return route.abort();
    if (url.pathname === "/") return route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Look</title>" });
    if (!/^\/art\/refined-pixel\/[\w-]+\.png$/.test(url.pathname)) return route.abort();
    return route.fulfill({ path: resolve("apps/mobile/public", url.pathname.slice(1)), contentType: "image/png" });
  });
  await page.goto("http://127.0.0.1/");
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  print({ browser: browser.version(), catalog: catalog.snapshot.contentVersion, keys: keys.size });
  for (const fixture of fixtures) {
    const records = await page.evaluate(async ({ cls, skins, slots }) => {
      const { asset, heroAnimationAsset, gearAtlas, portraitAtlas, gearIcon, loadRefinedHero, refinedItems } = window.art;
      await loadRefinedHero(cls);
      const poses = ["", "/attack", "/hit", "/death"].map(p => heroAnimationAsset(asset("characters/" + cls + p)));
      const common = Object.fromEntries(slots.map(slot => [slot, skins.find(s => s.slot === slot && s.tier === 0)]));
      const result = [];
      function pixels(canvas, frameWidth = canvas.width) {
        const rgba = canvas.getContext("2d").getImageData(0, 0, frameWidth, canvas.height).data;
        canvas.width = 0;
        return new Uint32Array(rgba.buffer);
      }
      async function digest(data) {
        const bytes = await crypto.subtle.digest("SHA-256", data);
        return Array.from(new Uint8Array(bytes), x => x.toString(16).padStart(2, "0")).join("");
      }
      const changes = (a, b) => {
        if (a.length !== b.length) throw Error("Mismatched geometry");
        let count = 0;
        for (let n = 0; n < a.length; n++) if (a[n] !== b[n]) count++;
        return count;
      };
      for (const slot of slots) {
        const other = { ...common };
        delete other[slot];
        const make = slots => ({ classId: cls, slots, key: Object.values(slots).map(s => s.id).join("|") });
        const width = poses[0].width * 2;
        const without = pixels(gearAtlas(poses[0], make(other)), width);
        for (const skin of skins.filter(s => s.slot === slot)) {
          if (skin.nativeOverride && !refinedItems.has(cls + "/" + skin.nativeOverride)) throw Error(skin.id + " missing override");
          const look = make({ ...other, [slot]: skin });
          const icon = pixels(gearIcon(skin));
          const layer = pixels(gearAtlas(poses[0], look, slot), width);
          if (!icon.some(Boolean) || !layer.some(Boolean)) throw Error(skin.id + " empty icon or layer");
          const portrait = pixels(portraitAtlas(cls, look));
          const idle = gearAtlas(poses[0], look);
          const first = idle.getContext("2d").getImageData(0, 0, width, idle.height);
          const diff = changes(new Uint32Array(first.data.buffer), without);
          if (changes(pixels(idle), portrait)) throw Error(skin.id + " portrait mismatch");
          const hashes = [await digest(portrait)];
          for (const pose of poses.slice(1)) hashes.push(await digest(pixels(gearAtlas(pose, look))));
          result.push({ cls, slot, id: skin.id.slice(cls.length + 1), diff, icon: await digest(icon),
            idle: hashes[0], worn: hashes.join("/"), frames: poses.reduce((sum, p) => sum + p.frames.length, 0) });
        }
      }
      return result;
    }, fixture);
    rows.push(...records);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}

function groups(entries, field) {
  const map = new Map();
  for (const row of entries) {
    const key = [row.cls, row.slot, row[field]].join("/");
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(row.id);
  }
  return [...map.values()];
}
assert.equal(rows.length, 960);
for (const slot of [...GEAR_SLOTS, "all"]) {
  const entries = rows.filter(r => slot === "all" || r.slot === slot);
  const counts = entries.map(r => r.diff);
  const worn = groups(entries, "worn");
  print({ slot, ids: entries.length, icons: groups(entries, "icon").length, idle: groups(entries, "idle").length,
    worn: worn.length, shared: worn.filter(ids => ids.length > 1).length,
    visibleFirstFramePixels: [Math.min(...counts), Math.max(...counts)], hidden: entries.filter(r => r.diff === 0).map(r => r.id) });
}
for (const cls of HERO_CLASSES) {
  const bySlot = GEAR_SLOTS.map(slot => {
    const list = rows.filter(r => r.cls === cls && r.slot === slot);
    return [slot, [list.length, groups(list, "worn").length]];
  });
  print({ cls, designsAndLooks: Object.fromEntries(bySlot) });
}
const shared = groups(rows, "worn").filter(ids => ids.length > 1);
const byId = new Map(rows.map(row => [row.id, row]));
const split = shared.filter(group => new Set(group.map(id => byId.get(id).icon)).size > 1);
print({ frames: rows.reduce((n, r) => n + r.frames, 0), sharedLooksWithDifferentIcons: split.length,
  largest: Math.max(...shared.map(g => g.length)), example: shared[0], differentIcons: split[0] });
if (process.argv.includes("--groups")) for (const ids of shared) print({ shared: ids });
