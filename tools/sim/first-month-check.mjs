import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import assert from "node:assert/strict";
import { dirname,join } from "node:path";
const [file,days="60",active="3",light="1"]=process.argv.slice(2);
assert(file,"Pass the generated HTML file, number of days and runs per class for each style.");
const dir=dirname(file);
const html=readFileSync(file);
let checks=0;
const server=createServer((req,res)=>{res.writeHead(200,{'Content-Type':'text/html;charset=UTF-8'});res.end(html);});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH});
const errors=[];
try {
  for(const width of [390,1100]){
    const p=await b.newPage({viewport:{width,height:900}});
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto('http://127.0.0.1:'+server.address().port+'/');
    await p.screenshot({path:join(dir,'overview-'+width+'.png')});
    for(const mode of ['active','light']){
      await p.selectOption('#mode',mode);
      for(const cls of ['warrior','monk','mage','ranger','all']){
        await p.selectOption('#cls',cls);
        for(const day of new Set([1,7,30,Number(days)].filter(n=>n<=Number(days)))){
          await p.locator('#day').evaluate((e,d)=>{e.value=d;e.dispatchEvent(new Event('input'))},day);
          const info=await p.evaluate(()=>[document.getElementById('n').textContent,document.querySelectorAll('#details tr').length,document.querySelectorAll('#regions tr').length,document.body.scrollWidth<=innerWidth,document.querySelectorAll('svg').length]);
          const count=mode==="active"?Number(active):Number(light);
          assert.equal(await p.locator('#pauses tr').count(),count*(cls==="all"?4:1));
          assert.deepEqual(info,['Dag '+day,Number(days),11,true,2]);
          checks++;
        }
      }
    }
    await p.selectOption('#cls','all');
    await p.selectOption('#mode','active');
    await p.locator('#byrun summary').click();
    await p.locator('#byrun').screenshot({path:join(dir,'pauses-'+width+'.png')});
    await p.close();
  }
  assert.deepEqual(errors,[]);
  console.log("PASS report navigation and sizing, %d combinations",checks);
} finally{await b.close();server.close()}