import type { BellwardenFight } from "@emberbound/game-core";
import type { CombatEvent } from "@emberbound/shared-types";
import { actorPack, attackDurations, sequenceIndex } from "../art/darkwood";
import { gearAtlas } from "../art/gearArt";
import { heroAttackName, type HeroAppearance } from "../art/gearSkins";
import { heroAnimationAsset, heroAttackFrame } from "../art/heroAnimation";
import { asset } from "../art/manifest";
import { loadRefinedHero } from "../art/refinedPixelArt";
import { animationFrame, type Pose } from "../art/types";

async function image(name: string) {
  const img = new Image();
  img.src = import.meta.env.BASE_URL + "art/bellwarden/" + name + ".png";
  await img.decode();
  return img;
}

function track(events: CombatEvent[], id: string) {
  const actor = events.filter(e => (e.tgt ?? e.actor) === id);
  const hits = actor.filter(e => e.type === "hit" || e.type === "tick");
  const attacks = events.filter(e => e.src === id && e.type === "attack");
  const death = actor.find(e => e.type === "death")?.t ?? Infinity;
  const max = Number(actor.find(e => e.type === "spawn")?.max ?? 1);
  const health = actor.filter(e => e.hp !== undefined);
  const ward = actor.filter(e => e.ward !== undefined);
  const cap = Number(ward.find(e => e.cap)?.cap ?? 1);
  return { hits, attacks, death, max, health, ward, cap };
}

// Chromium 97 has no findLast. These short per-actor tracks are sorted by the simulation.
function last(track: CombatEvent[], t: number) {
  for (let i = track.length - 1; i >= 0; i--) if (track[i]!.t <= t) return track[i];
}
const round = Math.round;
const ground = 112;

