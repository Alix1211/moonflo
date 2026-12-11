'use strict';

const Workshop05 = (() => {
  const quests=[
    {recipe:0,group:'fruit',crop:'berry',pay:85,name:'첫 잼 한 병',intro:[
      '어서 와요. 소연이에요. 오늘 처음 문을 열었는데, 보시다시피 빈 병만 닦고 있었어요.',
      '첫 병은 딸기잼으로 해 볼까요? 딸기 씨앗을 챙겨 드릴게요. 딸기 두 개가 모이면 공방 작업대에서 만들기를 누르세요.',
      '다 끓으면 병에 담아 오른쪽 작업대에 올려 둘게요. 병을 집어서 저에게 보여 주세요.',
    ]},
    {recipe:6,group:'herb',crop:'mint',pay:95,name:'창가에 놓을 차',intro:[
      '달해 씨, 잠깐만요. 어제 이맘때도 창틀에서 물방울 소리가 났어요. 비도 안 왔는데요.',
      '오늘은 민트 꽃차를 한 잔 놓아 볼까요? 민트 두 포기와 데이지 한 송이가 들어가요.',
    ]},
    {name:'정령이 기다리는 집',intro:[
      '방금 보셨어요? 물방울이 창틀을 거슬러 올라가더니, 뒤쪽 돌집으로 사라졌어요.',
      '돌집에 가서 인사해 주실래요? 이 꿀도 가져가세요. 잔 옆에 두면 가까이 올지도 몰라요.',
    ]},
    {recipe:13,group:'herb',crop:'mint',pay:120,name:'병에 담은 향기',intro:[
      '꽃집에서 선물 상자에 넣을 향수 한 병을 부탁했어요. 민트 두 포기와 라벤더 한 송이로 만들어 볼까요?',
      '작업대 아래 다른 레시피를 누르면 만들 상품을 바꿀 수 있어요. 주문에 적힌 이름을 확인하고 골라 주세요.',
    ]},
  ];
  const regular=[
    {say:'마을 찻집 · 오후 손님에게 민트 꽃차를 내려고요.',needs:[[6,1]]},
    {say:'식료품점 · 아침 빵과 함께 낼 딸기잼을 부탁해요.',needs:[[0,1]]},
    {say:'꽃집 · 선물 상자에 작은 향수병을 넣고 싶어요.',needs:[[13,1]]},
    {say:'마을 상점 · 장날 선물 상자를 준비해 주세요.',needs:[[0,1],[6,1],[13,1]]},
    {say:'마을 찻집 · 차 모임에 두 종류를 써 볼게요.',needs:[[6,1],[7,1]]},
    {say:'식료품점 · 주말 아침에 쓸 딸기잼 두 병을 부탁해요.',needs:[[0,2]]},
    {say:'꽃집 · 선물로 쓸 장미 향수 한 병을 부탁해요.',needs:[[12,1]]},
  ];
  const state=()=>G.S.workshop05||={step:-1,storyReceived:{},done:0};
  const current=()=>quests[state().step];
  const inv=()=>MoonExpansion.data();
  const recipe=id=>MoonExpansion.recipes[id];
  const stock=id=>Farm03.data(Expansion09.farmGroup(id)).stock;
  const count=(store,id)=>store[id]||0;
  let selected=0, message='',actions=[];

  function queue(id,pages){
    state().scene={id,pages,index:0,recipe:selected};G.dirty=true;save(true);
  }
  function grantIntro(){
    const m=state(), q=current();
    if(!q)return;
    m.storyReceived??={};
    if(q.recipe!=null)selected=q.recipe;
    if(m.storyReceived[m.step])return;
    delete m.nextTalk;
    queue('intro'+m.step,q.intro);
  }
  function completeScene(id){
    const m=state(), q=current(), e=Expansion09.ensure();
    if(id==='intro'+m.step&&!m.storyReceived?.[m.step]){
      m.storyReceived??={};
      if(q.group){
        const farm=Farm03.data(q.group);
        farm.seeds[q.crop]=Math.max(2,farm.seeds[q.crop]||0);
      }
      if(m.step===1)G.S.flowers.daisy=Math.max(1,G.S.flowers.daisy||0);
      if(m.step===3)G.S.flowers.lavender=Math.max(1,G.S.flowers.lavender||0);
      m.storyReceived[m.step]=true;
    }
    if(id==='intro2'&&!e.house){e.house=true;e.honey++; }
    if(id==='earth')Expansion09.award('earth');
    if(id==='fire'){
      if(Expansion09.award('fire')&&state().step===3)grantIntro();
    }
    if(id==='returnWater')e.firstOrder=true;
  }
  function advance(){
    const m=state(),s=m.scene;
    if(!s)return;
    s.index++;
    if(s.index>=s.pages.length){
      delete m.scene;
      completeScene(s.id);
    }
    G.dirty=true;save(true);
  }
  function begin(){
    if(state().step>=0)return false;
    state().step=0;Expansion09.ensure().notice=true;grantIntro();return true;
  }
  function allowed(id){
    const r=recipe(id), step=state().step;
    if(!r||step<0)return false;
    if(r.room==='jam')return step>=4||id===0;
    if(r.room==='tea')return step>=4||step>=1&&id===6&&Expansion09.unlocked('herb');
    return step>=4||(step===3&&Expansion09.owns('fire'));
  }
  function canMake(id,qty=1){
    if(count(inv().products,id)>=qty)return true;
    if(!allowed(id))return false;
    const r=recipe(id), group=Expansion09.farmGroup(r.crop);
    if(!Expansion09.unlocked(group))return false;
    return !r.flower||flowerMakeable(r.flower);
  }
  function canFulfill(order){
    return order.products.every(([id,n])=>count(inv().products,id)>=n);
  }
  function viable(order){return order.products.every(([id,n])=>canMake(id,n));}
  function boardOrder(){
    const m=Expansion09.ensure(), w=state();
    if(!m.firstOrder)return null;
    const first=!m.firstDelivered;
    const set=w.step>=4&&!m.setDelivered;
    const pool=first?[0]:set?[3]:w.step>=4?[0,1,2,4,5,6]:[0,1];
    const existing=G.S.orders||[];
    for(let i=0;i<pool.length;i++){
      const idx=pool[((m.orderCursor||0)+i)%pool.length],item=regular[idx];
      if(existing.some(o=>o.workshopOrder===idx)||!item.needs.every(([id,n])=>canMake(id,n)))continue;
      return {need:{},products:item.needs,workshopOrder:idx,
        coins:Math.round(item.needs.reduce((sum,[id,n])=>sum+recipe(id).reward*n,0)*(idx===3?1.18:1)),
        id:Date.now()+Math.random(),say:item.say};
    }
    return null;
  }
  function recordDelivery(order){
    const m=Expansion09.ensure();
    for(const [id,n] of order.products)inv().products[id]-=n;
    state().done=(state().done||0)+1;inv().delivered++;
    m.orderCursor=(m.orderCursor||0)+1;
    if(order.workshopOrder===0)m.firstDelivered=true;
    if(order.workshopOrder===3)m.setDelivered=true;
  }
  function craft(id){
    if(!allowed(id)||!Expansion09.unlocked(Expansion09.farmGroup(recipe(id).crop))||!MoonExpansion.make(id))return false;
    message='만드는 중이에요. 다 되면 작업대에서 꺼내 주세요.';return true;
  }
  function finishStory(){
    const m=state(),q=current();
    if(!q||m.scene)return false;
    if(q.recipe==null){
      if(!Expansion09.owns('water')||!Expansion09.state().house)return false;
      m.step=3;
      queue('returnWater',[
        '물방울을 손에 올려 줬다고요? 그래서 창가에 왔었군요. 다음엔 차를 식혀 둘게요.',
        '마을 찻집에서 그 차를 한 잔 더 부탁했어요. 정원 게시판에 주문을 붙여 둘게요. 다음 차는 거기서 납품해 주세요.',
      ]);
      return true;
    }
    if(m.handover!==q.recipe||!count(inv().products,q.recipe))return false;
    delete m.handover;
    inv().products[q.recipe]--;G.S.coins+=q.pay;m.step++;
    if(m.step===1){
      m.nextTalk=q.recipe;
      queue('jamDone',['고마워요, 달해 씨. 첫 병은 창가에 둘게요. 같이 만든 첫 잼이니까요.']);
    }
    else if(m.step===2)queue('intro2',quests[2].intro);
    else queue('perfumeDone',['작은 병에 잘 담겼네요. 꽃집에서 장날에 쓸 선물 상자도 부탁했어요. 정원 게시판에 주문을 올려 둘게요.']);
    save(true);return true;
  }
  function encounter(type){
    if(Expansion09.discovery()!==type||state().scene)return false;
    if(type==='earth')queue(type,[
      '소연  “아침마다 뒷문에 돌이 걸려요. 치워도 다시 와 있어요.”',
      '달해가 돌을 들어 보니, 작은 정령이 눌린 뿌리를 받치고 있습니다. 달해는 빈 화분을 옆에 놓습니다.',
      '소연  “화분을 여기 두죠. 이제 문도 열 수 있고, 뿌리도 밟히지 않겠어요.”',
      '달해  “흙 고르는 솜씨가 좋네. 우리 밭도 부탁해 볼까? 정령의 집에서 맡길 화단을 골라 줄게.”',
    ]);
    else queue(type,[
      '소연  “아궁이에 불이 붙는가 싶더니, 불씨가 장작 뒤로 쏙 들어갔어요.”',
      '달해가 장작을 옆으로 옮기고 빈 화로를 놓습니다. 불의 정령이 머리를 내밀더니 화로 안으로 건너옵니다.',
      '소연  “나올 틈이 없었구나. 정령의 집에서 작업대를 맡기면, 달해 씨가 시작한 작업 시간을 줄여 줄 거예요.”',
    ]);
    return true;
  }
  const tableSpot={jam:[.86,.55],tea:[.19,.65],perfume:[.84,.64]};
  function collectProduct(job){
    const r=recipe(job.id);
    if(!MoonExpansion.collect(r.room))return;
    if(current()?.recipe===r.id){
      state().handover=r.id;
      save(true);
    }
    message=r.label+(r.room==='tea'?' 1잔':' 1병')+'을 챙겼어요.';
  }
  function drawProduct(job,W,H){
    const r=recipe(job.id), sheet=Farm03.art(r.room);
    const [x,y]=tableSpot[r.room], size=Math.min(W*.085,H*.17);
    const scale=Math.max(W/1619,H/971), bw=1619*scale,bh=971*scale;
    const center=W/2+(x-.5)*bw, bottom=H/2+(y-.5)*bh;
    const rect=[Math.min(W-size,Math.max(0,center-size/2)),bottom-size,size,size];
    if(sheet){
      const i=r.id%6, sw=sheet.width/3, sh=sheet.height/2;
      ctx.drawImage(sheet,i%3*sw,Math.floor(i/3)*sh,sw,sh,...rect);
    }
    actions.push({rect,fn:()=>collectProduct(job)});
  }
  function draw(){
    const {W,H}=G.L,pad=G.mode==='pad',m=state(),q=current(), e=inv(),r=recipe(selected);
    const job=e.jobs[r.room],done=job&&Date.now()>=job.until;
    actions=[];
    if(!Farm03.renderCover(ctx,Farm03.art(r.room+'Room'),W,H)){ctx.fillStyle='#68543a';ctx.fillRect(0,0,W,H);}
    if(m.scene){
      const {pages,index}=m.scene;
      const spirit=Farm03.art('spirits');
      if(spirit&&index>0&&(m.scene.id==='earth'||m.scene.id==='fire')){
        const size=H*(pad?.21:.14),row=m.scene.id==='earth'?1:2;
        ctx.drawImage(spirit,0,row*spirit.height/3,spirit.width/3,spirit.height/3,W*.29-size/2,H*(pad?.70:.62)-size,size,size);
      }
      const {panelY,px,ph,fs}=G.screens.village.drawDialogue(Farm03.art('soyeon'),.72,'소연',pages[index]);
      text(index+1<pages.length?'▼ 눌러서 다음':'▼ 눌러서 닫기',W-px-40,panelY+ph-30,fs-8,'#b89a72','right');
      return;
    }
    if(m.handover===selected&&q?.recipe===selected&&count(e.products,selected)){
      const amount=r.label+(r.room==='tea'?' 1잔':' 1병');
      const {panelY,px,ph,fs}=G.screens.village.drawDialogue(
        Farm03.art('soyeon'),.72,'소연',amount+'을 챙겼네요. 저에게 건네주시겠어요?');
      const bw=Math.min(W*.28,400), bh=fs*1.8;
      const rect=[W-px-bw-38,panelY+ph-bh-16,bw,bh];
      button(rect,r.room==='jam'?'잼 건네기':r.room==='tea'?'차 건네기':'향수 건네기',{size:fs-3});
      actions.push({rect,fn:finishStory});
      return;
    }
    if(done)drawProduct(job,W,H);
    ctx.fillStyle='rgba(30,24,15,.87)';ctx.fillRect(0,H*.83,W,H*.17);
    const bh=pad?81:123,bw=W*.21,y=H-bh-12;
    const lamp=(x,label,fn,disabled=false)=>{
      const rect=[x*W,y,bw,bh];button(rect,label,{disabled,size:pad?31:42});
      if(!disabled)actions.push({rect,fn});
    };
    const label=job?(done?'완성품을 꺼낼 수 있어요.':recipe(job.id).label+' · '+fmtLeft(job.until-Date.now())+' 남음'):
      r.label+' · '+Farm03.all[r.crop].name+' '+count(stock(r.crop),r.crop)+'/2'+(r.flower?' · '+FLOWER[r.flower].name+' '+count(G.S.flowers,r.flower)+'/1':'');
    text(label,W*.5,H*.72,pad?29:38,'#fff7e0','center',true);
    const discovery=Expansion09.discovery();
    const epilogue=Expansion09.state().setDelivered&&!m.epilogue;
    const line=done?(r.room==='jam'?'소연  “오른쪽 작업대에 병을 올려 두었어요. 집어 보세요.”':'소연  “다 됐어요. 작업대에서 완성품을 챙겨 주세요.”'):
      discovery==='earth'?'공방 뒷문 쪽에서 또 돌 구르는 소리가 나네요.':discovery==='fire'?'아궁이 안쪽을 같이 봐 주실래요?':
      epilogue?'장날 선물 상자가 모두 도착했대요.':message||q?.name||'완성품 납품은 정원 게시판에서 할 수 있어요.';
    wrap(line,W*.035,H*.89,W*.93,pad?31:42,'#fff9e7');
    lamp(.035,'마을로',()=>go('village'));
    const list=MoonExpansion.recipes.filter(item=>allowed(item.id));
    if(list.length>1)lamp(.25,'다른 레시피',()=>{
      selected=list[(list.findIndex(item=>item.id===selected)+1)%list.length].id;message='';G.dirty=true;
    });
    const missing=count(stock(r.crop),r.crop)<2;
    const readyProduct=q?.recipe===selected&&count(e.products,selected)>0;
    if(m.nextTalk!=null)lamp(.5,'소연과 이야기',grantIntro);
    else if(discovery)lamp(.5,discovery==='earth'?'뒷문 살펴보기':'아궁이 살펴보기',()=>encounter(discovery));
    else if(epilogue)lamp(.5,'소연과 이야기',()=>{
      m.epilogue=true;queue('epilogue',['오늘 주문은 모두 보냈어요. 창가에 남겨 둔 첫 잼, 지금 빵에 발라 먹을까요?']);
    });
    else if(q?.recipe==null&&q&&Expansion09.state().house&&m.step===2)
      lamp(.5,'정령의 집',()=>go('spiritHouse'));
    else if(missing&&allowed(selected)&&!job&&Expansion09.unlocked(Expansion09.farmGroup(r.crop)))lamp(.5,Expansion09.farmGroup(r.crop)==='fruit'?'과일밭':'허브밭',()=>go(Expansion09.farmGroup(r.crop)+'Farm'));
    if(done)lamp(.75,'꺼내기',()=>collectProduct(job));
    else if(m.step===2&&Expansion09.owns('water'))lamp(.75,'이야기하기',finishStory);
    else if(readyProduct)lamp(.75,'소연에게 보여주기',()=>{m.handover=selected;save(true);});
    else if(!job&&allowed(selected))lamp(.75,'만들기',()=>craft(selected),missing||!!r.flower&&!count(G.S.flowers,r.flower));
  }
  BUTTONS.workshop05=[];
  G.screens.workshop05={
    onEnter(){
      const m=state();Expansion09.ensure();
      if(m.scene?.recipe!=null)selected=m.scene.recipe;
      else if(m.handover!=null)selected=m.handover;
      else if(m.nextTalk!=null)selected=m.nextTalk;
      else if(m.scene?.id==='intro2'||m.scene?.id==='returnWater')selected=6;
      else if(m.scene&&current()?.recipe!=null)selected=current().recipe;
      else if(!begin()&&!m.scene){
        if(m.step===2&&!Expansion09.state().house)queue('intro2',quests[2].intro);
        else if(m.step!==3||Expansion09.owns('fire'))grantIntro();
        if(current()?.recipe!=null&&allowed(current().recipe))selected=current().recipe;
      }
      message='';
    },
    draw,slow:()=>!!inv().jobs[recipe(selected).room],
    up(p,tap){if(!tap)return;if(state().scene)advance();else actions.find(a=>inRect(p,a.rect))?.fn();G.dirty=true;},
  };
  return {state,current,allowed,canMake,canFulfill,viable,boardOrder,recordDelivery,craft,finishStory,
    cropStock:stock,hasQuest:()=>state().step<4,encounter,advance};
})();
