// Disposable Vite build only. Fail if the live renderer has changed beneath the study.
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";

export function floaterStudy() {
  return {
    name: "study-combat-labels", enforce: "pre",
    transform(source, path) {
      if (!path.endsWith("/apps/mobile/src/render/CombatRenderer.ts")) return;
      const module = fileURLToPath(new URL("labelLayout.ts", import.meta.url)).replaceAll("\\", "/");
      const replace = (before, after) => {
        assert.equal(source.split(before).length, 2, "Check label layout hook: " + before);
        source = source.replace(before, () => after);
      };
      replace("private floaters: Floater[] = [];", "private floaters: Floater[] = []; private labelTop = 27;");
      // The short combat frame crops a 340px plane, with at least 44px below the viewport.
      const bounds = "const rect = this.host.getBoundingClientRect();";
      replace(bounds, bounds + " this.labelTop = 27 + Math.ceil(Math.max(0, 340 - 44 - rect.height) / 2);");
      const i = source.indexOf("// Stack earlier hits above");
      const j = source.indexOf("const [headX, headY] = this.actorHead(a);");
      assert(i > 0 && j > i);
      source = source.slice(0, i) + source.slice(j);
      replace("f.node.position.set(Math.round(x + f.x), Math.round(y + f.y - lift));",
        "f.node.position.set(Math.round(x), Math.round(y - lift));");
      const next = "this.effects = this.effects.filter((e) => {";
      replace(next, "placeLabels(this.floaters, this.W, this.labelTop); " + next);
      return { code: 'import { placeLabels } from "' + module + '";\n' + source, map: null };
    },
  };
}
