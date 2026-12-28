// node tools/visual/region-levels.mjs
// Measure the actual Web Audio graph in an offline context. No speakers,
// microphone, waveform files, network or player profile are involved.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { chromium } from "playwright/test";

const source = readFileSync("apps/mobile/src/ui/components/regionAudio.ts","utf8");
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:["--mute-audio"]});
try {
  const page = await browser.newPage();
  const code = stripTypeScriptTypes(source);
  const regions = await page.evaluate(async code => {
    const url = URL.createObjectURL(new Blob([code], {type:"text/javascript"}));
    const {regionPhrase, startRegionAudio} = await import(url);
    URL.revokeObjectURL(url);
    const rows = [];
    for (const id of ["greenfields","darkwood","ashen_mountains","wisp_fen","cinder_spire"]) {
      let peak=0, maximum=0, minimum=1;
      for(let index=0; index<16; index++) {
        const rate = 44100;
        const {seconds} = regionPhrase(id,index);
        const offline = new OfflineAudioContext(1,Math.ceil(rate*(seconds*1.26+.2)),rate);
        // The real graph schedules a phrase only while playing. Offline
        // rendering has a suspended clock until startRendering is called.
        Object.defineProperty(offline,"state",{value:"running"});
        const stop = startRegionAudio(offline,id,new Map([[id,index]]));
        const wave = await offline.startRendering();
        stop();
        let squares=0;
        const data = wave.getChannelData(0);
        for(let i=0;i<data.length;i++) {
          const value = data[i];
          if (i<rate*.1 && value!==0) throw new Error("Missing quiet lead-in");
          peak = Math.max(peak,Math.abs(value));
          squares += value*value;
        }
        const rms = Math.sqrt(squares/data.length);
        minimum=Math.min(minimum,rms);
        maximum=Math.max(maximum,rms);
      }
      rows.push({id,peak,minimum,maximum});
    }
    return rows;
  },code);
  console.table(regions);
  for(const row of regions) {
    assert(row.peak<.25 && row.minimum>.0002 && row.maximum<.05,row.id);
  }
  assert(Math.max(...regions.map(r=>r.maximum)) < 2*Math.min(...regions.map(r=>r.maximum)));
} finally {
  await browser.close();
}
