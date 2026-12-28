// node --import tsx tools/visual/path-study-art/check.mjs
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mobileRevision } from "../path-study-ui/site.mjs";
import { PALETTE } from "../../../apps/mobile/src/render/pixelArt.ts";
import { playerFor } from "../../fixtures/veteran.mjs";
import { candidate, study } from "../../sim/path-study/catalogs.mjs";
import { finisherGlyphs, isFinisher } from "./glyphs.ts";
import { FinisherArt } from "./finisherArt.ts";
import { placeLabels } from "./labelLayout.ts";
import { floaterStudy } from "./floaters.mjs";

const shapes = new Set();
for (const [id, glyph] of Object.entries(finisherGlyphs)) {
  const rows = glyph.split(" ");
  assert.equal(rows.length, 12, id);
  for (const row of rows) {
    assert.equal(row.length, 12, id);
    for (const pixel of row) assert(pixel === "." || PALETTE[pixel], id + " palette");
  }
  shapes.add(glyph.replace(/[^. ]/g, "#"));
}
assert.equal(shapes.size, 16, "Every silhouette must be distinct");
assert(!isFinisher("constructor"));
assert(!isFinisher("wildfire")); // Existing mastery, not this study's finisher.

// Integer-pixel geometry on a 320px scene, including the first and last formation slots.
function probe() {
  const ink = {
    commands: [],
    clear() { this.commands = []; return this; },
    rect(x, y, w, h) {
      assert([x,y,w,h].every(Number.isInteger) && w > 0 && h > 0);
      assert(x >= 0 && x + w <= 160 && y >= 0 && y + h <= 104, [x, y, w, h].join());
      this.commands.push([x,y,w,h]);
      return this;
    },
    fill(color) {
      assert.match(color, /^#[0-9a-f]{6}$/i);
      this.commands.push(color);
      return this;
    },
  };
  return new FinisherArt(ink, id => ({ hero:[20,100], hero1:[36,100], e0:[76,100], e1:[99,100], e2:[122,100] })[id]);
}

const visited = new Set();
let groups = 0;
for (const cls of ["warrior", "mage", "ranger", "monk"]) {
  for (let branch = 0; branch < 4; branch++) {
    const id = study.talentTrees.get(cls).branches[branch].nodes.at(-1).mechanic.id;
    assert(isFinisher(id), id);
    visited.add(id);
    const profile = playerFor(candidate, study, cls, 4001, { branch, level:40, rank:20, rarity:"legendary" });
    for (const zone of ["wisp_fen", "cinder_spire"])
      Object.assign(profile.adventure.zones[zone], { unlocked:true, cleared:true, bestStage:20, completions:1 });
    const before = JSON.stringify(profile);
    for (const target of [{zoneId:"ashen_mountains",stageIndex:19},{zoneId:"cinder_spire",stageIndex:9}]) {
      const { events } = candidate.prepareSparringFight(profile, study, target);
      const start = events.find(e => e.type === "status" && e.status === id);
      const release = events.find(e => e.type === "status_end" && e.status === id);
      assert(start && release && start.t < release.t && release.reason === "release", id);
      const hits = events.filter(e => e.type === "hit" && e.t === release.t && e.via === id);
      const counts = {};
      for (const hit of hits) counts[hit.tgt] = (counts[hit.tgt] ?? 0) + 1;
      assert(hits.length > 0);
      if (Object.keys(counts).length > 1) groups++;
      for (const quiet of [false,true]) {
        const art = probe();
        art.event(start, 0, true);
        art.draw(0, quiet);
        const first = art.ink.commands;
        assert(first.length > 0);
        art.draw(100, quiet);
        if (quiet) assert.strictEqual(first, art.ink.commands);
        else assert.notDeepEqual(first, art.ink.commands, id);
        // Haste and delay change the scheduled attack after the original tell.
        art.draw(start.until - start.t + 500, quiet);
        assert.equal(art.snapshot().windup[0]?.id, id);
        for (const e of events) if (e.t === release.t) art.event(e, 5000);
        assert.deepEqual(art.snapshot(), { windup:[], impact:[{src:"hero",id,targets:counts}] });
        for (let dt=0; dt<420; dt+=60) {
          art.draw(5000 + dt, quiet);
          assert(art.ink.visible && art.ink.commands.length > 0);
        }
        art.draw(5420, quiet);
        assert(!art.ink.visible);
        art.settle();
        for (const e of events) if (e.t <= release.t) art.event(e, 8000, true);
        art.draw(8000, quiet);
        assert(!art.ink.visible, "No stale strike on resume");
      }
    }
    assert.equal(JSON.stringify(profile), before);
  }
}
assert.equal(visited.size, 16);
assert(groups > 0);
const cancelled = probe();
for (const src of ["hero", "hero1"])
  cancelled.event({ type:"status", status:"finisher_wildfire", src, tgt:src }, 0);
cancelled.event({ type:"death", actor:"hero" }, 100);
assert.deepEqual(cancelled.snapshot().windup, [{src:"hero1", id:"finisher_wildfire"}]);
cancelled.event({ type:"status_end", status:"finisher_wildfire", src:"hero1", tgt:"hero1", reason:"timeout" }, 200);
cancelled.draw(200, false);
assert(!cancelled.ink.visible);
console.log("PASS", visited.size, "paths, two real sparring encounters, normal and reduced motion,", groups, "multi-target releases");

// Host geometry in logical pixels, with and without the short viewport's vertical crop.
const plugin = floaterStudy();
const renderer = "apps/mobile/src/render/CombatRenderer.ts";
const source = execFileSync("git", ["show", mobileRevision + ":" + renderer], { encoding: "utf8" });
assert.match(plugin.transform(source, "/" + renderer).code, /placeLabels\(this\.floaters/);
assert.equal(plugin.transform("untouched", "/apps/mobile/src/render/productionMotion.ts"), undefined);

function label(x, y, digits, size) {
  const node = {
    x, y, visible: true, children: [{ x:(digits - 1) * 4 }],
    position: { set(left, top) { node.x = left; node.y = top; } },
    scale: { x:size, set(value) { this.x = value; } },
  };
  return { actor:{ baseX:x }, node };
}
for (const width of [160, 180, 195, 206]) {
  for (const top of [27, 65]) {
    const labels = Array.from({length:40}, (_, i) =>
      label([29,76,99,122][i % 4], 95 + (i % 8), 3 + i % 7, i % 2 + 1));
    placeLabels(labels, width, top);
    const seen = [];
    for (const {node} of labels.filter(f => f.node.visible)) {
      const {x,y,scale} = node;
      const right = x + (node.children[0].x + 5) * scale.x, bottom = y + 7 * scale.x;
      assert(x >= 0 && right <= width && y >= top && bottom <= 102);
      assert(seen.every(b => x > b.right || right < b.x || y > b.bottom || bottom < b.y));
      seen.push({x,y,right,bottom});
    }
    assert(labels.at(-1).node.visible && seen.length < labels.length);
  }
}
const critical = label(80, 77, 4, 2);
placeLabels([critical], 160, 65);
assert(critical.node.visible && critical.node.scale.x === 1);
console.log("PASS 40 simultaneous labels, four widths, compressed criticals, full and cropped combat");
