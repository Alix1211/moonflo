// Run from repository root with Node and @napi-rs/canvas. Never opens a player's save.
const {createCanvas,Image}=require('@napi-rs/canvas'),fs=require('fs'),vm=require('vm');
const elements={},db=new Map();
function canvas(){return Object.assign(createCanvas(1000,600),{style:{},remove(){},addEventListener(){}})}
const env={console,Image:class extends Image{set src(v){const path='web/'+v.split('?')[0];if(fs.existsSync(path))super.src=fs.readFileSync(path)}},
document:{getElementById:id=>elements[id]??=canvas(),createElement:canvas,addEventListener(){}},
location:{search:'',href:'http://localhost/'},navigator:{userAgent:''},innerWidth:1000,innerHeight:600,
addEventListener(){},setTimeout(){},setInterval(){},clearTimeout(){},performance,URLSearchParams,
localStorage:{getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)},snapshot:n=>fs.writeFileSync('/tmp/'+n+'.png',elements.game.toBuffer('image/png'))};
env.window=env;vm.createContext(env);
const files=JSON.parse(fs.readFileSync('web/index.html','utf8').match(/var files = (\[.*?\])/)[1].replaceAll("'",'"'));
for(const f of files)vm.runInContext(fs.readFileSync('web/js/'+f+'.js','utf8'),env,{filename:f});
setTimeout(()=>vm.runInContext(`
G.S=newState();G.S.gems=350;G.S.flowers.tulip=10;Workshop05.state().step=4;
const list=MoonExpansion.data().spirits;
for(let type of ['water','earth','fire'])list.push({type,stamina:12,bed:-1,bond:0,next:0});
const m=Expansion09.ensure();
const check=(v,n)=>{if(!v)throw Error(n)};check(list[0].stamina===100,'migration');
m.honey=2;G.screen='spiritHouse';resize();
const h=G.screens.spiritHouse;
window.draw=()=>{G.dirty=true;frame0()};
const tap=(x,y)=>{draw();h.down({x,y});h.up({x,y},true);draw()};
const btn=(i=0)=>{draw();let b=G.popup.btns[i];if(b.disabled)throw Error('disabled');b.fn();draw()};
{

 const dew={type:'water',nickname:'이슬',badge:true,bed:-1,stamina:82,bond:7,next:0};
 list.push(dew);m.lastDiscovery=SpiritHome.day();G.S.flowers.tulip=0;
 h.onEnter();btn();btn();tap(1100,480);
 for(let k=0;k<10;k++)btn(k);
 btn();check(list.length===4&&list[3]===dew&&dew.badge&&dew.bond===7,'keep dew');
 btn();btn(1);check(G.popup.title.includes('달빛 상점')&&G.S.gems===350&&!m.magicJar,'no auto purchase');
 G.popup=null;h.onEnter();check(!G.popup,'no repeat');
 list.pop();delete m.dewStoryDone;delete m.moonLessonDone;delete m.lastDiscovery;G.S.flowers.tulip=10;
}
for(let j=0;j<3;j++){
 h.onEnter();btn();btn();
 if(j===1)SpiritHome.progress('earth',15);
 if(j===2)for(const room of ['jam','tea','perfume']){MoonExpansion.data().jobs[room]={id:0,until:0};MoonExpansion.collect(room)}
 tap(1100,480);
 if(!j)for(let k=0;k<10;k++)btn();
 btn();check(list.length===4+j,'award '+j);
 if(!j){btn();btn();check(!G.popup&&!list[3].badge&&!m.magicJar&&G.S.gems===350,'skip lesson');}
 h.onEnter();check(!G.popup,'daily');m.lastDiscovery--;
}
check(!G.S.flowers.tulip,'gift');
for(let i=0;i<6;i++){tap(640+144*i,270);tap(1000,480);btn();check(list[i].badge,'badge '+i)}
tap(1000,480);btn(1);check(m.magicJar&&G.S.gems===0,'price');
save(true);G.S=loadState();check(MoonExpansion.data().spirits.length===6&&Expansion09.state().magicJar,'reload');
window.testWork=()=>{
 const s=MoonExpansion.data().spirits,m=Expansion09.state(),t=Date.now();
 for(const a of s){a.next=t-3600000;a.metAt=t-3600000;a.stamina=0}
 for(const a of s.filter(a=>a.type!=='water')){a.badgeOff=true;a.bed=-1}
 m.honey=1;m.workSince=t-3600000;m.leftAt=m.workSince;
 const fruit=Farm03.data('fruit');fruit.beds[0].fill(null);fruit.beds[0]=Array.from({length:16},()=>({s:'seed',wet:false,f:'berry'}));
 G.S.beds[0][0]={s:'seed',wet:false,f:'tulip'};
 Expansion09.collectAway(t);check(G.S.beds[0][0].s==='bloom','bloom');check(m.honey===0&&s[0].stamina===94&&s[3].stamina===0,'work '+JSON.stringify(s[0]));check(fruit.beds[0][2].s==='seed','trial');
 m.honey=2;Expansion09.collectAway(t);Expansion09.work(t+5000);check(m.honey===2,'idle refill');
 G.S.beds[0][0]={s:'seed',wet:false,f:'tulip'};s[0].stamina=0;
 Expansion09.work(t+9000);check(m.honey===1&&s[0].stamina===99,'online');
};G.toast=null;draw();
snapshot('room');
check(Farm03.art('friends')&&Farm03.art('spiritRoom'),'room art');
testWork();
const team=MoonExpansion.data().spirits,now=Date.now(),state=Expansion09.state();
const jobs=MoonExpansion.data().jobs;
jobs.jam={id:0,until:now+30000};
for(const a of team){a.badgeOff=false;a.stamina=100;a.next=0}
Expansion09.work(now);
check(jobs.jam.until===now+22000&&team[2].stamina+team[5].stamina===199,'one aid');
check(G.S.beds[0][1].s==='tilled','earth');
check(G.S.beds[0][1].f==null,'no planting');
const honey=state.honey;
state.magicJar=false;team.forEach(a=>a.stamina=0);
G.S.beds[0][1]={s:'seed',wet:false,f:'tulip'};
Expansion09.work(now+30000);check(state.honey===honey&&!G.S.beds[0][1].wet,'no jar');
state.magicJar=true;state.honey=0;Expansion09.work(now+40000);check(!G.S.beds[0][1].wet,'stock empty');
tap(1000,480);snapshot('shop');console.log('PASS');
`,env),250);
