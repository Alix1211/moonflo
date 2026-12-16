'use strict';

const SpiritHome = (() => {
  const thresholds = [
    { days:2, bonds:3, meals:1 },
    { days:5, bonds:7, meals:3 },
  ];
  const types={water:0,earth:1,fire:2};
  const actors=[];
  const effects=[];
  let chosen=0, drag=null, lastFrame=0;
  const day = (t=Date.now()) => {
    const d=new Date(t);
    return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000;
  };
  const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
  const owned=()=>MoonExpansion.data().spirits;
  function care(s, now=day()) {
    return s.care ||= {firstDay:now,lastDay:now,bonds:0,meals:0,level:s.bond>=12?2:s.bond>=5?1:0};
  }
  function advance(s, today) {
    const c=care(s,today);
    if(today<c.lastDay)return false;
    let changed=c.lastDay!==today;
    c.lastDay=today;
    while (c.level<2) {
      const n=thresholds[c.level];
      if(today-c.firstDay<n.days || c.bonds<n.bonds || c.meals<n.meals)break;
      c.level++;changed=true;
      toast('정령이 한 단계 자랐어요');
      sparkle(chosen,'#ffda89',13);
    }
    return changed;
  }
  function bond(i, today=day()) {
    const s=owned()[i];if(!s)return false;
    const c=care(s,today);
    if(today<c.lastDay||c.bondDay===today)return false;
    c.bondDay=today;c.bonds++;
    advance(s,today);save(true);return true;
  }
  function feed(i=chosen,today=day()){
    const s=owned()[i];
    if(!s||!Expansion09.feed(s))return false;
    const c=care(s,today);
    c.mealDay=today;c.meals++;
    advance(s,today);save(true);sparkle(i,'#f8df96',12);
    return true;
  }
  function refresh() {
    const today=day();
    let changed=false;
    for(const s of owned()){
      if(!s.care)changed=true;
      if(advance(s,today))changed=true;
    }
    if(changed)save(true);
  }
  function syncActors(t) {
    const count=owned().length;
    while(actors.length<count){
      const i=actors.length;
      const x=.25+(i%3)*.21, y=.66+Math.floor(i/3)*.10;
      actors.push({x,y,tx:x,ty:y,seed:i*1.47,tNext:t+850+i*410,ripple:0});
    }
    actors.length=count;
    chosen=Math.min(chosen,Math.max(0,count-1));
  }
  function animate(t) {
    const dt=Math.min(45,Math.max(0,t-lastFrame));
    lastFrame=t;
    syncActors(t);
    actors.forEach((a,i)=>{
      if(drag?.i===i)return;
      if(t>=a.tNext){
        const dx=(Math.random()-.5)*.23,dy=(Math.random()-.5)*.15;
        a.tx=clamp(a.x+dx,.13,.87);a.ty=clamp(a.y+dy,.57,.83);
        a.tNext=t+1300+Math.random()*1800;
      }
      const stride=1-Math.exp(-dt/460);
      a.x+=(a.tx-a.x)*stride;a.y+=(a.ty-a.y)*stride;
    });
  }
  const geometry=()=>{
    const {W,H}=G.L,pad=G.mode==='pad';
    return {W,H,size:pad?167:209,lift:pad?25:34};
  };
  function point(a,i,t) {
    const {W,H,size,lift}=geometry();
    const free=drag?.i!==i;
    const bounce=free?Math.abs(Math.sin(t/265+a.seed)):0;
    const reaction=Math.max(0,1-(t-a.ripple)/520);
    return {x:a.x*W,y:a.y*H-bounce*lift-reaction*lift,scale:1+bounce*.07+reaction*.09,size};
  }
  function sparkle(i,color,n=6) {
    if(!actors[i])return;
    const t=Date.now(), p=point(actors[i],i,t);
    for(let j=0;j<n;j++){
      const f=j/n*2*Math.PI;
      effects.push({x:p.x,y:p.y-p.size*.13,dx:Math.cos(f)*p.size*.44,dy:Math.sin(f)*p.size*.33-p.size*.18,color,until:t+660});
    }
    if(effects.length>100)effects.splice(0,effects.length-100);
  }
  function draw(t=Date.now()) {
    const {W,H}=geometry();
    if(!Farm03.renderCover(ctx,Farm03.art('spiritRoom'),W,H)){ctx.fillStyle='#397c69';ctx.fillRect(0,0,W,H);}
    animate(t);
    const slips=owned(),selected=slips[chosen];
    if(selected){
      const name=Expansion09.names[Expansion09.spiritType(selected)];
      const status=selected.stamina<=0?'쉬는 중 · 꿀 필요':selected.bed<0?'쉬는 중':'힘 '+selected.stamina+'/'+Expansion09.staminaMax;
      text(name+' · '+status,W*.5,H*.13,G.mode==='pad'?38:48,'#fff9e7','center',true);
    }
    for(const i of actors.map((_,i)=>i).sort((a,b)=>actors[a].y-actors[b].y)){
      const a=actors[i], s=slips[i], {x,y,scale,size}=point(a,i,t);
      const im=Farm03.art('spirits'), spec=s.type||s.kind||'water';
      ctx.save();
      ctx.fillStyle='rgba(53,53,32,.22)';ctx.beginPath();ctx.ellipse(x,a.y*H+size*.07,size*.27,size*.082,0,0,Math.PI*2);ctx.fill();
      if(i===chosen&&actors.length>1){ctx.strokeStyle='rgba(255,232,151,.74)';ctx.lineWidth=3;ctx.stroke();}
      if(im){
        const sw=im.width/3,sh=im.height/3;
        ctx.drawImage(im,sw*care(s).level,sh*(types[spec]??0),sw,sh,x-size*scale/2,y-size/2,size*scale,size);
      } else MoonExpansion.drawSlime(x,y,size*.33,t,drag?.i===i);
      ctx.restore();
    }
    for(let i=effects.length-1;i>=0;i--){
      const a=effects[i],u=(a.until-t)/660;
      if(u<=0){effects.splice(i,1);continue;}
      ctx.save();ctx.globalAlpha=u*u;ctx.fillStyle=a.color;ctx.beginPath();
      ctx.arc(a.x+(1-u)*a.dx,a.y+(1-u)*a.dy,6+4*u,0,Math.PI*2);ctx.fill();ctx.restore();
    }
  }
  function hit(p,t) {
    const order=actors.map((_,i)=>i).sort((a,b)=>actors[b].y-actors[a].y);
    return order.find(i=>{
      const {x,y,size}=point(actors[i],i,t);
      return Math.abs(x-p.x)<=size*.46&&Math.abs(y-p.y)<=size*.47;
    });
  }
  function enter() {
    const t=Date.now();
    lastFrame=t;drag=null;syncActors(t);refresh();Expansion09.meetWater();
  }
  function down(p) {
    const t=Date.now(),i=hit(p,t);
    if(i==null)return;
    chosen=i;drag={i,x:p.x,y:p.y,ox:actors[i].x-p.x/G.L.W,oy:actors[i].y-p.y/G.L.H,moved:false};
    G.dirty=true;
  }
  function move(p) {
    if(!drag)return;
    if(!drag.moved&&Math.hypot(drag.x-p.x,drag.y-p.y)<13)return;
    drag.moved=true;
    const a=actors[drag.i];
    a.x=clamp(p.x/G.L.W+drag.ox,.13,.87);a.y=clamp(p.y/G.L.H+drag.oy,.53,.86);
    a.tx=a.x;a.ty=a.y;
  }
  function up(_p,tap) {
    if(!drag)return;
    const {i,moved}=drag;drag=null;
    const a=actors[i]; if(!a)return;
    a.tNext=Date.now()+800;a.ripple=Date.now();
    if(tap||moved){const first=bond(i);sparkle(i,first?'#ff9fa9':'#b9eee3',first?9:4);}
    G.dirty=true;
  }
  function buttonOpt(id){
    const s=owned()[chosen],m=Expansion09.ensure();
    if(id==='spiritFeed')return {label:'꿀 '+m.honey+'병',disabled:!s,icon:G.img.icon_spiritFeed};
    if(id==='spiritSeeds')return {label:'씨앗 바구니',disabled:!Object.keys(m.seedBasket).length};
    if(id==='spiritAssign')return {label:'일 맡기기',disabled:!s};
    return {};
  }
  function chooseWork(s){
    const type=Expansion09.spiritType(s), slots=[];
    if(type==='fire')slots.push(['workshop05',0,'공방 작업대']);
    else{
      G.S.beds.forEach((_,i)=>slots.push(['garden',i,'꽃 정원 '+(i+1)+'번']));
      for(const group of ['fruit','herb']){
        if(!Expansion09.unlocked(group))continue;
        Farm03.data(group).beds.forEach((_,i)=>slots.push([group+'Farm',i,Farm03.title[group]+' '+(i+1)+'번']));
      }
    }
    slots.push(['garden',-1,'쉬게 두기']);
    openPopup({title:Expansion09.names[type]+'에게 일 맡기기',draw(r){
      this.btns=[];
      const help=type==='fire'?'직접 시작한 공방 작업 시간을 줄여 줘요.':('한 번에 '+Expansion09.workSize(s)+'칸 · 맡긴 밭부터 최대 '+Expansion09.bedRange(s)+'개 밭을 돌봐요.');
      wrap(help,r[0]+16,r[1]+32,r[2]-32,34,'#5c3d1e');
      const area=[r[0],r[1]+88,r[2],r[3]-88],cols=G.mode==='pad'?3:2,gap=15,h=90;
      const w=(r[2]-(cols-1)*gap)/cols, rows=Math.ceil(slots.length/cols);
      scrollBegin(this,area,rows*(h+gap)-gap);
      slots.forEach(([screen,bed,label],i)=>{
        const rect=[area[0]+(i%cols)*(w+gap),area[1]+Math.floor(i/cols)*(h+gap),w,h];
        button(rect,label,{size:32,active:(s.workScreen||'garden')===screen&&s.bed===bed});
        const visible=scrollHit(this,area,rect);
        if(visible)this.btns.push({rect:visible,fn:()=>{Expansion09.assign(s,screen,bed);G.popup=null;}});
      });
      scrollEnd(this,area);
    }});
  }
  BUTTONS.spiritHouse=['spiritFeed','garden','spiritAssign','spiritSeeds'];
  G.screens.spiritHouse={onEnter:enter,onMode:()=>{drag=null;},cancel:()=>{drag=null;},busy:()=>true,draw,down,move,up,buttonOpt,
    onButton(id){
      const s=owned()[chosen];
      if(id==='spiritAssign'&&s)chooseWork(s);
      if(id==='spiritFeed'&&s){
        if(feed())toast('꿀 한 병을 먹고 힘을 되찾았어요.');
        else Expansion09.explain('정령 돌보기',[s.stamina>=Expansion09.staminaMax?'지금은 힘이 충분해요. 정령이 일을 하다 지치면 꿀을 주세요.':'꿀이 다 떨어졌어요. 마을 잡화점에서 정령 꿀을 살 수 있어요.']);
      }
      if(id==='spiritSeeds'){
        const items=Object.entries(Expansion09.state().seedBasket);
        if(items.length)Expansion09.explain('정령이 모아 온 씨앗',[
          items.map(([id,n])=>(FLOWER[id]?.name||Farm03.all[id]?.name)+' '+n+'개').join(' · '),
          '확인을 누르면 씨앗을 챙겨요. 밭에서 평소처럼 골라 심을 수 있어요.',
        ],Expansion09.collectSeeds);
      }
    }};
  return {feed,bond,refresh,day};
})();
