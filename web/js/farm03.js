'use strict';

const Farm03 = (() => {
  const groups = {
    fruit: [
      ['berry','딸기','#b5394b',70],['blueberry','블루베리','#4a59a0',100],
      ['raspberry','라즈베리','#b3406a',130],['apple','사과','#cd6537',180],
      ['peach','복숭아','#e98767',230],['lemon','레몬','#dba140',270],
    ],
    herb: [
      ['mint','민트','#328051',55],['rosemary','로즈메리','#497c95',95],
      ['chamomile','캐모마일','#d29937',75],['lemonbalm','레몬밤','#8aaf47',115],
      ['thyme','타임','#8a5294',145],['basil','바질','#5d8e51',170],
    ],
  };
  const title = {fruit:'과일농장',herb:'허브농장'};
  const name = {fruit:'과일',herb:'허브'};
  const all = {};
  const catalogs = {};
  for(const [kind,rows] of Object.entries(groups)){
    catalogs[kind]=rows.map(([id,label,color,seconds])=>{
      const f={id,name:label,color,grow:[seconds/120,seconds/120]};
      all[id]=f;return f;
    });
  }
  const art = {};
  let epoch=0;
  const spriteMap = {};

  const plotGeometry = {
    fruit:{w:590,h:579,sx:75,sy:39,cw:90,ch:82,cols:[211,309,412,516],rows:[205,302,398,489]},
    herb:{w:590,h:579,sx:738,sy:39,cw:90,ch:82,cols:[866,972,1077,1180],rows:[205,302,398,489]},
  };
  const bank = () => (G.S.farm03 ||= {});
  function data(group) {
    const bankData=bank();
    if (bankData[group]) return bankData[group];
    const old=G.S.expansion;
    const seen=old?.fields?.[group] || [];
    const cloned=Array.isArray(seen[0])?seen:[seen];
    const beds=cloned.map(b=>Array.from({length:16},(_,i)=>{
      const c=b[i];
      if(!c || !all[c.id]) return {s:'empty'};
      if(!c.until) return {s:'seed',f:c.id,wet:false};
      if(c.until <= Date.now()) return {s:'bloom',f:c.id,wet:false};
      return {s:'bud',f:c.id,wet:true,until:c.until,dur:Math.max(1,c.until-Date.now())};
    }));
    const open=Math.max(1,beds.length);
    while(beds.length<open)beds.push(Array.from({length:16},()=>({s:'empty'})));
    const ids=catalogs[group];
    const seeds={},stock={},pts={};
    for(const {id} of ids){seeds[id]=old?.seeds?.[id]??0;stock[id]=old?.stock?.[id]??0;pts[id]=old?.match?.[group]?.pts?.[id]??0;}
    const board=old?.match?.[group]?.board;
    return bankData[group]={beds,seeds,stock,pts,board,cur:ids[0].id,trial:beds.length===1&&!beds[0].some(c=>c.s!=='empty')};
  }
  function sheet(im,col,row,cols,rows,crop=[0,0,1,1]){
    const c=document.createElement('canvas');
    const sw=im.width/cols,sh=im.height/rows;
    c.width=Math.round(sw*crop[2]);c.height=Math.round(sh*crop[3]);
    c.getContext('2d').drawImage(im,(col+crop[0])*sw,(row+crop[1])*sh,sw*crop[2],sh*crop[3],0,0,c.width,c.height);
    return c;
  }
  const tileMarkers = {
    berry: ['딸', '#991e38'], blueberry: ['블', '#174b9b'], raspberry: ['라', '#7d2585'],
    apple: ['사', '#a84412'], peach: ['복', '#9b3654'], lemon: ['레', '#765100'],
    mint: ['민', '#006346'], rosemary: ['로', '#21538b'], chamomile: ['캐', '#886000'],
    lemonbalm: ['밤', '#4c6008'], thyme: ['타', '#673388'], basil: ['바', '#4d421c'],
  };
  function tile(im,i,row,id){
    const c=document.createElement('canvas'),ctx=c.getContext('2d');
    c.width=c.height=192;
    const w=im.width/6, h=im.height*.347;
    ctx.beginPath();ctx.roundRect(0,0,192,192,43);ctx.clip();
    ctx.drawImage(im,i*w+1,im.height*(row===0?.143:.515),w-2,h,0,0,192,192);
    const [label, color] = tileMarkers[id];
    ctx.beginPath();
    ctx.roundRect(104, 115, 74, 61, 16);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#fff7e5';
    ctx.stroke();
    ctx.font = 'bold 49px "Noto Sans KR", "Noto Sans CJK KR", sans-serif';
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 141, 147);
    return c;
  }
  function prepareArt() {
    for(const [key,src] of Object.entries(window.MOONFLO_ART||{})){
      const im=new Image();
      im.onload=()=>{
        art[key]=im;

        if(key==='beds') for(const [group,plot] of Object.entries(plotGeometry)){
          const bed=document.createElement('canvas');
          bed.width=plot.w;bed.height=plot.h;
          const sx=im.width/1400,sy=im.height/700;
          bed.getContext('2d').drawImage(im,plot.sx*sx,plot.sy*sy,plot.w*sx,plot.h*sy,0,0,plot.w,plot.h);
          art[group+'Bed']=bed;
        }
        if(key==='fruit'||key==='herb') for(const [i,f] of catalogs[key].entries()){
          spriteMap[f.id]=['seed','bud','bloom'].reduce((o,stage,j)=>(o[stage]=sheet(im,i,j,6,3),o),{});
        }
        if(key==='tiles') for(const [row,g] of ['fruit','herb'].entries()) catalogs[g].forEach((f,i)=>{art[f.id+'Tile']=tile(im,i,row,f.id);});
        if(key==='nav') G.img.icon_farm03_seed=sheet(im,1,0,2,1);
        if(key==='mainIcons') ['fruitFarm','herbFarm'].forEach((v,i)=>{G.img['icon_'+v]=sheet(im,i,0,3,1,[.12,.07,.76,.83]);});
        if(key==='spiritFood') G.img.icon_spiritFeed=im;
        if(!window.MOONFLO_ART.mainIcons&&(key==='fruit'||key==='herb')){
          const icon=sheet(im,0,2,6,3,[.18,.10,.64,.80]);
          G.img[key==='fruit'?'icon_fruitFarm':'icon_herbFarm']=icon;
        }
        epoch++;
        if(G.S) {
          G.screens.fruitFarm?.invalidate();
          G.screens.herbFarm?.invalidate();
        }
        G.dirty=true;
      };
      im.src=src;
    }
  }
  function grade(s){return s.bond>=12?2:s.bond>=5?1:0;}
  function cropArt(id,s){return spriteMap[id]?.[s];}
  function renderCover(c,im,w,h) {
    if(!im)return false;
    const k=Math.max(w/im.width,h/im.height),dw=im.width*k,dh=im.height*k;
    c.drawImage(im,(w-dw)/2,(h-dh)/2,dw,dh);return true;
  }
  function tick() {
    if(!G.S.farm03)return;
    const now=Date.now();
    for(const g of ['fruit','herb']){
      const s=G.S.farm03[g]; if(!s)continue;
      let changed=false;
      for(const bed of s.beds)for(const c of bed){
        if((c.s==='seed'||c.s==='bud')&&c.wet&&now>=c.until){
          c.s=c.s==='seed'?'bud':'bloom';c.wet=false;delete c.until;changed=true;
        }
      }
      if(changed){G.screens[g+'Farm'].invalidate();save();}
    }
  }
  function drawSpiritHouse() {
    const e=MoonExpansion.data(), W=G.L.W,H=G.L.H,pad=G.mode==='pad';
    if(!renderCover(ctx,art.spiritRoom,W,H)){ctx.fillStyle='#397c69';ctx.fillRect(0,0,W,H);}
    text('정령의 집',W*.06,H*.11,pad?50:64,'#fff7de','left',true);
    const s=e.spirits[0];
    if(s){
      const h=H*.24,w=h;
      if(art.spirits){
        const im=art.spirits;
        ctx.drawImage(im,im.width*grade(s)/3,0,im.width/3,im.height/3,W*.5-w/2,H*.60-h/2,w,h);
      }else MoonExpansion.drawSlime(W*.5,H*.60,pad?60:90,Date.now(),false);
      text('물의 정령',W*.5,H*.74,pad?31:46,'#fff7de','center',true);
    }
  }
  BUTTONS.fruitFarm = ['seed','garden','fruitGlass'];
  BUTTONS.herbFarm = ['seed','garden','herbGlass'];
  BUTTONS.fruitGlass = ['fruitFarm','hint'];
  BUTTONS.herbGlass = ['herbFarm','hint'];
  BUTTONS.spiritHouse = ['garden'];
  G.screens.spiritHouse={draw:drawSpiritHouse};
  return {data,all,catalogs,title,name,cropArt,prepareArt,renderCover,tick,plotGeometry,
    art:k=>art[k],epoch:()=>epoch};
})();
