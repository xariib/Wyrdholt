// Bind the isolated trial catalog and the worker to the same scratch engine.
// All substitutions below are limited to Vite's local, disposable QA build.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve, sep } from "node:path";
import { build } from "vite";
import { floaterStudy } from "../path-study-art/floaters.mjs";

// The raw UI, including save loading and both workers, must still use the
// pre-integration contracts. Never apply the study twice to the shipped UI.
export const mobileRevision = "8aec14b1319a85e1f81be977f211957d07813a32";

function studyMobile(folder) {
  const entries = execFileSync("git", ["ls-tree", "-r", "--name-only", mobileRevision, "--",
    "apps/mobile/index.html", "apps/mobile/src", "apps/mobile/public/art/darkwood/animation_meta.json",
    "packages/shared-types/src"],
    { encoding: "utf8" }).trim().split("\n");
  const blobs = execFileSync("git", ["cat-file", "--batch"], {
    input: entries.map(path => mobileRevision + ":" + path + "\n").join(""), maxBuffer: 8 * 1024 * 1024,
  });
  const root = resolve(folder, "apps/mobile");
  let cursor = 0;
  for (const path of entries) {
    const newline = blobs.indexOf(10, cursor);
    const [, type, size] = blobs.toString("utf8", cursor, newline).split(" ");
    assert.equal(type, "blob");
    const file = resolve(folder, path);
    assert(file.startsWith(root + sep) || file.startsWith(resolve(folder, "packages/shared-types/src") + sep));
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, blobs.subarray(newline + 1, newline + 1 + Number(size)));
    cursor = newline + 2 + Number(size);
  }
  assert.equal(cursor, blobs.length);
  return root;
}

