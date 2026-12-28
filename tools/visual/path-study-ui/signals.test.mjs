import test from "node:test";
import assert from "node:assert/strict";
import { readReleases } from "./releaseSignals.ts";
import { finisherCue, playFinisher } from "./finisherSounds.ts";
import { finisherGlyphs } from "../path-study-art/glyphs.ts";

const id = "finisher_briar_volley";
const prime = {type:"status", status:id, src:"hero", tgt:"hero", t:100, until:520};
const release = { ...prime, type:"status_end", reason:"release", t:968 };
const start = {id, ready:true}, hit = {id, ready:false};

test("a web can delay a hit, haste can advance it, a cancelled release never appears or plays", () => {
  const values = [], draw = readReleases(v => values.push(v));
  let fight = { events:[prime, release] };
  const at = elapsedMs => draw({fight, elapsedMs});
  at(0); at(100); at(530); at(967);
  assert.deepEqual(values, [start]);
  at(968); at(1817);
  assert.deepEqual(values,[start, hit]);
  at(1818);
  assert.deepEqual(values,[start, hit, null]);
  at(202); // Seek
  assert.deepEqual(values.at(-1),start);
  fight = { events:[prime, {...release, t:340}] };
  at(340);
  assert.deepEqual(values.at(-1),hit);
  const event = {...release,reason:"defeat"};
  fight = { events:[prime, event] };
  at(490);
  at(968);
  assert.deepEqual(values.slice(-2),[start,null]);
  assert.equal(finisherCue(event),undefined);
});

test("clears the last cue at end and when the renderer unloads", () => {
  const values = [], draw = readReleases(v => values.push(v));
  const fight = { events:[prime,release,{ t:999,type:"end" }] };
  for (const elapsedMs of [99,101,968,999,120]) draw({ fight, elapsedMs });
  draw({fight:null,elapsedMs:0});
  assert.deepEqual(values, [start, hit, null, start, null]);
});

test("each path has distinct bounded prime and contact sounds, once per release", () => {
  const buildup = new Set(), contact = new Set();
  for (const status of Object.keys(finisherGlyphs)) {
    for (const [e,set] of [[prime,buildup],[release,contact]]) {
      const pulses = [];
      playFinisher(finisherCue({...e,status}), (...p) => pulses.push(p));
      assert(pulses.length >= 1 && pulses.length <= 3);
      for (const [hz,to,duration,volume,offset=0] of pulses) {
        assert(Math.min(hz,to)>30 && Math.max(hz,to)<=2600);
        assert(duration+offset<.6 && volume<=.05);
      }
      set.add(JSON.stringify(pulses));
      assert.equal(finisherCue({...e,status,tgt:"ally"}),undefined);
      assert.equal(finisherCue({type:"hit",via:status,tgt:"hero"}),undefined);
    }
  }
  assert.equal(buildup.size,16);
  assert.equal(contact.size,16);
});
