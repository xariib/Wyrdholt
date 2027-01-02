import { afterEach, expect, it, vi } from "vitest";
import { CONTENT } from "@emberbound/game-content";
import { screenMusic, regionPhrase, startRegionAudio } from "../src/ui/components/regionAudio";

const regions = CONTENT.zones.filter(zone => !zone.hidden).map(zone => zone.id);

it("gives every playable region distinct, bounded arrangements with room for combat", () => {
  const opening = new Set(), air = new Set();
  for (const id of regions) {
    const first = regionPhrase(id,0)!;
    opening.add(JSON.stringify(first.tones));
    air.add(JSON.stringify(first.air));
    expect(regionPhrase(id,144)).toEqual(first);
    for (let n=0; n<16; n++) {
      const phrase = regionPhrase(id,n)!;
      expect(phrase.seconds).toBeGreaterThanOrEqual(4);
      expect(phrase.tones.length).toBeLessThanOrEqual(16);
      for (const tone of phrase.tones) {
        expect(tone.at+tone.duration).toBeLessThanOrEqual(phrase.seconds+1e-8);
        expect(tone.attack).toBeLessThan(tone.duration);
        expect(tone.level).toBeLessThan(.04);
        expect(Math.min(tone.hz,tone.end)).toBeGreaterThan(50);
        expect(Math.max(tone.hz,tone.end)).toBeLessThan(4000);
      }
    }
  }
  expect(opening.size).toBe(regions.length);
  expect(air.size).toBe(regions.length);
  expect(regionPhrase("test_grounds",0)).toBeUndefined();
});

afterEach(() => vi.useRealTimers());

it("schedules on the audio clock without catch-up bursts or work after close", () => {
  vi.useFakeTimers();
  const starts: number[] = [], stops: number[] = [];
  const param = {setValueAtTime: vi.fn(),linearRampToValueAtTime: vi.fn(),exponentialRampToValueAtTime: vi.fn()};
  const detach = vi.fn();
  const node = () => ({ connect: (dest: unknown) => dest, gain:param, frequency:param, Q:{value:0},
    start:(t:number) => starts.push(t), stop:(t:number) => stops.push(t), disconnect:detach });
  const ctx = {sampleRate:24000, currentTime:0, state:"running",
    createBuffer:vi.fn(() => ({ getChannelData: () => new Float32Array(24000) })),
    createGain:node, createBiquadFilter:node, createBufferSource:vi.fn(node), createOscillator:node };
  const positions = new Map<string,number>();
  const dispose = startRegionAudio(ctx as unknown as AudioContext,"greenfields",positions);
  expect(ctx.createBufferSource).toHaveBeenCalledTimes(1);
  ctx.state = "suspended";
  vi.advanceTimersByTime(60000);
  expect(ctx.createBufferSource).toHaveBeenCalledTimes(1);
  ctx.state = "running";
  ctx.currentTime = 90;
  vi.advanceTimersByTime(1000);
  expect(ctx.createBufferSource).toHaveBeenCalledTimes(2);
  expect(ctx.createBuffer).toHaveBeenCalledTimes(1);
  expect(starts.every((t,i) => stops[i]! > t && (t<6 || t>90))).toBe(true);
  dispose();
  expect(detach).toHaveBeenCalledOnce();
  expect(vi.getTimerCount()).toBe(0);
  expect(positions.get("greenfields")).toBe(2);
  const again = startRegionAudio(ctx as unknown as AudioContext,"greenfields",positions);
  expect(positions.get("greenfields")).toBe(3);
  expect(positions.has("darkwood")).toBe(false);
  again();
  expect(vi.getTimerCount()).toBe(0);
});

it("scores the whole hold with eight distinct themes and space for button cues",()=>{
  const themes=new Set(Object.values(screenMusic));
  expect(themes.size).toBe(8);
  expect(new Set([...themes].map(t=>JSON.stringify(regionPhrase(t,0)))).size).toBe(8);
  for(const theme of themes)for(let i=0;i<32;i++){
    const bar=regionPhrase(theme,i)!;
    expect(bar.seconds).toBeGreaterThan(4);
    expect(bar.tones.length).toBeLessThanOrEqual(16);
    for(const t of bar.tones)expect(t.at+t.duration).toBeLessThanOrEqual(bar.seconds*1.1);
  }
});
