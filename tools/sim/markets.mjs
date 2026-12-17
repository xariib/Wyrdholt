// node --import tsx tools/sim/markets.mjs
import assert from "node:assert/strict";
import {createProfile,ContentIndex,clanStock,eventStock,fieldMissionBoard,FIRST_FIELD_EVENT,huntResetAt} from "@emberbound/game-core";
import {CONTENT} from "@emberbound/game-content";
import {fieldCommand,recordFieldWork} from "../../packages/game-core/src/progression/fieldMissions.ts";
import {emptySocialState} from "../../apps/server/src/social/state.ts";
import {ledger,recordClan,transact,weekView} from "../../apps/server/src/social/weekly.ts";
const content=new ContentIndex(CONTENT);
const day=86400000;
for (const mode of ["casual","active","missed"]) {
  const active=mode!=="casual";
  const p=createProfile(content,{name:"Test",activeClassId:"mage",alternateClassId:"monk",masterSeed:1,nowWallMs:FIRST_FIELD_EVENT});
  let earned=0,basket={};
  for(let event=0;event<8;event++) {
    if(mode==="missed" && event%4===2)continue;
    const at=FIRST_FIELD_EVENT+(event*14+8)*day;
    for(const work of ["channel","salvage","supply","challenge","hunt","rift"]) recordFieldWork(p,at,work,active?100:1);
    const orders=fieldMissionBoard(p,at).orders.filter(o=>!o.daily);
    if(!active) for(const o of orders) if(o.target>1) recordFieldWork(p,at,o.work,1);
    const board=fieldMissionBoard(p,at);
    earned+=board.claimableSeals;
    assert.equal(fieldCommand(p,{type:"claimFieldRewards",event,earned:0},at),undefined);
    const stock=eventStock(event);
    for(const o of [{id:"relic",costs:[48]},...stock.filter(o=>["purse","smith"].includes(o.id)||["frame","outfit","familiar"].includes(o.style))]) {
      const offer=o.id,price=o.costs[0],purchases=p.fieldMissions.purchases;
      if(fieldCommand(p,{type:"buyFieldOffer",offer,price,event,purchases},at)===undefined) {
        const key=o.style??offer;
        basket[key]=(basket[key]??0)+1;
      }
    }
  }
  console.log(mode,"Seals",earned,p.fieldMissions.seals,JSON.stringify(basket));
  for (const n of [1,2,5,20]) {
    const s=emptySocialState();
    const members=Array.from({length:n},(_,i)=>"m"+i);
    s.guilds.g={id:"g",members};
    const start=huntResetAt(2975);
    for (const id of members) {
      s.memberships[id]="g";
      recordClan(s,id,start-1,{wins:1});
    }
    let paid=0,spent=0;
    basket={};
    for(let i=0;i<16;i++){
      const now=start+i*7*day;
      const l=ledger(s,now);
      for(const [j,id] of members.entries()){
        if(mode==="missed" && (i+j)%4===2)continue;
        recordClan(s,id,now,active?{orders:16,wins:200,duties:5,elites:12,bosses:5}:{orders:3,wins:20,duties:1,elites:2,bosses:1});
      }
      const view=()=>weekView(l,"m0","g",new Map());
      const buy=(offer,price)=>transact(l,"m0","g",{week:l.week,guildId:"g",quantity:1,offer,price,serial:view().serial},i+"-"+offer);
      if(!view().ready)continue;
      paid+=view().ready;
      assert(buy("claim"));
      for(const o of clanStock(l.week).filter(o=>o.id==="gold"||o.id==="scrap"||["frame","outfit","familiar"].includes(o.style))) {
        if(buy(o.id,o.costs[0])){
          const key=o.style??o.id;
          basket[key]=(basket[key]??0)+1;
          spent+=o.costs[0];
        }
      }
      assert.equal(view().tokens,paid-spent);
    }
    console.log(mode,n,"Tokens",paid,paid-spent,JSON.stringify(basket));
  }
}
