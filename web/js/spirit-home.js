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
  let checkedDay;
  function refresh(entering=false) {
    const today=day();
    let changed=false;
    for(const s of owned()){
      if(!s.care)changed=true;
      if(advance(s,today))changed=true;
    }
    if(changed)save(true);
    if(entering)checkedDay=today;
    else if(checkedDay!==today&&!G.popup&&!drag&&!G.syncHold&&!G.restoring){
      checkedDay=today;
      welcome();
    }
  }
  const friends=[
    {type:'water',name:'이슬',title:'돌아오는 꽃배',story:'달해가 연못에 꽃 한 송이를 띄웠어요. 건너편 갈대가 사각거리더니 꽃이 다시 발치로 돌아왔어요.',goal:'“누가 밀어 주는 걸까? 일반꽃 열 송이를 한 송이씩 띄워 봐야지.”',finish:'열 번째 꽃배에 작은 손님이 타고 왔어요. “난 이슬이야. 이번엔 내가 건너왔어!”'},
    {type:'earth',name:'토리',title:'바구니 밑의 쪽지',story:'빈 바구니 밑에 흙 묻은 쪽지가 끼어 있어요. ‘열다섯 개만 따 주세요. 너무 무거워요.’',goal:'“가지가 많이 처졌네. 과일 열다섯 개를 따고 여기로 돌아오자.”',finish:'마지막 가지를 받치던 두 손이 쏙 나왔어요. “난 토리야. 이제 팔 좀 내려도 되겠다!”'},
    {type:'fire',name:'노을',title:'유리창에 남은 그림',story:'공방 창에 서린 김 위로 누군가 잼 단지와 찻잔, 향수병을 그려 놓았어요.',goal:'“잼과 차, 향수를 하나씩 수거해서 여기 놓아 볼까?”',finish:'향수병 뒤에서 작은 불꽃이 고개를 내밀었어요. “난 노을이야. 저 안에 향기를 어떻게 넣었어?”'}
  ];
  const nameOf=s=>s.nickname||Expansion09.names[Expansion09.spiritType(s)];
  function meal(s,t){
    const d=day(t),c=care(s,d);
    c.meals++;c.mealDay=d;
  }
  function atlas(col,row,x,y,w){
    const im=Farm03.art('friends');
    if(!im)return;
    const xs=[0,109,229,360],ys=[0,111,222,334,480];
    const a=xs[col],b=ys[row],sw=xs[col+1]-a,sh=ys[row+1]-b,k=w/Math.max(sw,sh);
    ctx.drawImage(im,a*im.width/360,b*im.height/480,sw*im.width/360,sh*im.height/480,
      x+(w-sw*k)/2,y+(w-sh*k)/2,sw*k,sh*k);
  }
  function paint(s,x,y,w){
    const row=types[Expansion09.spiritType(s)],col=Expansion09.stage(s);
    const im=Farm03.art('spirits');
    if(s.nickname&&Farm03.art('friends'))atlas(col,row,x,y,w);
    else if(im)ctx.drawImage(im,col*im.width/3,row*im.height/3,im.width/3,im.height/3,x,y,w,w);
    if(s.badge&&!s.badgeOff)atlas(0,3,x+w*.45,y+w*.52,w*.34);
  }
  const dewdrop=()=>owned().find(s=>s.nickname===friends[0].name);
  function replayFirst(m){
    return !m.dewStoryDone && dewdrop()
      && !owned().some(s=>friends.slice(1).some(f=>f.name===s.nickname));
  }
  function nextFriend(){
    const m=Expansion09.state();
    if(!m.house||!friends.every(f=>Expansion09.owns(f.type)))return;
    if(replayFirst(m))return friends[0];
    if(day()<=(m.lastDiscovery??-1))return;
    return friends.find(f=>!owned().some(s=>s.nickname===f.name));
  }
  function invite(){
    const f=nextFriend(),m=Expansion09.state();
    if(f===friends[0]&&replayFirst(m)&&m.visit&&!m.visit.replay){
      m.pendingVisit=m.visit;delete m.visit;save(true);
    }
    if(f&&f!==friends[0]&&!m.visit&&m.pendingVisit?.type===f.type){
      m.visit=m.pendingVisit;delete m.pendingVisit;save(true);
    }
    if(!f||m.visit||G.popup)return;
    const replay=!!replayFirst(m);
    Expansion09.explain(f.title,[f.story,replay?'달해  “지난번에 띄운 꽃 열 송이가 다 돌아왔네. 한 송이씩 다시 띄워 볼까?”':'달해  '+f.goal],()=>{
      if(m!==Expansion09.state()||nextFriend()!==f||m.visit)return;
      m.visit={type:f.type,n:0,rooms:[],replay};save(true);
    });
  }
  function progress(type,value){
    const q=G.S.expansion09?.visit;
    if(!q||q.type!==type)return;
    if(type==='earth')q.n=Math.min(15,q.n+value);
    if(type==='fire'&&!q.rooms.includes(value))q.rooms.push(value);
  }
  function claim(){
    const f=nextFriend(),m=Expansion09.state(),q=m.visit;
    if(!f||!q||q.type!==f.type||G.syncHold||G.restoring)return;
    if(f.type==='water'&&q.n<10){
      openPopup({title:'연못에 꽃 띄우기',draw(r){
        this.btns=[];
        const [x,y,w,h]=r;
        text('꽃배 '+q.n+' / 10   ·   누르면 한 송이씩 띄워요',x+w/2,y+40,35,'#714629','center');
        if(q.replay){
          const cells=gridRects([x,y+110,w,h-145],5,2,18);
          cells.forEach((rect,i)=>{
            const disabled=!!((q.sent||0)&(1<<i));
            button(rect,disabled?'띄웠어요':'꽃배 '+(i+1),{size:31,disabled});
            this.btns.push({rect,disabled,fn:()=>{
              if(G.syncHold||G.restoring||m!==Expansion09.state()||m.visit!==q||(q.sent&(1<<i)))return;
              q.sent=(q.sent||0)|(1<<i);q.n++;save(true);
              if(q.n===10){G.popup=null;claim();}
            }});
          });
          return;
        }
        FLOWERS.forEach((flower,i)=>{
          const n=G.S.flowers[flower.id]||0;
          const rect=[x+i%3*w/3,y+90+Math.floor(i/3)*122,w/3-12,106];
          button(rect,flower.name+'  '+n,{size:34,disabled:!n});
          this.btns.push({rect,disabled:!n,fn:()=>{
            if(G.syncHold||m.visit!==q||q.n>=10||!(G.S.flowers[flower.id]>0))return;
            G.S.flowers[flower.id]--;q.n++;save(true);
            if(q.n===10){G.popup=null;claim();}
          }});
        });
      }});return;
    }
    if(f.type==='earth'&&q.n<15)return toast('과일을 '+(15-q.n)+'개 더 수확해 주세요.');
    if(f.type==='fire'&&q.rooms.length<3)return toast('아직 필요한 것 · '+['잼','차','향수'].filter((_,i)=>!q.rooms.includes(['jam','tea','perfume'][i])).join(' · '));
    Expansion09.explain(f.name+'의 첫 인사',[f.finish],()=>{
      if(G.syncHold||G.restoring||m!==Expansion09.state()||nextFriend()!==f||m.visit!==q)return;
      const now=Date.now();
      const s=(q.replay&&dewdrop())||{type:f.type,nickname:f.name,badge:false,bed:-1,bond:0,next:now+3000,cursor:0,stamina:Expansion09.staminaMax,metAt:now,seedAt:now};
      if(!owned().includes(s)){care(s);owned().push(s);}
      chosen=owned().indexOf(s);
      if(f===friends[0])m.dewStoryDone=true;
      m.lastDiscovery=day();delete m.visit;syncActors(now);save(true);sparkle(chosen,'#ffdb85',16);
      if(f===friends[0])shopLesson(s);
    },r=>atlas(0,types[f.type],r[0]+40,r[1]+210,180));
  }
  function shopLesson(s){
    const m=Expansion09.state();
    if(m.moonLessonDone||G.popup||!s)return;
    const lines=[
      '“달해 씨, 이슬이에게 달빛 금배지를 달아 주면 물 줄 곳을 스스로 찾아가요. 배지는 한 친구에게만 쓸 수 있어요.”',
      '“마법 꿀병은 모두 함께 써요. 힘이 20 이하가 되면 모아 둔 꿀을 한 병씩 먹으니, 꿀이 떨어지면 채워 주세요.”'
    ];
    openPopup({title:'소연 · 달빛 상점',page:0,mustRead:true,draw(r){
      const [x,y,w,h]=r,i=this.page;
      atlas(i,3,x,y,200);
      wrap(lines[i],x+220,y+50,w-240,39,'#5c3d1e');
      const have=i?m.magicJar:s.badge;
      text((i?'마법 꿀병':'이슬의 금배지')+'  ·  '+(have?'이미 보유 중':'50 다이아')+'     보유 '+G.S.gems+' 다이아',x+w/2,y+290,35,'#754624','center');
      const done=show=>{
        if(m!==Expansion09.state()||G.syncHold||G.restoring||G.popup!==this)return;
        m.moonLessonDone=true;save(true);G.popup=null;
        if(show)shop(s);
      };
      this.btns=[];
      const add=(cx,label,fn)=>{
        const rect=[cx-210,y+390,420,110];
        button(rect,label,{size:36});this.btns.push({rect,fn});
      };
      if(!i)add(x+w/2,'다음',()=>{this.page=1;});
      else {
        add(x+w*.26,'나중에',()=>done(false));
        add(x+w*.74,'달빛 상점 보기',()=>done(true));
      }
    }});
  }
  function shop(s){
    const m=Expansion09.state();
    openPopup({title:'달빛 상점   ·   보유 '+G.S.gems+' 다이아',draw(r){
      this.btns=[];
      const [x,y,w]=r;
      for(let i=0;i<2;i++){
        const top=y+i*276,have=i?m.magicJar:s.badge;
        atlas(i,3,x,top+20,205);
        text(i?'마법의 꿀병':'달빛 금배지 · '+nameOf(s),x+225,top+48,42,'#754624');
        text(i?'힘 20 이하일 때 꿀 한 병 자동 사용 · 전원 공용':'맡기지 않아도 할 일을 찾아요. 이 정령 전용',x+225,top+111,32,'#855c3b');
        const rect=[x+225,top+144,w-240,104];
        const label=have?(i?'설치 완료 · 꿀 '+m.honey+'병':s.badgeOff?'다시 장착':'배지 벗기'):'50 다이아로 구매';
        const disabled=have?!!i:!(G.S.gems>=50);
        button(rect,label,{size:36,disabled,active:!!have});
        this.btns.push({rect,disabled,fn:()=>{
          if(G.syncHold||G.restoring||!owned().includes(s)||m!==Expansion09.state())return;
          if(have){if(!i)s.badgeOff=!s.badgeOff;}
          else {
            if(!(G.S.gems>=50)||(i?m.magicJar:s.badge))return;
            G.S.gems-=50;
            if(i)m.magicJar=true;else {s.badge=true;s.badgeOff=false;}
          }
          save(true);G.popup=null;sparkle(chosen,'#ffc54a');
          toast(i?'꿀병을 설치했어요':s.badgeOff?'기존 배정으로 돌아가요':'금배지를 달았어요');
        }});
      }
    }});
  }
  let shortcuts=[];
  function controls(s){
    shortcuts=[];
    const {W,H}=G.L,m=Expansion09.state(),pad=G.mode==='pad';
    const add=(rect,fn)=>shortcuts.push({rect,fn});
    const w=pad?144:165,y=H*.19;
    const width=w*owned().length+42;
    rrect((W-width)/2,y-9,width,w+58,56);
    ctx.fillStyle='rgba(48,31,21,.65)';ctx.fill();
    owned().forEach((item,i)=>{
      const x=(W-w*owned().length)/2+i*w;
      if(i===chosen){
        const glow=ctx.createRadialGradient(x+w/2,y+w/2,0,x+w/2,y+w/2,w*.56);
        glow.addColorStop(0,'#fff2ad');glow.addColorStop(1,'#fff3bd00');
        ctx.fillStyle=glow;ctx.fillRect(x-w*.1,y-w*.1,w*1.2,w*1.2);
      }
      paint(item,x,y,w);
      text(nameOf(item),x+w/2,y+w+22,pad?25:31,i===chosen?'#ffed98':'white','center',true);
      add([x,y,w,w+36],()=>{chosen=i;sparkle(i,'#ffebad');});
    });
    const sy=pad?441:y+w+95;
    const f=nextFriend(),q=m.visit;
    const rect=[W/2-(f?498:169),sy,338,110];
    button(rect,'달빛 상점',{size:34});
    add(rect,()=>shop(s));
    if(f){
      const r=[W/2-130,sy,635,110];
      const n=q?.n||0,rooms=q?.rooms.length||0;
      const label=!q?f.title:f.type==='water'?'꽃배 띄우기 '+n+'/10':f.type==='earth'?'과일 수확 '+n+'/15':'잼 · 차 · 향수 '+rooms+'/3';
      button(r,label,{size:35});add(r,q?claim:invite);
      if(q&&(f.type==='earth'?n>=15:f.type==='water'?n>=10:rooms>=3))atlas(2,3,r[0]+8,sy+10,87);
    }
    if(m.magicJar)atlas(1,3,W*.83,H*.42,pad?175:190);
  }
  function syncActors(t) {
    const count=owned().length;
    while(actors.length<count){
      const i=actors.length;
      const x=.23+(i%3)*.26, y=.62+Math.floor(i/3)*.16;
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
        a.tx=clamp(a.x+dx,.13,.87);a.ty=clamp(a.y+dy,.60,.80);
        a.tNext=t+1300+Math.random()*1800;
      }
      const stride=1-Math.exp(-dt/460);
      a.x+=(a.tx-a.x)*stride;a.y+=(a.ty-a.y)*stride;
    });
  }
  const geometry=()=>{
    const {W,H}=G.L,pad=G.mode==='pad';
    return {W,H,size:pad?195:237,lift:pad?25:34};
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
      const name=nameOf(selected);
      rrect(W*.5-365,H*.13-41,730,82,41);ctx.fillStyle='rgba(48,31,21,.67)';ctx.fill();
      const status=selected.stamina<=0?'쉬는 중 · 꿀 필요':selected.badge&&!selected.badgeOff?'자동 · 힘 '+selected.stamina+'/100':selected.bed<0?'쉬는 중':'힘 '+selected.stamina+'/'+Expansion09.staminaMax;
      text(name+' · '+status,W*.5,H*.13,G.mode==='pad'?38:43,'#fff9e7','center',true);
    }
    shortcuts=[];if(selected)controls(selected);
    for(const i of actors.map((_,i)=>i).sort((a,b)=>actors[a].y-actors[b].y)){
      const a=actors[i], s=slips[i], {x,y,scale,size}=point(a,i,t);
      const im=Farm03.art('spirits');
      ctx.save();
      ctx.fillStyle='rgba(53,53,32,.22)';ctx.beginPath();ctx.ellipse(x,a.y*H+size*.07,size*.27,size*.082,0,0,Math.PI*2);ctx.fill();
      if(i===chosen&&actors.length>1){ctx.strokeStyle='rgba(255,232,151,.74)';ctx.lineWidth=3;ctx.stroke();}
      if(im||s.nickname)paint(s,x-size*scale/2,y-size*scale/2,size*scale); else MoonExpansion.drawSlime(x,y,size*.33,t,drag?.i===i);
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
    lastFrame=t;drag=null;syncActors(t);refresh(true);welcome();
  }
  function welcome(){
    if(Expansion09.meetWater()||G.popup)return;
    const type=Expansion09.discovery();
    if(type){
      const spot=type==='earth'?'뒷문':'아궁이';
      Expansion09.explain('공방에서 온 소식',['소연  “달해 씨, 공방 '+spot+' 쪽에서 소리가 나요. 같이 살펴볼까요?”'],()=>{
        if(Expansion09.discovery()!==type)return;
        go('workshop05');
        Workshop05.encounter(type);
      });
      return;
    }
    if(nextFriend()){invite();return;}
    const m=Expansion09.state();
    if(m.dewStoryDone&&!m.moonLessonDone&&dewdrop())shopLesson(dewdrop());

  }
  function down(p) {
    const hitButton=shortcuts.find(b=>inRect(p,b.rect));
    if(hitButton){drag=null;hitButton.fn();G.dirty=true;return;}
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
    if(id==='spiritAssign')return {label:s?.badge&&!s.badgeOff?'직접 배정':'일 맡기기',disabled:!s};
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
    openPopup({title:nameOf(s)+'에게 일 맡기기',draw(r){
      this.btns=[];
      const help=type==='fire'?'직접 시작한 공방 작업 시간을 줄여 줘요.':('한 번에 '+Expansion09.workSize(s)+'칸 · 맡긴 밭부터 최대 '+Expansion09.bedRange(s)+'개 밭을 돌봐요.');
      wrap(s.badge&&!s.badgeOff?"직접 배정하면 금배지를 벗어요. 상점에서 다시 장착할 수 있어요.":help,r[0]+16,r[1]+32,r[2]-32,34,'#5c3d1e');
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
  return {feed,bond,refresh,day,paint,progress,meal,nameOf};
})();
