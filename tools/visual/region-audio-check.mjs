// node --import tsx tools/visual/region-audio-check.mjs [QA dist]
// Real Web Audio in isolated Chromium contexts. The browser output stays muted.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { mkdirSync } from "node:fs";
import { chromium, expect } from "playwright/test";
import { CONTENT } from "@emberbound/game-content";
import * as core from "@emberbound/game-core";
import { playerFor, start as now } from "../fixtures/veteran.mjs";
import { adventureTestSite, openFixtureSave } from "../fixtures/browser-save.mjs";
import { regionPhrase } from "../../apps/mobile/src/ui/components/regionAudio.ts";

const content = new core.ContentIndex(CONTENT);
const zones = ["greenfields","darkwood","ashen_mountains","wisp_fen","cinder_spire","frostveil_peaks","sunken_kingdom","hollow_realm","worldtree"];

function fixture(zoneId, mode = "farm") {
  const profile = playerFor(core, content, "monk", 4001, { level:40, rank:20, rarity:"legendary" });
  for (const id of zones) {
    const cleared = id !== zoneId || mode !== "loss";
    Object.assign(profile.adventure.zones[id], { unlocked:true, cleared, bestStage:cleared ? 20 : 19, completions:+cleared, milestone:15 });
  }
  // The legacy Bestiary reconstructs a kill for each previous boss clear.
  profile.stats.fights = zones.length * 20;
  if (mode === "camp") {
    const music = core.wardrobe.find(offer => offer.style === "music");
    profile.fieldMissions = core.fieldMissionBoard(profile, now).state;
    profile.fieldMissions.collection = [music.id];
    const equipped = core.applyCommand(profile, content, { type:"wearStyle", id:music.id, equip:true }, {contentTimeMs:now});
    assert(equipped.ok, equipped.error);
    assert(profile.fieldMissions.wearing.includes(music.id));
  }
  const run = core.startRun(profile, content, zoneId, mode === "loss" ? "push" : "farm", 0);
  run.phase = "fight";
  run.elapsedMs = 1;
  if (mode === "loss") { run.stageIndex = 19; run.hp100 = 1; }
  const fight = core.prepareFight(profile, content, run, {contentTimeMs:now, recordEvents:true});
  assert(core.parseSave(core.serializeSave(profile, now)).ok);
  return { profile, fight };
}

// Observe scheduling without replacing the audio clock, graph or playback methods.
// Report control metadata only, never waveforms or notes.
function observeAudio() {
  // Playwright's own setup/evaluation counts as activation in Chromium.
  // Model a fresh launch until the first tap, then restore the native flag.
  Object.defineProperty(navigator,"userActivation",{configurable:true,value:{hasBeenActive:false}});
  document.addEventListener("pointerdown",() => { delete navigator.userActivation; },{capture:true,once:true});
  const Audio = window.AudioContext;
  const reports = [];
  window.AudioContext = class extends Audio {
    constructor(...args) {
      super(...args);
      const record = { screen:document.querySelector(".app")?.dataset.screen,context:this, beds:[], effects:0 };
      reports.push(record);
      let scheduling;
      const bufferSource = this.createBufferSource.bind(this);
      this.createBufferSource = () => {
        const node = bufferSource();
        const begin = node.start.bind(node), end = node.stop.bind(node);
        let bar;
        node.start = (...params) => {
          begin(...params);
          bar = { start:params[0], scheduled:this.currentTime, tones:0, loop:node.loop, channels:node.buffer.numberOfChannels,
            signal:node.buffer.getChannelData(0).some(sample => sample !== 0) };
          record.beds.push(bar);
          scheduling = bar;
          queueMicrotask(() => { scheduling = undefined; });
        };
        node.stop = when => { end(when); bar.stop = when; };
        return node;
      };
      const oscillator = this.createOscillator.bind(this);
      this.createOscillator = () => {
        const node = oscillator();
        const begin = node.start.bind(node);
        node.start = (...params) => {
          begin(...params);
          if (scheduling) scheduling.tones++;
          else record.effects++;
        };
        return node;
      };
    }
  };
  window.audioReports = () => reports.map(({context,beds,effects,screen}) => ({state:context.state,beds,effects,screen,time:context.currentTime}));
}

