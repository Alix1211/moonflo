'use strict';

const WorkshopOrders10 = (() => {
  const refreshGap={small:150000,large:180000};
  const singles=[
    {id:0,products:[[6,1]],say:'마을 찻집 · 오후 손님에게 낼 민트 꽃차 한 잔을 부탁해요.'},
    {id:1,products:[[0,1]],say:'식료품점 · 아침 빵과 함께 낼 딸기잼 한 병을 부탁해요.'},
    {id:2,products:[[13,1]],say:'꽃집 · 선물 상자에 작은 향수병을 넣고 싶어요.'},
  ];
  const gift={id:3,products:[[0,1],[6,1],[13,1]],say:'마을 상점 · 장날 선물 상자를 준비해 주세요.'};
  const batches=[
    {id:7,products:[[0,3]],group:'fruit',say:'식료품점 · 주말 아침용 딸기잼 세 병을 부탁해요.'},
    {id:8,products:[[6,3]],group:'herb',say:'마을 찻집 · 차 모임에 낼 민트 꽃차 세 잔을 부탁해요.'},
  ];
  const produce=[
    {id:9,harvests:[['berry',6]],group:'fruit',say:'빵집 · 타르트에 넣을 생딸기 여섯 개를 부탁해요.'},
    {id:10,harvests:[['mint',6]],group:'herb',say:'마을 찻집 · 차에 띄울 생민트 여섯 포기를 부탁해요.'},
  ];
  const eachPrice={berry:17,mint:15};
  const isExpansion=o=>!!(o.products||o.harvests);
  const kind=o=>o.workshopSlot||(o.harvests||o.products?.some(([,n])=>n>1)||o.workshopOrder===3?'large':'small');
  const shouldKeep=o=>canDeliver(o)||viable(o);
  const cropStock=id=>Workshop05.cropStock(id)[id]||0;

  function possibleCrop(id,n){
    if(cropStock(id)>=n)return true;
    const group=Expansion09.farmGroup(id);
    if(!Expansion09.unlocked(group))return false;
    const farm=Farm03.data(group);
    const plots=farm.trial?2:farm.beds.reduce((total,bed)=>total+bed.length,0);
    return cropStock(id)+plots*3>=n;
  }

  function viable(o){
    if(o.harvests)return o.harvests.every(([id,n])=>possibleCrop(id,n));
    return (o.products||[]).every(([id,n])=>{
      const missing=Math.max(0,n-(MoonExpansion.data().products[id]||0));
      if(!missing)return true;
      const recipe=MoonExpansion.recipes[id];
      if(!recipe||!Workshop05.canMake(id,n))return false;
      // A pending job already holds its ingredients.
      const job=MoonExpansion.data().jobs[recipe.room];
      return possibleCrop(recipe.crop,Math.max(0,missing-(job?.id===id?1:0))*2);
    });
  }

  function ready(o){
    return o.harvests ? o.harvests.every(([id,n])=>cropStock(id)>=n) : Workshop05.canFulfill(o);
  }

  function record(o){
    if(o.harvests){
      for(const [id,n] of o.harvests)Workshop05.cropStock(id)[id]-=n;
      Expansion09.state().orderCursor=(Expansion09.state().orderCursor||0)+1;
    }else Workshop05.recordDelivery(o);
  }

  function create(template,slot){
    const {id,products,harvests,say}=template;
    const price=harvests
      ?harvests.reduce((sum,[crop,n])=>sum+eachPrice[crop]*n,0)
      :products.reduce((sum,[recipe,n])=>sum+MoonExpansion.recipes[recipe].reward*n,0);
    const premium=id===3?1.18:slot==='large'&&products?1.08:1;
    return {need:{},products,harvests,workshopOrder:id,workshopSlot:slot,
      coins:Math.round(price*premium),id:Date.now()+Math.random(),say};
  }

  function pick(pool,slot,preferReady=false){
    const m=Expansion09.state(), orderCursor=m.workshopCursor?.[slot]||0;
    const rotated=pool.map((_,i)=>pool[(i+orderCursor)%pool.length]);
    const candidates=rotated.filter(t=>!G.S.orders.some(o=>o.workshopOrder===t.id)&&viable(t));
    const item=(preferReady&&candidates.find(ready))||candidates[0];
    return item?create(item,slot):null;
  }

  function refresh(now){
    const m=Expansion09.ensure(), state=Workshop05.state(), S=G.S;
    if(!m.firstOrder||S.doneToday>=ordersMax())return false;
    m.workshopNext??={};
    m.workshopCursor??={};
    let changed=false;
    for(const slot of ['small','large']){
      if(S.orders.some(o=>isExpansion(o)&&kind(o)===slot))continue;
      // Existing story commissions do not use the normal time slot.
      const event=slot==='small'&&!m.firstDelivered?singles[0]:
        slot==='large'&&state.step>=4&&!m.setDelivered?gift:null;
      if(event&&!viable(event))continue;
      if(!event&&(now<(m.workshopNext[slot]||0)||S.doneToday+S.orders.length>=ordersMax()))continue;
      let pool=singles, preferReady=true;
      if(slot==='large'){
        if(!m.firstDelivered)continue;
        const expanded=item=>Expansion09.unlocked(item.group)&&!Farm03.data(item.group).trial;
        const canPrepare=t=>t.products.every(([id,n])=>{
          const recipe=MoonExpansion.recipes[id], missing=Math.max(0,n-(MoonExpansion.data().products[id]||0));
          return cropStock(recipe.crop)>=missing*2&&(!recipe.flower||(G.S.flowers[recipe.flower]||0)>=missing);
        });
        const surplus=produce.filter(t=>expanded(t)&&ready(t)).map(t=>{
          const id=t.harvests[0][0];
          // Offer a larger lot only when the farm can retain a buffer for crafting.
          if(cropStock(id)<16)return t;
          return {...t,harvests:[[id,12]],say:t.say.replace('여섯','열두')};
        }).sort((a,b)=>cropStock(b.harvests[0][0])-cropStock(a.harvests[0][0]));
        const availableBatches=batches.filter(t=>expanded(t)&&canPrepare(t));
        const wantsBatch=(m.workshopCursor.large||0)%3===0;
        pool=wantsBatch&&availableBatches.length?availableBatches:surplus.length?surplus.slice(0,1):availableBatches;
        preferReady=false;
      }
      const order=event?create(event,slot):pick(pool,slot,preferReady);
      if(!order)continue;
      S.orders.unshift(order);
      m.workshopNext[slot]=now+refreshGap[slot];
      if(!event)m.workshopCursor[slot]=(m.workshopCursor[slot]||0)+1;
      changed=true;
    }
    if(changed)S.orders.sort((a,b)=>rank(a)-rank(b));
    return changed;
  }
  function rank(o){
    if(!isExpansion(o))return 2;
    return kind(o)==='small'?0:1;
  }
  return {isExpansion,shouldKeep,viable,ready,record,refresh};
})();