export async function expeditionPainter(look: HeroAppearance, phase: number, fight?: BellwardenFight) {
  const [nave, boss, choir] = await Promise.all([image("nave"), image("guardian"), image("choir"),
    loadRefinedHero(look.classId).catch(() => undefined)]);
  const events = fight?.events ?? [];
  const hero = track(events, "hero");
  const guardian = track(events, phase === 1 ? "e2" : "e0");
  const singers = phase === 1 ? [track(events, "e0"), track(events, "e1")] : [];
  const mirror = events.filter(e => String(e.status).startsWith("mirror_"));
  const warning = events.filter(e => e.status === "tidal_surge");
  const knell = events.filter(e => e.status === "death_knell" && e.type !== "tick");
  const surge = events.find(e => e.type === "hit" && e.via === "tidal_surge");
  const heals = events.filter(e => e.type === "heal" && e.tgt === "hero");
  const clip = actorPack[look.classId]!.animations.attack;
  const durations = attackDurations(clip, 1400);
  const ranged = ["mage","ranger"].includes(heroAttackName(look));
  const flight = ranged ? 215 : 0;
  const impact = durations.slice(0,clip.impact_frame ?? 1).reduce((a,b) => a+b,0) + flight;
  const cycle = durations.reduce((a,b) => a+b,0);
  const gestures: CombatEvent[] = [];
  for (const e of hero.attacks) {
    if (!gestures.length || e.t >= gestures[gestures.length-1]!.t + cycle) gestures.push(e);
  }
  const compose = (pose: Pose) => {
    const meta = heroAnimationAsset(asset(pose === "idle" ? `characters/${look.classId}` : `characters/${look.classId}/${pose}`)!);
    const art = gearAtlas(meta, look);
    return { meta, art, ratio: art.width / meta.atlasWidth };
  };
  const sprites = new Map<Pose, ReturnType<typeof compose>>([["idle",compose("idle")]]);
  return (ctx: CanvasRenderingContext2D, t: number, quiet: boolean) => {
    const w = ctx.canvas.width, left = 44, right = w-55;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(nave,round((w-432)/2),0);
    const box = (x:number,y:number,width:number,height:number,color:string) => {
      ctx.fillStyle = color;
      ctx.fillRect(round(x),round(y),round(width),height);
    };
    const label = (x:number,y:number,value:string,color:string) => {
      ctx.font = "bold 12px system-ui";
      ctx.textAlign = "center";
      ctx.strokeStyle = "#0e101c"; ctx.lineWidth = 3;
      ctx.strokeText(value,x,y);
      ctx.fillStyle = color; ctx.fillText(value,x,y);
    };
    const health = (a: ReturnType<typeof track>, x:number, y:number, width:number) => {
      if (!fight) return;
      const ratio = Number(last(a.health,t)?.hp ?? a.max)/a.max;
      const ward = Number(last(a.ward,t)?.ward ?? 0);
      box(x-width/2-1,y-1,width+2,7,"#100e17");
      if (ratio>0) box(x-width/2,y,Math.max(1,width*ratio),5,a===hero?"#83e1ac":"#ff7261");
      if (ward>0 && ratio>0) box(x-width/2,y-4,width*ward/a.cap,3,"#7fdaff");
    };
    const hit = (a:ReturnType<typeof track>,x:number,y:number,place:number) => {
      const e = last(a.hits,t);
      if (!e || t-e.t>440) return;
      const age = t-e.t;
      const col = e.abs ? "#8deaff" : e.status==="death_knell" ? "#ff8fc1" : e.crit ? "#ffca62" : "#ffeed0";
      if (!quiet && age<170){
        const d = 2+Math.floor(age/19);
        for (const i of [-1,1]) {
          box(x+i*d-1,y,4,2,col);
          box(x,y+i*d-1,2,4,col);
        }
      }
      // Sum simultaneous damage from dots and attacks into one label per target.
      const lost = a.hits.reduce((n,h) => h.t===e.t ? n+Number(h.eff) : n,0);
      label(place,quiet?17:22-round(age/65),lost ? "−"+Math.ceil(lost/100) : "Ward",col);
    };
    box(right-27,ground-1,56,3,"#121320");
    const attack = last(guardian.attacks,t+450);
    const delta = t-(attack?.t ?? -Infinity);
    const stagger = t-(last(guardian.hits,t)?.t ?? -Infinity);
    const fallen = t-guardian.death;
    const frame = fallen>=0 ? (quiet || fallen>220 ? 8 : 7) : quiet ? 0
      : delta < -110 ? 1 : delta < 0 ? 2 : delta < 130 ? 3 : delta < 260 ? 4 : delta < 510 ? 5 : stagger<100 ? 6 : 0;
    ctx.drawImage(boss,frame*104,(phase-1)*104,104,104,right-56,ground-100,104,104);
    const singerX = right-61;
    for (const [i,a] of singers.entries()) {
      const cast = last(a.attacks,t+240);
      const x = singerX + i*11;
      const y = 31+i*45;
      const e = last(a.hits,t);
      if (t>=a.death) {
        if (!quiet && t-a.death<160) {
          for (let j=-2;j<=2;j++) box(x+5*j,y+23+Math.abs(j)*3,3,4,"#9dfff2");
        }
        continue;
      }
      const dx = !quiet && cast ? Math.max(0,9-Math.abs(t-cast.t)/23) : 0;
      ctx.drawImage(choir,round(x-16-dx),y);
      health(a,x,y-5,24);
      if (!quiet && dx>0) box(x-17-dx,y+18,5,4,"#9dfff2");
      // Separate lanes keep both chorister hits clear of the main bars.
      if (e && t-e.t < 220) label(x-23,y+16,"−"+Math.ceil(Number(e.eff)/100),"#fff0c8");
    }
    const gesture = last(gestures,t+impact);
    const age = t-(gesture?.t ?? -Infinity);
    const singer = phase === 1 && gesture?.tgt!=="e2";
    const target = singer ? singerX+(gesture?.tgt==="e1"?11:0) : right-21;
    const targetY = singer ? (gesture?.tgt==="e1"?93:48) : ground-40;
    const hurt = t-(last(hero.hits,t)?.t ?? -Infinity);
    const dead = t-hero.death;
    const pose:Pose = dead>=0 ? "death" : quiet ? "idle" : age+impact<cycle ? "attack" : hurt<160 ? "hit" : "idle";
    if (!sprites.has(pose)) sprites.set(pose,compose(pose));
    const {meta,art,ratio} = sprites.get(pose)!;
    const index = pose==="attack" ? heroAttackFrame(sequenceIndex(durations,age+impact),age+impact,durations)
      : animationFrame(meta,pose,quiet ? (dead>=0 ? 9999 : 0) : pose==="death" ? dead : pose==="hit" ? hurt : t);
    const cell = meta.frames[index]!;
    const reach = pose==="attack" && !ranged ? Math.min(1,Math.max(0,1-Math.max(0,Math.abs(age)-90)/310)) : 0;
    const x = left+round(Math.max(0,target-32-left)*reach);
    box(x-15,ground-1,32,3,"#121320");
    ctx.drawImage(art,cell.x*ratio,cell.y*ratio,meta.width*ratio,meta.height*ratio,
      x-meta.anchor.x,ground-meta.anchor.y,meta.width,meta.height);
    if (!quiet && ranged && pose==="attack" && age>=-flight && age<0) {
      box(target+(target-left-25)*age/flight,targetY+(targetY-ground+30)*age/flight,
        10,3,look.classId==="mage"?"#91f7ff":"#ffd57e");
    }
    if (!quiet && delta>=-130 && delta<85) {
      const span = Math.max(0,right-48-x);
      box(right-48-span*Math.min(1,1+delta/130),ground-31,13,4,"#fbd575");
    }
    health(hero,left,122,68);health(guardian,right,122,76);
    hit(hero,x,ground-27,left);
    hit(guardian,right-17,ground-43,w-25);
    const mend = last(heals,t);
    if (mend && t-mend.t<320) label(left,41,"+"+Math.ceil(Number(mend.eff)/100),"#8cf8b2");
    const veil = last(mirror,t), bell = last(knell,t), tell = last(warning,t);
    const mid = round(w/2);
    if (veil?.type==="status" && t<Number(veil.until) && fallen<0) {
      box(mid-44,3,88,18,"#121320");
      label(mid,17,veil.status==="mirror_physical"?"Steel guard":"Magic guard","#9bf7ff");
    }
    if (bell?.type==="status" && dead<0 && t<Number(bell.until)) label(left,60,"Knell","#ff9fbd");
    if (tell?.type==="status" && t<Number(tell.until) && fallen<0 && dead<0) {
      const remaining = Number(tell.until)-t;
      box(mid-39,3,78,18,"#20111b");
      label(mid,17,"Surge "+(Math.ceil(remaining/100)/10).toFixed(1)+"s","#ffaf78");
      box(mid-38,21,76,5,"#20111b");
      box(mid-37,22,74*remaining/(Number(tell.until)-tell.t),3,"#ff9752");
    }
    if (surge && t>=surge.t && t-surge.t<300) {
      label(mid,17,"Surge","#ffcb87");
      if (!quiet) for (let i=-3;i<=3;i++) box(x+i*7,ground-3-(t-surge.t)/10+Math.abs(i)*3,5,5,"#8effef");
    }
  };
}
