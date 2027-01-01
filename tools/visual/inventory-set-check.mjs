// Serve the QA build locally with disposable characters only.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, expect } from "playwright/test";
import { CONTENT } from "@emberbound/game-content";
import { ContentIndex, createInstance, createProfile } from "@emberbound/game-core";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";

assert(!process.env.WYRDHOLT_ADVENTURE_TEST_SITE);
const out = resolve("tools/smoke/out/inventory-sets");
await mkdir(out, { recursive: true });
const content = new ContentIndex(CONTENT);
const site = await adventureTestSite(process.env.EMBERBOUND_QA_DIST);
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
const errors = [];
try {
  for (const [width, height, cls, classSet] of [[320,568,"ranger","thornrunner"], [360,720,"warrior","anvilwatch"],
    [390,844,"mage","glassfire"], [412,915,"monk","stillbell"], [740,360,"ranger","thornrunner"]]) {
    const now = Date.UTC(2026, 11, 16, 11, 20);
    const profile = createProfile(content, {name:"Holly", activeClassId:cls, alternateClassId:cls === "monk" ? "mage" : "monk",
      masterSeed:42, nowWallMs:now});
    profile.character.level = 40;
    profile.character.xp = content.levelTotals[39];
    function add(set, slot, rarity, worn = false) {
      const item = CONTENT.items.find(i => i.classId === cls && i.gearSetId === set && i.slot === slot && i.rarity === rarity);
      const copy = createInstance(profile, item.id, {isNew:!worn});
      if (worn) profile.equipment[slot] = copy.id;
      return copy;
    }
    add("tempo","weapon","epic",true);
    add("tempo","weapon","rare");
    add("tempo","head","rare",true);
    const chest = add("tempo","chest","epic");
    add("tempo","chest","epic");
    add("precision","boots","epic");
    const page = await browser.newPage({viewport:{width,height}, hasTouch:true, isMobile:true, reducedMotion:"reduce"});
    page.setDefaultTimeout(10000);
    page.on("pageerror", e => errors.push(e.message));
    await page.route(/^https?:/, route => new URL(route.request().url()).origin === site.base ? route.continue() : route.abort());
    await openFixtureSave(page, site.base, profile, now);
    await page.getByRole("navigation").getByRole("button",{name:"Gear",exact:true}).tap();
    await page.locator(".inventory-entry").tap();
    const picker = page.getByLabel("Gear set",{exact:true});
    const overview = page.locator(".inventory-set");
    const items = page.locator(".inventory-item");
    const screenshot = async label => {
      await page.screenshot({path:resolve(out,width+"-"+label+".png"),animations:"disabled"});
      assert(await page.evaluate(() => [...document.querySelectorAll(".inventory-options,.inventory-set,.inventory-set-slots button,.modal,.inventory-sheet")]
        .every(el => el.scrollWidth <= el.clientWidth + 1)), "Horizontal overflow at " + width + " " + label);
    };
    assert.deepEqual((await picker.locator("option").evaluateAll(nodes => nodes.map(n => n.value))).sort(),
      ["","bulwark","precision","tempo",classSet].sort());
    await picker.selectOption("tempo");
    await expect(overview).toContainText("3/6 owned · 2 worn");
    await expect(items).toHaveCount(4);
    assert(await overview.locator("button").evaluateAll(nodes => nodes.length === 6 && nodes.every(n => n.offsetHeight >= 44)));
    await screenshot("tempo");
    const chestButton = overview.getByRole("button",{name:/Chest · Owned/});
    await chestButton.tap();
    await expect(items).toHaveCount(1);
    await expect(overview).toContainText("3/6 owned · 2 worn");
    await items.getByRole("button",{name:/^Compare /}).tap();
    await page.getByRole("button",{name:"Back to inventory",exact:true}).tap();
    await expect(picker).toHaveValue("tempo");
    await expect(chestButton).toHaveAttribute("aria-pressed","true");
    await chestButton.tap();
    const ring = overview.getByRole("button",{name:/Ring · Missing/});
    await ring.focus();
    await ring.press("Enter");
    const source = page.getByRole("dialog",{name:"Where to find"});
    await expect(source).toBeVisible();
    await source.getByLabel("Piece rarity").selectOption({label:"Epic"});
    await expect(source.locator(".inspect-name")).toContainText("Storm Tempo");
    await screenshot("find");
    await page.keyboard.press("Escape");
    await expect(source).toHaveCount(0);
    await expect(ring).toBeFocused();
    await picker.selectOption(classSet);
    await expect(overview).toContainText("0/6 owned · 0 worn");
    await expect(items).toHaveCount(0);
    await screenshot("class");
    await overview.getByRole("button",{name:/Boots · Missing/}).tap();
    await expect(source.locator(".find-sources")).toBeVisible();
    await source.getByRole("button",{name:"Done"}).tap();
    await picker.selectOption("tempo");
    const row = page.locator('[data-base-id="' + chest.baseId + '"]');
    await row.getByRole("button",{name:/^Manage copies/}).tap();
    await page.getByLabel("Select for salvage copy #" + chest.id,{exact:true}).check();
    await page.getByRole("button",{name:"Back to inventory list"}).tap();
    await picker.selectOption(classSet);
    await expect(overview).toContainText("0/6 owned · 0 worn");
    await expect(items).toHaveCount(0);
    await expect(page.locator(".inventory-selection")).toContainText("1 outside current filters");
    await picker.selectOption("tempo");
    await expect(page.locator(".inventory-selection")).toContainText("0 outside current filters");
    await page.locator(".inventory-filters-disclosure summary").tap();
    await page.getByRole("button",{name:"Clear filters",exact:true}).tap();
    await expect(picker).toHaveValue("");
    await expect(overview).toHaveCount(0);
    await expect(items).toHaveCount(5);
    await page.close();
    console.log("PASS", width, cls);
  }
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
  await site.close();
}