export async function buildStudy() {
  const { folder, study } = await import("./edition.mjs");
  const { contentVersion, talentTrees } = study.snapshot;
  const stub = resolve(folder, "content.mjs");
  const glyphs = Object.fromEntries(talentTrees.flatMap(tree => tree.branches.map(b => {
    const final = b.nodes.at(-1);
    assert.equal(final.mechanic.kind, "path_finisher");
    return [final.id, final.mechanic.id];
  })));
  assert.equal(Object.keys(glyphs).length,16);
  // Match each choice to existing pixel art for its trigger. Legacy choices
  // without a matching effect continue through the ordinary skill artwork.
  const helpers = {};
  const icons = {
    execute:"warrior_execute", opening_strike:"warrior_notch", armor_pierce:"ranger_piercing_shot",
    ward:"mage_arcane_ward", health_threshold:"warrior_brace", basic_finish:"warrior_relentless_finish",
    critical_heal:"monk_restoring_rhythm", nth_hit_heal:"monk_mending_palm",
    nth_hit_extra_damage:"warrior_sword_grip", nth_attack_split:"ranger_split_arrow",
    nth_attack_splash:"monk_wheel_kick", on_hit_chain:"ranger_ricochet",
    on_damaged_retaliate:"warrior_retaliation", new_target_haste:"monk_gale_step",
    wounded_haste:"monk_flow_state", nth_hit_haste:"ranger_swift_draw",
  };
  if (contentVersion !== "experiment/path-finishers") {
    for (const tree of talentTrees) for (const {nodes, hunt} of tree.branches) {
      for (const node of [nodes[3],nodes[3].alternative,nodes[8],...hunt]) {
        const m = node.mechanic;
        const icon = m.spendWardBp ? "mage_mirror_bolt" : m.healMaxHpBp ? "monk_mending_palm"
          : m.requiresOwnDotStacks ? "warrior_deep_wounds" : m.consecutive ? "ranger_piercing_shot"
          : m.wardBp ? "mage_mirror_veil" : icons[m.kind];
        assert(icon, "Missing study icon for " + node.id);
        helpers[node.id] = icon;
      }
      assert.notEqual(helpers[hunt[0].id],helpers[hunt[1].id]);
      assert.notEqual(helpers[nodes[3].id],helpers[nodes[3].alternative.id]);
    }
    assert.equal(Object.keys(helpers).length,80);
  }
  writeFileSync(stub, [
    'import { CONTENT as current } from "./game-content/src/index.ts";',
    'export * from "./game-content/src/index.ts";',
    "export const CONTENT = { ...current, ..." + JSON.stringify({ contentVersion, talentTrees }) + " };",
    "export const CONTENT_VERSION = CONTENT.contentVersion;",
  ].join("\n"));
  const outDir = resolve(folder, "dist");
  const alias = [
    { find: "@emberbound/game-core", replacement: resolve(folder, "candidate/src/index.ts") },
    { find: "@emberbound/game-content", replacement: stub },
    // The isolated core already imports its own pinned constants via relative URLs.
    { find: "@emberbound/shared-types", replacement: resolve(folder, "packages/shared-types/src/index.ts") },
    { find: "@path-study", replacement: resolve("tools/visual/path-study-ui") },
    { find: "@path-art", replacement: resolve("tools/visual/path-study-art") },
  ];
  const changed = new Set();
  const plugin = {
    name: "local-finishers", enforce: "pre",
    transform(source, path) {
      if (!path.includes("/apps/mobile/src/")) return;
      const file = path.split("/").at(-1);
      const replace = (old, value) => {
        assert.equal(source.split(old).length, 2, "Check " + file + " before adapting " + old);
        source = source.replace(old, () => value);
      };
      if (file === "CombatRenderer.ts") {
        source = 'import { isFinisher } from "@path-art/glyphs";\nimport { FinisherArt } from "@path-art/finisherArt";\n' + source;
        replace("private roots?: ElderRootArt;", "private roots?: ElderRootArt;\n  private release?: FinisherArt;");
        replace("this.bossArt?.ink.destroy();","this.release?.ink.destroy(); this.release = undefined; this.bossArt?.ink.destroy();");
        replace("if (this.bossArt) this.fxLayer.addChild(this.bossArt.ink);", `
          if (this.bossArt) this.fxLayer.addChild(this.bossArt.ink);
          if (fight.hero.mechanics.some(m => m.kind === "path_finisher")) {
            this.release = new FinisherArt(new Graphics(), id => {
              const a = this.actors.get(id);
              return a ? [a.root.x,a.root.y] : undefined;
            });
            this.fxLayer.addChild(this.release.ink);
          }`);
        replace("this.bossArt?.settle();", "this.bossArt?.settle(); this.release?.settle();");
        replace("this.bossArt?.event(e, now, fastForward);", "this.bossArt?.event(e, now, fastForward); this.release?.event(e, now, fastForward);");
        replace('&& !(this.drake && e.via === "drake_eruption")', '&& !(this.drake && e.via === "drake_eruption") && !isFinisher(e.via)');
        replace("this.actorLayer.sortableChildren = true;", `
          this.release?.draw(now,quiet);
          if (this.release?.ink.visible && this.fxLayer.children[this.fxLayer.children.length - 1] !== this.release.ink)
            this.fxLayer.setChildIndex(this.release.ink, this.fxLayer.children.length - 1);
          this.actorLayer.sortableChildren = true;`);
        replace("return { cssScale: 2,", "return { finisher: this.release?.snapshot(), cssScale: 2,");
      } else if (file === "skillArt.ts") {
        source = 'import { finisherIcon } from "@path-art/glyphs";\nconst finishers=' + JSON.stringify(glyphs) + ';\nconst helpers=' + JSON.stringify(helpers) + ';\n' + source;
        replace('const skill = id.startsWith', 'const icon = finisherIcon(finishers[id] ?? id); if (icon) return icon; id = helpers[id] ?? id; const skill = id.startsWith');
      } else if (file === "SkillTree.tsx") {
        replace('<section key={n.id}><h3>{ids.includes(n.id) && "✓ "}{n.name}</h3>',
          '<section key={n.id} className="trial-skill"><h3><img width="24" height="24" className="pixelated" alt="" src={skillArt(n.id)}/>{ids.includes(n.id) && "✓ "}{n.name}</h3>');
        replace('disabled={!ready || saving} onClick={()=>{stage([...ids,n.id]);',
          'hidden={!ready} disabled={!ready || saving} onClick={()=>{stage([...ids,n.id]);');
      } else if (file === "AdventureAudio.tsx") {
        source = 'import { finisherCue, playFinisher } from "@path-study/finisherSounds";\n' + source;
        replace("switch (cue) {", "playFinisher(cue,pulse); switch (cue) {");
        replace("now + cooldownMs[kind]", "now + (cooldownMs[kind] ?? 450)");
        replace('if (signal?.kind === "warning") cue', 'const effect = finisherCue(event); if (effect) cue(effect,now); if (signal?.kind === "warning") cue');
      } else if (file === "TrainingGrounds.tsx") {
        source = 'import { ReleaseCount } from "@path-study/ReleaseCount";\n' + source;
        replace('{triggers.length ? <details', '<ReleaseCount effects={triggers} trials={trials} />{triggers.length ? <details');
      } else if (file === "CombatView.tsx") {
        source = 'import { ReleaseBadge, readReleases } from "@path-study/ReleaseCount";\n' + source;
        replace("const [failed, setFailed]", "const [release, display] = useState(null); const [failed, setFailed]");
        replace("bossHud.current = bossPlayback(setMoment);", "bossHud.current = bossPlayback(setMoment); const read = readReleases(display);");
        replace("bossHud.current?.draw(frame);", "bossHud.current?.draw(frame); read(frame);");
        replace("{adventure && active && <AdventureLoot", "{active && release && <ReleaseBadge release={release} compact={!!moment} />}{adventure && active && <AdventureLoot");
      } else return;
      changed.add(file);
      return {code: source, map: null};
    },
  };
  await build({ root: studyMobile(folder), configFile: resolve("apps/mobile/vite.config.ts"),
    publicDir: resolve("apps/mobile/public"), mode: "qa", resolve: { alias }, plugins: [plugin, floaterStudy()],
    logLevel: "error", build: { outDir, emptyOutDir: false } });
  assert.equal(changed.size,6);
  return outDir;
}
