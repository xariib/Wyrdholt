// node tools/sim/first-month-view.mjs <active directory> <light directory> <output HTML>
import { readFileSync, writeFileSync } from "node:fs";
const [active, light, file] = process.argv.slice(2);
const load=dir=>JSON.parse(readFileSync(dir+"/report.json","utf8"));
const samples={active:load(active),light:load(light)};
const horizon=samples.active.all.daily.length;
if(horizon!==samples.light.all.daily.length || samples.active.all.version!==samples.light.all.version)throw Error("Compare matching versions and durations");
function view(){
  const horizon=samples.active.all.daily.length;
  const $=id=>document.getElementById(id);
  const dec=n=>n===null?"–":n.toLocaleString("da-DK",{maximumFractionDigits:2});
  const names=["Greenfields","Darkwood","Moonveil Marsh","Ironroot Pass","Ashen Mountains","Wisp Fen","Cinder Spire","Frostveil Peaks","Sunken Kingdom","The Hollow Realm","Worldtree"];
  const fmt=d=>d===null?"–":d<.04?dec(Math.round(d*1440))+" min":d<1?dec(d*24)+" t":dec(d)+" d";
  function show(){
    const sample=samples[$("mode").value], g=sample[$("cls").value], day=+$("day").value;
    const d=g.daily[day-1];
    $("total").textContent=g.n+(g.n===1?" karakter":" karakterer");
    $("n").textContent="Dag "+day;
    $("level").textContent=dec(d.level[1]);
    $("clear").textContent=dec(d.zones[1])+" / 11";
    $("win").textContent=(d.next.done??0)+" / "+g.n;
    $("xp").textContent=dec(d.xp);
    $("lag").textContent=g.stuck72+" ud af "+g.n+" havde mindst 72 timer uden et nyt trin. For "+g.stuckWeek+" gik der mindst syv døgn. Tid efter Worldtree tæller ikke som ventetid.";
    $("compare").innerHTML=["warrior","mage","ranger","monk"].map(id=>{
      const c=sample[id], row=c.daily[day-1];
      return "<tr "+(g===c?'class="highlight"':"")+"><td>"+id[0].toUpperCase()+id.slice(1)+"</td><td>"+dec(row.level[1])+"</td><td>"+dec(row.zones[1])+"</td><td>"+(row.next.done??0)+" / "+c.n+"</td><td>"+fmt(c.zones.worldtree.at[1])+"</td><td>"+c.stuckWeek+"</td></tr>";
    }).join("");
    $("intro").textContent=$("mode").value==="active"?"30 minutter ved start. Fra næste morgen fem minutter. Hver aften 30 minutter, også på første dag. Forskning, Shrine, udvalgte Challenges og The First 14 Days indgår.":"Lille kontrolgruppe med ét forløb pr. klasse. Efter 30 minutter ved start er der fem minutter dagligt. Ingen ekstra forskning, Shrine, Four Paths eller 14-dagesbelønninger.";
    const x=i=>36+i*895/(horizon-1), y=(v,max)=>177-v*151/max;
    const plot=(col,max,title,color)=>{
      const coords=side=>g.daily.map((d,i)=>[x(i),y(d[col][side],max)].join(","));
      let svg='<svg viewBox="0 0 960 213" role="img" aria-label="'+title+'">';
      for(const row of col==="level"?Array.from({length:max/5+1},(_,i)=>5*i):[0,2,4,6,8,10,11]){
        const py=y(row,max);
        svg+='<path stroke="#304045" d="M36 '+py+'H931"/><text x="4" y="'+(py+5)+'">'+row+'</text>';
      }
      for(const i of [1,...Array.from({length:10},(_,i)=>Math.ceil((i+1)*horizon/10))])svg+='<text x="'+x(i-1)+'" y="201" text-anchor="middle">'+i+'</text>';
      svg+='<polygon fill="'+color+'" opacity=".14" points="'+[...coords(0),...coords(2).reverse()].join(" ")+'"/>';
      svg+='<polyline stroke="'+color+'" stroke-width="3" fill="none" points="'+coords(1).join(" ")+'"/>';
      return svg+'<path stroke="#fff4dd" stroke-dasharray="4 5" d="M'+x(day-1)+' 18V178"/><circle fill="'+color+'" cx="'+x(day-1)+'" cy="'+y(d[col][1],max)+'" r="6"/></svg>';
    };
    $("lchart").innerHTML=plot("level",Math.max(30,Math.ceil(g.daily.at(-1).level[2]/5)*5),"Level efter hver dag","#96e2bf");
    $("zchart").innerHTML=plot("zones",11,"Gennemførte regioner","#ffca7c");
    $("levels").innerHTML=Object.keys(g.levels).map(Number).filter(l=>l>=21).map(l=>{const stat=g.levels[l];return "<tr><td>"+l+" → "+(l+1)+"</td><td>"+stat.completed+" / "+stat.reached+"</td><td>"+fmt(stat.elapsed[1])+"</td><td>"+fmt(stat.elapsed[2])+"</td><td>"+stat.days7+"</td></tr>";}).join("");
    $("pauses").innerHTML=(g.longest??[]).map(r=>{
      const name=names[Object.keys(g.zones).indexOf(r.id)];
      const time=r.days>=7?dec(r.days):dec(Math.floor(r.days*100)/100);
      return "<tr><td>"+r.cls[0].toUpperCase()+r.cls.slice(1)+"</td><td>"+r.seed+"</td><td>"+name+"</td><td>"+(r.stage||"Efter sejr")+"</td><td>"+fmt(r.at)+"</td><td class='"+(r.days>=7?"warn":"")+"'>"+time+" d"+(r.unfinished?"*":"")+"</td><td>"+r.losses+"</td></tr>";
    }).join("");
    $("byrun").hidden=!g.longest;
    $("regions").innerHTML=Object.values(g.zones).map((z,i)=>{
      const stuck=Object.values(z.days3).reduce((a,b)=>a+b,0);
      return "<tr><td>"+names[i]+"</td><td>"+z.clears+"/"+z.entered+"</td><td>"+fmt(z.at[1])+"</td><td>"+fmt(z.elapsed[1])+"</td><td>"+fmt(z.wait[1])+"</td><td>"+dec(z.failures)+"</td><td class='"+(stuck?"warn":"")+"'>"+stuck+"</td><td>"+z.days7+"</td></tr>";
    }).join("");
    $("details").innerHTML=g.daily.map(r=>"<tr "+(r.day===day?'class="highlight"':"")+"><td>"+r.day+"</td><td>"+dec(r.level[1])+"</td><td>"+dec(r.mastery)+"</td><td>"+dec(r.xp)+"</td><td>"+dec(r.zones[1])+"</td><td>"+(r.next.done??0)+"</td><td>"+(r.claims[14]??0)+"</td></tr>").join("");
  }
  for(const id of ["cls","day","mode"])$(id).oninput=show;
  show();
}
const html=`<!doctype html><html lang="da"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Wyrdholt · De første ${horizon} dage</title>
<style>
*{box-sizing:border-box}body{background:#0d191f;color:#f8eed8;font:16px/1.5 system-ui;margin:0 auto;padding:32px 16px 70px;max-width:1060px}b,output,.warn{color:#ffca7c}
h1,h2{font-family:Georgia,serif;line-height:1.12;margin:14px 0}h1{font-size:clamp(34px,6vw,60px)}h2{font-size:26px;margin-top:30px}
p,small,th{color:#bdd1cd}p{max-width:85ch}label{display:flex;flex-direction:column;gap:4px}select,input{font:inherit;min-height:44px;background:#193139;color:#fff4dd;border:1px solid #416063;border-radius:4px;padding:4px;accent-color:#96e2bf}
header,section{display:flex;flex-wrap:wrap;gap:12px}header label,section div{flex:1;min-width:145px}section div{background:#182932;padding:15px 12px;border-top:2px solid #416063}strong{font:700 26px Georgia;display:block;margin-top:6px;color:#96e2bf}section div:last-child strong{font-size:clamp(18px,5.25vw,26px)}svg{width:100%;min-width:540px;display:block}text{fill:#bdd1cd;font:15px system-ui}
.scroll{overflow-x:auto}table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}th,td{text-align:right;padding:8px 10px;border-bottom:1px solid #284149;white-space:nowrap}td:first-child,th:first-child{text-align:left}th{font-size:14px}.highlight,tr:hover{background:#244045}summary{cursor:pointer;padding:12px 0;color:#ffca7c}
</style><b>WYRDHOLT · IDLE &nbsp; / &nbsp; ${samples.active.all.version?.split("/").at(-1)??"0.17.156"}</b><h1>De første ${horizon} dage</h1>
<p>Simulerede karakterer fra level 1. Vælg spillestil, klasse og dag for at se forløbet. Dag 1 dækker de første 24 timer. Ventetid måles i forløbet tid, inklusive offline Farm.</p>
<header><label>Spillestil<select id="mode"><option value="active">Morgen og aften</option><option value="light">Kort kontrol</option></select></label>
<label>Klasse<select id="cls"><option value="all">Alle klasser</option><option value="warrior">Warrior</option><option value="mage">Mage</option><option value="ranger">Ranger</option><option value="monk">Monk</option></select></label>
<label><output id="n" for="day"></output><input type="range" min="1" max="${horizon}" value="${horizon}" id="day"></label></header>
<p><b id="total"></b> · <span id="intro"></span></p>
<section><div>Level<strong id="level"></strong></div><div>Regioner klaret<strong id="clear"></strong></div><div>Worldtree klaret<strong id="win"></strong></div><div>Samlet XP<strong id="xp"></strong></div></section>
<p>Level, regioner og XP er medianer ved dagens slutning. Worldtree viser antal karakterer. De lyse bånd dækker 10.–90. percentil. Den lodrette streg markerer den valgte dag.</p>
<h2>Level over tid</h2><div class="scroll" id="lchart"></div>
<h2>Gennemførte regioner</h2><div class="scroll" id="zchart"></div>
<h2>Sammenlign klasser</h2>
<div class="scroll"><table><thead><tr><th>Klasse</th><th>Level</th><th>Regioner</th><th>Worldtree klaret</th><th>Tid til sejr</th><th>Stop ≥ 7 d</th></tr></thead><tbody id="compare"></tbody></table></div>
<p>De første tre tal følger din valgte dag. De to sidste gælder hele perioden og viser mediantiden til sejr over Worldtree blandt dem, der vandt, og antal karakterer med mindst en uge på samme kamptrin.</p>
<h2>Tid til næste level</h2><p>Ventetiderne gælder karakterer, der faktisk nåede næste level. Sidste kolonne inkluderer også karakterer med mindst en uges ventetid, som stadig manglede næste level efter ${horizon} dage.</p>
<div class="scroll"><table><thead><tr><th>Level</th><th>Videre / nået</th><th>Median</th><th>90. percentil</th><th>≥ 7 d</th></tr></thead><tbody id="levels"></tbody></table></div>
<h2>Hvor gik progressionen i stå?</h2><p id="lag"></p>
<div class="scroll"><table><thead><tr><th>Region</th><th>Klaret / nået</th><th>Fra start</th><th>I region</th><th>Ved boss</th><th>Bossnederlag</th><th>≥ 3 d</th><th>≥ 7 d</th></tr></thead><tbody id="regions"></tbody></table></div>
<p>Tider og nederlag er medianer for hele perioden. Fra start medtager kun gennemførte regioner. Tid i regionen og ved bossen måles fra første afgjorte forsøg og højst til dag ${horizon}. De sidste kolonner tæller karakterer med en pause i fremgangen på samme trin, også når de fortsætter med Farm.</p>
<details id="byrun"><summary>Længste ophold på samme trin for hver karakter</summary>
<p>Sorteret efter varighed i hele perioden. Start viser tid fra spilstart. En stjerne betyder, at karakteren stadig var på trinnet ved målingens slutning. Tider under syv døgn er rundet ned til to decimaler.</p>
<div class="scroll"><table><thead><tr><th>Klasse</th><th>Seed</th><th>Region</th><th>Trin</th><th>Start</th><th>Varighed</th><th>Nederlag</th></tr></thead><tbody id="pauses"></tbody></table></div></details>
<details><summary>Vis alle ${horizon} dage</summary><div class="scroll"><table><thead><tr><th>Dag</th><th>Level</th><th>Mastery</th><th>XP</th><th>Regioner</th><th>Worldtree klaret</th><th>14 gaver hentet</th></tr></thead><tbody id="details"></tbody></table></div></details>
<p>Hver karakter beholder sin startklasse hele vejen og bruger første talentgren, automatisk valg af udstyr, Forge, Hunts og offline Farm. Modellen tager hurtige beslutninger og måler spillets regler. Den måler ikke menneskelige vaner eller fastholdelse.</p>
<script>const samples=${JSON.stringify(samples)};(${view.toString()})();</script></html>`;
writeFileSync(file,html);