const out = resolve("tools/smoke/out/region-audio");
mkdirSync(out, { recursive:true });
const site = await adventureTestSite(resolve(process.argv[2] ?? "apps/mobile/dist"));
const browser = await chromium.launch({ executablePath:process.env.CHROMIUM_EXECUTABLE_PATH, args:["--mute-audio"] });
const errors = [];
const reports = page => page.evaluate(() => window.audioReports());
const running = async page => (await reports(page)).filter(r => r.state === "running");
const totalBars = async page => (await reports(page)).reduce((count,r) => count + r.beds.length, 0);
const silent = page => expect.poll(async () => (await reports(page)).every(r => r.state === "closed")).toBe(true);
const button = (page,name) => page.getByRole("button", { name,exact:true });
const press = (page,name) => button(page,name).tap();
const touch = page => page.locator(".zone-name:visible").tap();

async function open(zoneId, width, height, mode = "farm") {
  const { profile, fight } = fixture(zoneId,mode);
  const page = await browser.newPage({ viewport:{width,height}, hasTouch:true, isMobile:true });
  page.on("pageerror", error => { console.error(error.message);errors.push(error.message); });
  await page.route(/^https?:/, route => new URL(route.request().url()).origin === site.base ? route.continue() : route.abort());
  page.on("console",m=>{if(m.type()==="error") console.error(m.text().slice(0,200))});
  await page.addInitScript(observeAudio);
  await page.addInitScript(() => document.addEventListener("DOMContentLoaded", () => {
    document.documentElement.style.setProperty("--sat","24px");
    document.documentElement.style.setProperty("--sab","16px");
  }));
  if (mode === "loss") {
    assert.equal(fight.summary.outcome,"defeat");
    await page.clock.install({time:now-1000});
    await page.clock.pauseAt(now);
    profile.adventure.run.elapsedMs = fight.summary.durationMs - 1500;
  }
  await openFixtureSave(page, site.base, profile, now);
  await expect(page.locator(".zone-name:visible")).toHaveText(content.zone(zoneId).name,{timeout:15000});
  assert.equal(await totalBars(page), 0, "New context must await a gesture");
  await touch(page);
  return page;
}

async function region(page, zone, count = 1) {
  await expect.poll(async () => (await running(page)).some(r => r.beds.length >= count), {timeout:10_000}).toBe(true).catch(async e=>{console.error(zone,await reports(page));throw e;});
  const history = await reports(page);
  const active = history.filter(r => r.state === "running");
  assert.equal(active.length, 1, "Adventure cues and ambience share one context");
  // Each score keeps its own cursor across tab switches and backgrounding.
  const previous = history.filter(r => r !== active[0] && r.screen===active[0].screen).reduce((total, r) => total + r.beds.filter(b => Math.abs(b.stop-b.start-regionPhrase(zone,0).seconds*1.26)<.001).length, 0);
  const index = previous + count - 1;
  const bar = active[0].beds[count-1], expected = regionPhrase(zone,index);
  assert(bar.loop && bar.signal && bar.channels === 1);
  assert(Math.abs(bar.stop - bar.start - expected.seconds * 1.26) < .001, "Regional air envelope");
  assert.equal(bar.tones, expected.tones.length, zone + " bar " + (index + 1));
  if (count > 1) {
    const next = active[0].beds[count-2].start + regionPhrase(zone,index-1).seconds;
    // A stalled render thread may have missed the lookahead. Resume once on
    // the audio clock instead of scheduling backlog or overlapping phrases.
    const desired = Math.max(next,bar.scheduled+.04);
    assert(bar.start >= next - .001 && Math.abs(bar.start - desired) < .1,
      "Expected bar at " + desired + ", got " + bar.start + " (previous boundary " + next + ")");
    if (bar.start - next > .1) console.log("Audio clock resumed after",Math.round((bar.start-next)*1000),"ms stall");
  }
}

async function lifecycle(page, zone) {
  const navigation = type => page.evaluate(type =>
    window.dispatchEvent(new PageTransitionEvent(type, {persisted:true})), type);
  await navigation("pagehide");
  await silent(page);
  await navigation("pageshow");
  await region(page,zone);
  const before = await totalBars(page);
  const visibility = hidden => page.evaluate(hidden => {
    if (hidden) {
      Object.defineProperty(document,"visibilityState",{configurable:true,value:"hidden"});
      Object.defineProperty(document,"hidden",{configurable:true,value:true});
    } else {
      delete document.visibilityState;
      delete document.hidden;
    }
    document.dispatchEvent(new Event("visibilitychange"));
  },hidden);
  await visibility(true);
  await silent(page);
  await visibility(false);
  await region(page,zone);
  assert.equal(await totalBars(page),before+1,"One restart after visibility change");
}