'use strict';

const Expansion09 = (() => {
  const names={water:'물의 정령',earth:'땅의 정령',fire:'불의 정령'};
  const groups={water:'flower',earth:'fruit',fire:'herb'};
  const honeyPrice=40, bedPrices={fruit:800,herb:900};
  const staminaMax=100, workInterval=3000, interval=3*60*MIN, maximumAway=12*60*MIN;
  let pendingResume=false,pendingAway=0;
  const stage=s=>Math.max(0,Math.min(2,Math.floor(s.care?.level??(s.bond>=12?2:s.bond>=5?1:0))));
  const workSize=s=>[1,2,4][stage(s)];
  const bedRange=s=>[1,2,3][stage(s)];
  const state=()=>G.S.expansion09||={honey:0,notice:false,worked:{},seedBasket:{},lastSeen:0};
  const spiritType=s=>s.type||s.kind||'water';
  const spirits=()=>MoonExpansion.data().spirits;
  const owns=type=>spirits().some(s=>spiritType(s)===type);
  const count=(bag,key)=>bag[key]||0;
  const farmGroup=id=>Farm03.catalogs.fruit.some(f=>f.id===id)?'fruit':'herb';
  const unlocked=group=>{
    const m=Workshop05.state(), step=group==='fruit'?0:1;
    return m.step>step||m.step===step&&m.nextTalk==null&&m.scene?.id!=='intro'+step;
  };
  const ready=screen=>{
    if(screen==='spiritHouse')return !!state().house;
    if(screen==='fruitFarm'||screen==='fruitGlass')return unlocked('fruit');
    if(screen==='herbFarm'||screen==='herbGlass')return unlocked('herb');
    return true;
  };
  function ensure(){
    const m=state(), old=Workshop05.state();
    if(m.migrated){upgradeWork(m);return m;}
    m.migrated=true;
    m.notice=old.step>=0;
    m.house=old.step>2||!!(old.step===2&&old.spiritFed);
    m.firstOrder=old.step>2;
    m.firstDelivered=!!old.done;
    m.honey=old.giftHoney||0;
    delete old.giftHoney;
    if(!m.house){
      const list=spirits();
      if(list.length===1&&!list[0].type&&!list[0].care&&!list[0].bond&&list[0].bed===-1)list.length=0;
    }
    upgradeWork(m);
    return m;
  }
  function upgradeWork(m){
    if(m.workVersion===2)return;
    // Preserve the proportion of remaining strength in existing saves. Never replay pre-update work.
    for(const s of spirits()){
      const old=Number(s.stamina??12);
      s.stamina=Math.max(0,Math.min(staminaMax,Math.round((Number.isFinite(old)?old:12)*staminaMax/12)));
      s.next=Date.now()+workInterval;
    }
    m.workVersion=2;m.workSince=Date.now();
  }
  function explain(title,lines,onDone,drawArt){
    if(G.popup)return false;
    const dialog={
      title, page:0, mustRead:true,
      draw(r){
        const pad=G.mode==='pad', size=pad?39:47;
        wrap(lines[this.page],r[0]+28,r[1]+92,r[2]-56,size,'#5c3d1e');
        drawArt?.(r,this.page);
        const target=[r[0]+r[2]-330,r[1]+Math.min(r[3]-112,pad?300:440),300,106];
        button(target,this.page+1<lines.length?'다음':'확인',{size});
        this.btns=[{rect:target,fn:()=>{
          if(++this.page<lines.length){G.dirty=true;return;}
          G.popup=null;onDone?.();G.dirty=true;
        }}];
      },
    };
    openPopup(dialog);
    return true;
  }
  function award(type,now=Date.now()){
    const m=ensure();
    if(SpiritHome.day(now)<= (m.lastDiscovery??-Infinity)||owns(type))return false;
    const day=SpiritHome.day(now);
    const s={type,bed:type==='water'?0:-1,bond:0,next:now+workInterval,cursor:0,stamina:staminaMax,metAt:now,seedAt:now};
    if(type==='water')s.care={firstDay:day,lastDay:day,bonds:1,meals:1,bondDay:day,mealDay:day,level:0};
    spirits().push(s);m.lastDiscovery=SpiritHome.day(now);
    save(true);return true;
  }
  function discovery(){
    const m=ensure();
    if(SpiritHome.day()<=(m.lastDiscovery??-Infinity))return null;
    if(owns('water')&&!owns('earth'))return 'earth';
    if(owns('earth')&&!owns('fire'))return 'fire';
    return null;
  }
  function meetWater(){
    const m=ensure();
    if(!m.house||owns('water')||m.waterMeeting)return false;
    return explain('물그릇 뒤의 손',[
      '물그릇 뒤에서 작은 손이 보입니다. 달해가 다가가자 손이 쏙 들어갑니다.',
      '달해  “공방 창가에 왔던 게 너야? 소연 씨가 준 꿀을 여기 놓을게.”',
      '정령이 조심스럽게 나와 꿀을 맛보고, 달해의 손끝에 물방울 하나를 올려 줍니다.',
      '달해  “차는 뜨거웠던 거구나. 소연 씨에게도 이야기해 줄게.”',
    ],()=>{
      if(!award('water'))return;
      m.waterMeeting=true;Workshop05.state().spiritMet=true;Workshop05.state().spiritFed=true;
      m.honey=Math.max(0,m.honey-1);save(true);
    },(r,index)=>{
      const im=Farm03.art('spirits');
      if(!im||index<2)return;
      const size=G.mode==='pad'?165:230;
      ctx.drawImage(im,0,0,im.width/3,im.height/3,r[0]+r[2]*.38,r[1]+195,size,size);
    });
  }
  // Work only on assigned, unlocked plots or jobs the player has already started.
  function spend(s,n,t){
    if(!n)return;
    s.stamina=Math.max(0,s.stamina-n);s.next=t+workInterval;
    state().worked[spiritType(s)]=true;
  }
  function assignedBeds(s){
    const screen=s.workScreen||'garden';
    if(!['garden','fruitFarm','herbFarm'].includes(screen)||s.bed<0||!ready(screen))return null;
    const beds=screen==='garden'?G.S.beds:Farm03.data(screen==='fruitFarm'?'fruit':'herb').beds;
    if(!beds[s.bed])return null;
    const indices=Array.from({length:Math.min(bedRange(s),beds.length)},(_,i)=>(s.bed+i)%beds.length);
    return {screen,beds,indices};
  }
  const effort={water:1,earth:2,fire:10};
  function autoFeed(s,t,offline){
    const m=state();
    if(!m.magicJar||!(m.honey>=1)||!(s.stamina<=20))return false;
    m.honey--;s.stamina=staminaMax;
    SpiritHome.meal(s,t);
    if(offline)m.jarUsed=(m.jarUsed||0)+1;
    else toast(SpiritHome.nameOf(s)+' · 꿀 한 병을 마셨어요');
    return true;
  }
  function workBatch(s,t,offline=false){
    if(s.next>t)return 0;
    const auto=s.badge&&!s.badgeOff,type=spiritType(s);
    const cost=effort[type]||1;
    const limit=Math.min(workSize(s),Math.ceil(s.stamina/cost));
    if(!(limit>0))return 0;
    let n=0;
    if(type==='fire'){
      if(!auto&&(s.bed!==0||s.workScreen&&s.workScreen!=='workshop05'))return 0;
      for(const job of Object.values(MoonExpansion.data().jobs)){
        if(n>=limit)break;
        if(!job||job.aided||job.until<=t+1000||job.started>t)continue;
        job.until=Math.max(t+1000,job.until-[8000,12000,16000][stage(s)]);
        job.aided=true;n++;
      }
    }else if(type==='water'||type==='earth'){
      const zones=auto?['garden','fruitFarm','herbFarm'].filter(ready).map(screen=>{
        const beds=screen==='garden'?G.S.beds:Farm03.data(screen==='fruitFarm'?'fruit':'herb').beds;
        return {screen,beds,indices:beds.map((_,i)=>i)};
      }):[assignedBeds(s)].filter(Boolean);
      const targets=[];
      for(const {screen,beds,indices} of zones)for(const b of indices){
        beds[b].forEach((c,k)=>{
          if(type==='earth'?c.s==='empty':!c.wet&&(c.s==='seed'||c.s==='bud'))targets.push([screen,b,k]);
        });
      }
      const first=(s.cursor||0)%(targets.length||1);
      for(let i=0;i<targets.length&&n<limit;i++){
        const index=(first+i)%targets.length,[screen,b,k]=targets[index];
        if(!G.screens[screen].spiritWork(b,k,type==='earth'?'till':'water',t,offline,stage(s),s))continue;
        s.cursor=index+1;n++;
      }
    }
    spend(s,n*cost,t);
    if(n)autoFeed(s,t,offline);
    return n;
  }
  function work(t=Date.now()){
    const m=ensure();
    if(document.hidden||G.restoring||G.syncHold||G.popup?._sync||G.popup?.mustRead||!m.house)return;
    let n=0;for(const s of spirits()){if(autoFeed(s,t,false))n++;n+=workBatch(s,t);}
    if(n)save();
  }
  // Advance each completed growth stage at the historical time before the next spirit action.
  // Never generate a second growth stage without actually watering it.
  function advanceGrowth(t){
    for(const [screen,beds] of [['garden',G.S.beds],...['fruit','herb'].filter(g=>G.S.farm03?.[g]).map(g=>[g+'Farm',G.S.farm03[g].beds])]){
      let changed=false;
      for(const bed of beds)for(const c of bed){
        if((c.s==='seed'||c.s==='bud')&&c.wet&&c.until<=t){
          c.s=c.s==='seed'?'bud':'bloom';c.wet=false;delete c.until;changed=true;
        }
      }
      if(changed)G.screens[screen].invalidate();
    }
  }
  function replayWork(away,now){
    const m=state(), report={water:0,earth:0,fire:0};
    if(!m.house)return report;
    const from=Math.max(away,now-maximumAway,m.workSince||0);
    // Three-second batches, capped at 12 hours. A spirit cannot work before it was met.

    for(let t=from+workInterval;t<=now;t+=workInterval){
      advanceGrowth(t);
      let worked=0, wake=Infinity;
      for(const s of spirits()){
        if(s.next>t)wake=Math.min(wake,s.next);
        if(t<(s.metAt||0)){wake=Math.min(wake,s.metAt);continue;}
        autoFeed(s,t,true);
        const type=spiritType(s);
        if(Object.prototype.hasOwnProperty.call(report,type)){const n=workBatch(s,t,true);report[type]+=n;worked+=n;}
      }
      // No more tasks until a timer expires. Preserve the original three-second grid.
      if(!worked){
        for(const beds of [G.S.beds,G.S.farm03?.fruit?.beds,G.S.farm03?.herb?.beds]){
          for(const bed of beds||[])for(const c of bed)if(c.wet&&c.until>t)wake=Math.min(wake,c.until);
        }
        if(wake>now)break;
        t+=Math.max(0,Math.ceil((wake-t)/workInterval)-1)*workInterval;
      }
    }
    advanceGrowth(now);
    return report;
  }
  function assign(s,screen,bed){
    if(!spirits().includes(s))return false;
    if(s.badge)s.badgeOff=true;
    s.bed=bed;s.workScreen=screen;s.cursor=0;s.next=Date.now()+workInterval;
    save(true);return true;
  }
  function buyHoney(){
    const m=ensure();
    if(!m.house||G.S.coins<honeyPrice)return false;
    G.S.coins-=honeyPrice;m.honey++;save(true);return true;
  }
  function feed(s){
    const m=ensure();
    if(!spirits().includes(s)||m.honey<1||s.stamina>=staminaMax)return false;
    m.honey--;s.stamina=staminaMax;save(true);return true;
  }
  function buySeeds(id){
    const group=farmGroup(id), crop=Farm03.all[id];
    if(!crop||!unlocked(group))return false;
    const price=seedPrice(id);
    if(G.S.coins<price)return false;
    G.S.coins-=price;Farm03.data(group).seeds[id]+=3;save(true);return true;
  }
  function seedPrice(id){return 18+6*Farm03.catalogs[farmGroup(id)].findIndex(f=>f.id===id);}
  function buyBed(group){
    if(!unlocked(group))return false;
    const farm=Farm03.data(group), price=bedPrice(group);
    if(farm.beds.length>=5||G.S.coins<price)return false;
    G.S.coins-=price;
    if(farm.trial)farm.trial=false;
    else farm.beds.push(Array.from({length:16},()=>({s:'empty'})));
    G.screens[group+'Farm'].invalidate();save(true);return true;
  }
  function bedPrice(group){
    const farm=Farm03.data(group);
    return bedPrices[group]*(farm.trial?1:farm.beds.length+1);
  }
  function accessible(group,bed,cell){
    return !Farm03.data(group).trial||bed===0&&cell<2;
  }
  function collectAway(now=Date.now(),awayOverride=0){
    const m=ensure(), away=m.leftAt||awayOverride||Math.max(m.lastSeen||0,G.S.ts||0)||now;
    if(now<away){m.leftAt=0;m.lastSeen=now;return false;}
    const used=m.jarUsed||0;
    const report=replayWork(away,now);
    let changed=(m.jarUsed||0)>used||Object.values(report).some(n=>n>0);
    if(changed){
      m.awayReport??={water:0,earth:0,fire:0};
      for(const type of Object.keys(report))m.awayReport[type]+=report[type];
    }
    for(const s of spirits()){
      const from=Math.max(away,s.metAt||away,s.seedAt||0), elapsed=Math.min(maximumAway,now-from);
      const parcels=Math.floor(elapsed/interval);
      if(parcels<1)continue;
      const group=groups[spiritType(s)];
      const ids=group==='flower'?FLOWERS.slice(0,openKinds()).map(f=>f.id)
        :unlocked(group)?Farm03.catalogs[group].map(f=>f.id):[];
      if(!ids.length)continue;
      for(let i=0;i<parcels;i++){
        const id=ids[(s.seedCursor||0)%ids.length];
        m.seedBasket[id]=count(m.seedBasket,id)+2;s.seedCursor=(s.seedCursor||0)+1;
      }
      s.seedAt=now;changed=true;
    }
    m.leftAt=0;m.lastSeen=Math.max(now,m.lastSeen||0);
    save(true);return changed;
  }
  function collectSeeds(){
    const m=ensure(), entries=Object.entries(m.seedBasket);
    if(!entries.length)return false;
    for(const [id,quantity] of entries){
      const bag=FLOWER[id]?G.S.seeds:Farm03.data(farmGroup(id)).seeds;
      bag[id]=count(bag,id)+quantity;
    }
    m.seedBasket={};save(true);return true;
  }
  function leave(){
    if(!G.S||G.restoring||G.syncHold)return;
    const m=ensure();
    if(!m.leftAt){m.leftAt=Date.now();save(true);}
  }
  function resume(){
    if(!G.S||G.restoring||document.hidden)return;
    if(G.syncHold){
      const m=state();
      if(!pendingResume)pendingAway=m.leftAt||Math.max(m.lastSeen||0,G.S.ts||0)||Date.now();
      pendingResume=true;return;
    }
    const away=pendingAway;pendingResume=false;pendingAway=0;collectAway(Date.now(),away);
  }
  function heartbeat(){
    if(G.restoring||G.syncHold||document.hidden)return;
    const m=ensure();
    if(m.leftAt||pendingResume)resume();
    deliverHoneyGift();
    if(Date.now()-m.lastSeen>=MIN){m.lastSeen=Date.now();save();}
    if(G.screen==='garden'&&!m.notice&&!G.popup&&!(typeof buddyBusy==='function'&&buddyBusy())){
      explain('마을 소식',['새로운 이야기가 열렸어요. 마을에 가서 인사를 해 볼까요?'],()=>{
        m.notice=true;save(true);
      });
    }else if(G.screen==='garden'&&m.awayReport&&!G.popup&&!(G.toast?.until>Date.now())){
      const r=m.awayReport,parts=[];
      if(r.water)parts.push('물주기 '+r.water+'회');if(r.earth)parts.push('땅 갈기 '+r.earth+'회');if(r.fire)parts.push('공방 도움 '+r.fire+'회');
      if(m.jarUsed){parts.push('꿀 '+m.jarUsed+'병 사용');m.jarUsed=0;}
      if(parts.length)toast('쉬는 동안 정령이 '+parts.join(' · ')+' 했어요',5000);
      delete m.awayReport;save(true);
    }else if(G.screen==='garden'&&!m.seedNotice&&Object.keys(m.seedBasket).length&&!G.popup&&!(typeof buddyBusy==='function'&&buddyBusy())){
      explain('달해',['쉬는 동안 정령들이 씨앗을 모아 왔어요. 정령의 집에서 씨앗 바구니를 열면 챙길 수 있어요.'],()=>{
        m.seedNotice=true;save(true);
      });
    }
  }
  window.addEventListener('pagehide',leave);
  document.addEventListener('visibilitychange',()=>document.hidden?leave():resume());
  return {names,honeyPrice,staminaMax,stage,workSize,bedRange,state,ensure,ready,owns,award,discovery,meetWater,explain,work,assign,buyHoney,feed,buySeeds,accessible,
    seedPrice,buyBed,bedPrice,collectAway,collectSeeds,resume,heartbeat,farmGroup,unlocked,spiritType};
})();
