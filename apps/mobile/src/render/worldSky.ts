import { Graphics } from "pixi.js";
import type { WorldEvent } from "@emberbound/game-core";

import { paintSeason } from "../art/worldWeather";

/** One background layer, stepped at 8 Hz on integer pixels. The three
 * foreground layers (actors, effects, HUD) retain their authored contrast. */
export class WorldSky {
  readonly ink=new Graphics();
  private season?:WorldEvent;
  private tick=-1;
  private width=0;
  private height=0;
  set(season?:WorldEvent) {
    if(this.season===season)return;
    this.season=season;
    this.tick=-1;
    this.ink.clear();
  }
  draw(w:number,h:number,ground:number,now:number,quiet:boolean){
    if(!this.season)return;
    const t=quiet?8:Math.floor(now/125), id=this.season.id;
    if(this.tick===t&&w===this.width&&h===this.height)return;
    this.tick=t;
    this.width=w;this.height=h;
    const g=this.ink.clear();
    const box=(x:number,y:number,width:number,height:number,color:number,alpha=1)=>
      g.rect(Math.floor(x),Math.floor(y),width,height).fill({color,alpha});
    paintSeason(id,w,h,ground,t,box);
  }
}