async function preferences(page, zone) {
  const regionToggle = button(page,"Music and ambience"), master = button(page,"Sound");
  await press(page,"Menu");
  await region(page,"hearth");
  await expect(master).toHaveAttribute("aria-pressed","true");
  await expect(regionToggle).toHaveAttribute("aria-pressed","true");
  for (const control of [master,regionToggle]) {
    await expect(control).toBeInViewport({ratio:1});
    assert(await control.evaluate(e => e.scrollWidth <= e.clientWidth && e.getBoundingClientRect().height >= 44));
  }
  await regionToggle.tap();
  await expect(regionToggle).toHaveAttribute("aria-pressed","false");
  assert.equal(await page.evaluate(() => localStorage.getItem("ember.region-audio")),"0");
  await page.screenshot({path:resolve(out,"region-off.png")});
  await page.reload();
  await touch(page);
  await expect.poll(async () => (await running(page)).some(r => r.effects > 0), {timeout:8000}).toBe(true);
  assert.equal(await totalBars(page),0,"Combat cues continue with region audio disabled");
  await press(page,"Menu");
  await expect(regionToggle).toHaveAttribute("aria-pressed","false");
  await regionToggle.tap();
  await expect(regionToggle).toHaveAttribute("aria-pressed","true");
  await master.tap();
  await expect(master).toHaveAttribute("aria-pressed","false");
  await expect(regionToggle).toBeDisabled();
  await page.screenshot({path:resolve(out,"master-off.png")});
  await page.reload();
  await touch(page);
  await silent(page);
  assert.equal((await reports(page)).length,0,"Master mute persists without creating an audio graph");
  await press(page,"Menu");
  await expect(regionToggle).toBeDisabled();
  await master.tap();
  await expect(regionToggle).toBeEnabled();
  await expect(regionToggle).toHaveAttribute("aria-pressed","true");
  await press(page,"Adventure");
  await region(page,zone);
}

try {
  const sizes = [[320,568],[360,640],[390,844],[412,915],[320,568],[390,844],[360,640],[412,915],[320,568]];
  for (const [i,zone] of zones.entries()) {
    const page = await open(zone,...sizes[i]);
    await region(page,zone);
    if (i === 0) {
      await region(page,zone,2);
      await expect.poll(async () => (await running(page))[0]?.effects ?? 0, {timeout:15000}).toBeGreaterThan(0);
      await lifecycle(page,zone);
    }
    if (zone === "cinder_spire") await preferences(page,zone);
    await press(page,["Character","Gear","Challenges","Menu","Menu","Gear","Character","Menu","Gear"][i]);
    await region(page,["oath","smithy","march","hearth","hearth","smithy","oath","hearth","smithy"][i]);
    const before = await totalBars(page);
    await press(page,"Adventure");
    await region(page,zone);
    assert.equal(await totalBars(page),before+1,"One region on Adventure re-entry");
    await page.close();
    console.log("PASS",zone,sizes[i][0],"regional scheduling, tab stop and re-entry");
  }
  for (const [place,theme] of [["library","scriptorium"],["elder","stars"],["legends","watch"],["village","hearth"]]) {
    const page = await open("greenfields",360,640);
    await press(page,"Menu");
    await region(page,"hearth");
    await page.locator('[data-place="'+place+'"]').tap();
    await expect(page.locator(".app")).toHaveAttribute("data-screen",place);
    await region(page,theme);
    await page.screenshot({path:resolve(out,place+".png")});
    await page.close();
    console.log("PASS",place,theme);
  }
  const camp = await open("cinder_spire",390,844,"camp");
  const campPlaying = () => expect.poll(async () => (await running(camp)).filter(r => r.effects >= 16).length).toBe(1);
  await campPlaying();
  assert.equal(await totalBars(camp),0,"Equipped Camp Music must suppress region audio");
  await camp.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pagehide",{persisted:true})));
  await silent(camp);
  await camp.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow",{persisted:true})));
  await campPlaying();
  assert.equal(await totalBars(camp),0,"Camp Music remains exclusive when resuming");
  await press(camp,"Menu");
  await press(camp,"Sound");
  await silent(camp);
  assert.equal(await totalBars(camp),0);
  await camp.close();

  const loss = await open("cinder_spire",360,640,"loss");
  await loss.clock.fastForward(500);
  await region(loss,"cinder_spire");
  await loss.clock.fastForward(1200);
  await expect(loss.getByRole("dialog",{name:/Defeated/})).toBeVisible();
  await region(loss,"rest");
  await loss.close();
  assert.deepEqual(errors,[]);
  console.log("PASS regional preference, master mute, page and visibility lifecycle, Camp Music and defeat");
} finally {
  await browser.close();
  await site.close();
}
