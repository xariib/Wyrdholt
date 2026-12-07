#!/usr/bin/env node
/**
 * C2 preparation: Warrior and Ranger in the built app (Chromium, 390x844 touch).
 * - both are selectable at character creation (Warrior Active, Ranger Alternate)
 * - combat renders with the Warrior; the in-app self-test passes every current golden case
 * - Character screen: the active class shows Mastery and techniques with lock states
 * - The alternate class is available through its switch button
 * - switching to Ranger works
 *
 *   npm run build:web:qa && (cd apps/mobile && npx vite preview --port 4173)
 *   node tools/smoke/classes-check.mjs [baseUrl]
 * Exits non-zero when a check fails. Screenshots: tools/smoke/out/classes-*.png
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const base = process.argv[2] ?? "http://127.0.0.1:4173/";
const out = process.env.CLASSES_REPORT_DIR ?? fileURLToPath(new URL("./out/", import.meta.url));
const golden = JSON.parse(readFileSync(new URL("../../packages/game-core/src/selftest/golden.json", import.meta.url), "utf8"));
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const page = await context.newPage();
const errors = [];
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
page.on("pageerror", (e) => errors.push(String(e)));
const shot = (label) => page.screenshot({ path: join(out, `classes-${label}.png`) });

await page.goto(base);
await page.getByText("Begin in Greenfields").waitFor({ timeout: 15_000 });
const pick = page.locator(".class-option");
const enabled = await pick.evaluateAll((els) => els.map((e) => ({ text: e.textContent, disabled: e.disabled })));
await pick.filter({ hasText: "Ranger" }).tap();
await pick.filter({ hasText: "Warrior" }).tap();
await shot("01-create");
const roles = await pick.evaluateAll((els) => els.map((e) => e.textContent));
await page.getByText("Begin in Greenfields").tap();
await page.locator(".combat-canvas").waitFor({ timeout: 15_000 });
await page.waitForTimeout(4_000);
await shot("02-adventure-warrior");
const header = await page.locator(".header").innerText();

await page.getByRole("button", { name: "Developer tools" }).tap();
await page.getByText("Run determinism self-test").tap();
await page.getByText(/ALL PASS|FAIL/).first().waitFor({ timeout: 60_000 });
const selftestRows = await page.locator(".selftest-row").count();
const allPass = (await page.getByText("ALL PASS").count()) > 0;
await page.getByRole("button", { name: "Close" }).first().tap();

await page.getByRole("button", { name: /Character/ }).last().tap();
const character = page.locator(".character-screen");
await character.waitFor();
const card = (cls) => character.locator(`.class-card[data-class="${cls}"]`);
const techniqueList = character.getByRole("dialog", { name: "Techniques and combat effects" });
const cardInfo = async (cls) => {
  await character.getByRole("button", { name: /^Techniques & effects/ }).tap();
  const info = {
  role: await card(cls).getAttribute("data-role"),
  text: (`${await card(cls).innerText()} ${await techniqueList.innerText()}`).replace(/\s+/g, " "),
  techniques: await techniqueList.locator(".technique").evaluateAll((els) => els.map((e) => `${e.dataset.technique}:${e.dataset.state}`)),
  };
  await techniqueList.getByRole("button", {name: "Back", exact:true}).tap();
  return info;
};
const warrior = await cardInfo("warrior");
await shot("03-character");
const shownClasses = await character.locator("[data-class]").evaluateAll((els) => els.map((e) => e.dataset.class));
const hasTrialShortcut = (await character.getByText(/promotion trials/i).count()) > 0;

await character.getByRole("button", { name: "Switch to Ranger", exact: true }).tap();
// During a fight the switch is queued until the fight ends (build snapshot rule).
await card("ranger").waitFor({ timeout: 90_000 });
const ranger = await cardInfo("ranger");
const afterSwitch = await page.locator(".header").innerText();
await page.getByRole("button", { name: "Challenges", exact: true }).tap();
const trials = page.getByRole("region", { name: "Promotion trials", exact: true });
await page.getByRole("group", { name: "Challenge categories" }).getByRole("button", { name: "Trials", exact: true }).tap();
await trials.waitFor();
await page.getByRole("button", { name: /Adventure/ }).last().tap();
await page.waitForTimeout(3_000);
await shot("04-adventure-ranger");
await browser.close();

const checks = {
  fourClassesSelectable: enabled.length === 4 && enabled.every((e) => !e.disabled),
  warriorActiveRangerAlternate: roles.some((t) => /Warrior.*Active/.test(t)) && roles.some((t) => /Ranger.*Alternate/.test(t)),
  headerShowsWarrior: /Warrior/.test(header),
  selftestAllPass: allPass && selftestRows === Object.keys(golden.cases).length,
  warriorCard: warrior.role === "Active" && /Mastery 1 \/ 25/.test(warrior.text) && /Next at Mastery 5 · Retaliation/.test(warrior.text) && warrior.techniques.length === 6,
  warriorLockStates:
    warrior.techniques.slice(0, 5).join(",") ===
    "warrior_bleeding_strikes:unlocked,warrior_retaliation:next,warrior_execute:locked,warrior_deep_wounds:locked,warrior_relentless_finish:locked",
  rangerCard: ranger.role === "Active" && /Poisoned Shots/.test(ranger.text) && /Venom Burst/.test(ranger.text) && ranger.techniques.length === 6,
  onlyActiveClassShown: shownClasses.join(",") === "warrior",
  promotionTrialsOnlyInChallenges: !hasTrialShortcut,
  switchToRanger: /Ranger/.test(afterSwitch),
  noConsoleErrors: errors.length === 0,
};
const report = { base, enabled, roles, header, selftestRows, warrior, ranger, shownClasses, afterSwitch, checks, errors };
writeFileSync(join(out, "classes-report.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ checks, errors }, null, 2));
process.exit(Object.values(checks).every(Boolean) ? 0 : 1);
