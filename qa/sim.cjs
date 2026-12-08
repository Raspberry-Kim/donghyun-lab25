const fs=require('fs'),vm=require('vm');
global.window=global;global.document={createElement:()=>({getContext:()=>({}),width:0,height:0})};
for(const f of ['sketch.js','level.js','game.js']) vm.runInThisContext(fs.readFileSync(__dirname+'/../src/'+f,'utf8'),{filename:f});
const DS=global.DS;
const [si,wi,scale,ticks,idle]=process.argv.slice(2).map(Number);
const t0=Date.now();const g=new DS.Game({stage:si,weapon:wi,seed:+process.env.SEED||7,scale:scale||100,demo:true});
console.log('build',Date.now()-t0,'ms',JSON.stringify(g.text().stats),'n',g.n,'field',g.eField,'res',g.eRes);
const none={l:0,r:0,u:0,d:0,a:0,b:0};
let t1=Date.now(),mx=0;
for(let i=0;i<(ticks||3000);i++){const a=Date.now();g.update(idle?none:DS.autoPilot(g));const d=Date.now()-a;if(d>mx)mx=d;
 if(i%1200===1199||g.mode!=='play'){const s=g.stats();console.log('t',g.t,g.mode,'left',s.left,'kills',s.kills,'aK',s.aKills,'fled',s.fled,'ally',s.ally,'/',s.ally0,'ff',s.ff,'keep',s.keep.toFixed(2),'wall',Math.round(g.wallFrac()*100),'n',g.n,'fx',g.fx.length,'dmg',Math.round(g.P.dmg),'ms/t',((Date.now()-t1)/1200).toFixed(2),'max',mx,g.msg?g.msg.txt:'');t1=Date.now();mx=0;}
 if(g.mode!=='play'){console.log('END t='+g.t,'rout',g.routT,g.mode,g.why,g.logs.join(' | '));break;}}
console.log(g.logs.join(' | '));
