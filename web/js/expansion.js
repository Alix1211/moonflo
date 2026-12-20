// 정령 · 전원 농장 · 공방. 기존 저장에는 expansion 필드만 추가한다.
'use strict';
const MoonExpansion = (() => {
  const crops = Object.fromEntries([
    ['berry', '딸기', 70, 10, 'fruit', '🍓'], ['blueberry', '블루베리', 100, 14, 'fruit', '🫐'],
    ['raspberry', '라즈베리', 130, 18, 'fruit', '🍒'], ['apple', '사과', 180, 22, 'fruit', '🍎'],
    ['peach', '복숭아', 230, 26, 'fruit', '🍑'], ['lemon', '레몬', 270, 30, 'fruit', '🍋'],
    ['mint', '민트', 55, 8, 'herb', '🌿'], ['chamomile', '캐모마일', 75, 11, 'herb', '🌼'],
    ['rosemary', '로즈메리', 95, 14, 'herb', '🌿'], ['lemonbalm', '레몬밤', 115, 16, 'herb', '🍃'],
    ['thyme', '타임', 145, 20, 'herb', '🌱'], ['basil', '바질', 170, 24, 'herb', '🍃'],
  ].map(([id, label, seconds, price, group, icon]) => [id, { label, seconds, price, group, icon }]));
  const rooms = { jam: '잼 공방', tea: '차 공방', perfume: '향수 공방' };
  const recipes = [
    ['jam', '딸기잼', 'berry', 25], ['jam', '블루베리잼', 'blueberry', 32], ['jam', '라즈베리잼', 'raspberry', 39],
    ['jam', '사과잼', 'apple', 45], ['jam', '복숭아잼', 'peach', 52], ['jam', '레몬 마멀레이드', 'lemon', 60],
    ['tea', '민트 꽃차', 'mint', 25, 'daisy'], ['tea', '캐모마일 블렌드', 'chamomile', 30, 'daisy'],
    ['tea', '로즈메리 꽃차', 'rosemary', 35, 'sunflower'], ['tea', '레몬밤 라벤더차', 'lemonbalm', 40, 'lavender'],
    ['tea', '타임 꽃차', 'thyme', 45, 'daisy'], ['tea', '바질 꽃차', 'basil', 50, 'rose'],
    ['perfume', '장미와 로즈메리', 'rosemary', 35, 'rose'], ['perfume', '민트와 라벤더', 'mint', 36, 'lavender'],
    ['perfume', '레몬밤과 수국', 'lemonbalm', 42, 'hydrangea'], ['perfume', '캐모마일과 데이지', 'chamomile', 48, 'daisy'],
    ['perfume', '타임과 프리지아', 'thyme', 55, 'freesia'], ['perfume', '바질과 동백', 'basil', 65, 'camellia'],
  ].map(([room, label, crop, seconds, flower], id) => ({ id, room, label, crop, seconds, flower, reward: 35 + seconds * 2 }));
  const thresholds = [0, 2, 5, 9, 14];
  const gifts = ['tulip', 'daisy', 'sunflower', 'lavender', 'rose', 'hydrangea'];
  const dev = window.MOONFLO_EXPANSION_PREVIEW === true;
  const plotSize = 16;
  const bedIndex = { fruit: 0, herb: 0 };
  const sprites = {};
  let artReady = false;
  const namesByGroup = {
    fruit: ['berry','blueberry','raspberry','apple','peach','lemon'],
    herb: ['mint','rosemary','chamomile','lemonbalm','thyme','basil'],
  };
  const tileColors = ['#c74b52','#5b6cae','#ae466c','#bc6a44','#ce854f','#d9ad52'];
  const herbColors = ['#48a669','#397f72','#dbab56','#a4ad41','#9763a0','#347849'];
  let puzzleGroup = 'fruit';
  function openPuzzle(group) {
    puzzleGroup = group;
    go('farmPuzzle');
  }
  function matchCrops() {
    const shades = puzzleGroup === 'fruit' ? tileColors : herbColors;
    return namesByGroup[puzzleGroup].map((id, i) => ({ id, name: crops[id].label, color: shades[i] }));
  }
  function matchData() {
    const e = data();
    e.match ||= {};
    if (!e.match[puzzleGroup]) e.match[puzzleGroup] = { pts: {} };
    const m = e.match[puzzleGroup];
    for (const id of namesByGroup[puzzleGroup]) {
      m.pts[id] ??= 0;
      e.seeds[id] ??= 0;
    }
    if (Object.prototype.propertyIsEnumerable.call(m,'seeds')) delete m.seeds;
    Object.defineProperty(m,'seeds',{value:e.seeds,configurable:true});
    return m;
  }
  function initArt() {
    if (artReady || !window.MOONFLO_ART) return;
    artReady = true;
    for (const [name, src] of Object.entries(window.MOONFLO_ART)) {
      const im = new Image();
      im.onload = () => {
        sprites[name] = im;
        if (name === 'nav') {
          G.img.icon_farmhub = sheetCell(im,0,0,2,1);
          G.img.icon_farmPuzzle = sheetCell(im,1,0,2,1);
        }
        if (name === 'items') for (const [row, group] of ['fruit','herb'].entries()) namesByGroup[group].forEach((id,i) => {
          sprites[id] = sheetCell(im,i,row,6,2);
        });
        G.dirty = true;
      };
      im.src = src;
    }
  }
  function sheetCell(im,col,row,cols,rows) {
    const t = document.createElement('canvas');
    t.width = t.height = 144;
    const sw = im.width / cols, sh = im.height / rows;
    t.getContext('2d').drawImage(im,col*sw,row*sh,sw,sh,0,0,144,144);
    return t;
  }
  function matchTile(f, im, x,y,w) {
    rrect(x-w*.43,y-w*.43,w*.86,w*.86,w*.19);
    ctx.fillStyle = f.color; ctx.fill();
    ctx.strokeStyle = '#fff9'; ctx.lineWidth = 3; ctx.stroke();
    if (im) imgFit(im,x,y,w*1.24);
    else text(crops[f.id].icon,x,y,w*.52,'#fff','center');
  }
  function matchHeader() {
    const pad=G.mode==='pad';
    const title = puzzleGroup==='fruit'?'과일 씨앗':'허브 씨앗';
    text(title,pad?134:65,pad?110:105,pad?48:62,'#fff','left',true);
    const index = bedIndex[puzzleGroup]+1;
    const where = (puzzleGroup==='fruit'?'과일밭':'허브밭')+' '+index+'번';
    text(where+'으로 돌아가기',pad?134:65,pad?173:193,pad?32:42,'#fff6d8','left',true);
  }
  function matchButton(id, busy) {
    return id==='farmback'?{ label:'밭으로',disabled:busy,icon:G.img.icon_garden }:{ label:'힌트' };
  }
  let active = 'map', selectedCrop = { fruit: 'berry', herb: 'mint' }, selectedRecipe = { jam: 0, tea: 6, perfume: 12 };
  let actions = [], returnTo = 'garden';
  const now = () => Date.now();
  const data = () => {
    const e = G.S.expansion || (G.S.expansion = {
    spirits: [], delivered: 0,
    seeds: {}, stock: {}, products: {}, jobs: {},
      fields: {},
    });
    for (const group of ['fruit', 'herb']) {
      if (!e.fields[group]) e.fields[group] = [];
      if (!Array.isArray(e.fields[group][0])) e.fields[group] = [e.fields[group]];
      for (const bed of e.fields[group]) while (bed.length < plotSize) bed.push(null);
    }
    return e;
  };
  const level = s => s.bond >= 12 ? 3 : s.bond >= 5 ? 2 : 1;
  const count = (bag, id) => bag[id] || 0;
  function recruit() {
    const e = data();
    if (e.spirits.length >= thresholds.length || e.delivered < thresholds[e.spirits.length]) return false;
    const bed = G.S.beds.findIndex((_, i) => !e.spirits.some(s => s.bed === i));
    e.spirits.push({ bed, bond: 0, next: 0, cursor: 0 });
    save(true); return true;
  }
  function assign(i, bed) {
    const e = data(), spirit = e.spirits[i];
    if (!spirit || bed < -1 || bed >= G.S.beds.length || e.spirits.some((s, j) => j !== i && s.bed === bed && bed >= 0)) return false;
    spirit.bed = bed; spirit.cursor = 0; spirit.next = 0;
    save(true); return true;
  }
  function gift(i, id) {
    const spirit = data().spirits[i];
    if (!spirit || level(spirit) === 3 || !gifts.includes(id) || count(G.S.flowers, id) < 1) return false;
    G.S.flowers[id]--; spirit.bond++; save(true); return true;
  }
  function tick(t = now()) {
    const e = G.S.expansion;
    if (!e || document.hidden || G.restoring || G.syncHold || (G.popup && G.popup._sync)) return;
    for (const spirit of e.spirits) {
      const bed = G.S.beds[spirit.bed];
      if (!bed || spirit.next > t) continue;
      for (let offset = 0; offset < bed.length; offset++) {
        const index = (spirit.cursor + offset) % bed.length;
        if (!G.screens.garden.spiritWork(spirit.bed, index)) continue;
        spirit.cursor = (index + 1) % bed.length;
        spirit.next = t + [0, 4400, 2900, 1800][level(spirit)]; save(); break;
      }
    }
  }
  function buy(id) {
    const crop = crops[id];
    if (!crop || G.S.coins < crop.price) return false;
    const e = data();
    G.S.coins -= crop.price; e.seeds[id] = count(e.seeds, id) + 1;
    save(true); return true;
  }
  function farm(group, index, id, t = now()) {
    const e = data(), crop = crops[id], field = e.fields[group]?.[bedIndex[group]];
    if (!field || index < 0 || index >= field.length || !Number.isInteger(index)) return false;
    const cell = field[index];
    if (!cell) {
      if (!crop || crop.group !== group || count(e.seeds, id) < 1) return false;
      e.seeds[id]--; field[index] = { id, until: 0 };
    } else if (!cell.until) {
      cell.until = t + crops[cell.id].seconds * 1000;
    } else if (t >= cell.until) {
      e.stock[cell.id] = count(e.stock, cell.id) + 2; field[index] = null;
    } else return false;
    save(true); return true;
  }
  const canStart = (e, r) => !e.jobs[r.room] && count(Workshop05.cropStock(r.crop), r.crop) >= 2 && (!r.flower || count(G.S.flowers, r.flower) >= 1);
  function make(id, t = now()) {
    const e = data(), r = recipes[id];
    if (!r || !Workshop05.allowed(id) || !canStart(e, r)) return false;
    Workshop05.cropStock(r.crop)[r.crop] -= 2;
    if (r.flower) G.S.flowers[r.flower]--;
    e.jobs[r.room] = { id, started:t, until: t + r.seconds * 1000 };
    save(true); return true;
  }
  function collect(room, t = now()) {
    const e = data(), job = e.jobs[room];
    if (!job || t < job.until) return false;
    delete e.jobs[room]; SpiritHome.progress("fire",room); e.products[job.id] = count(e.products, job.id) + 1;
    save(true); return true;
  }
  function deliver(id) {
    const e = data(), recipe = recipes[id];
    if (!recipe || count(e.products, id) < 1) return false;
    e.products[id]--; e.delivered++; G.S.coins += recipe.reward;
    save(true); return true;
  }
  function drawSlime(x, y, size, t, moving, stage = 1) {
    const wave = Math.sin(t / (moving ? 95 : 280)), hop = moving ? Math.abs(wave) * size * .24 : 0;
    ctx.save(); ctx.translate(x, y - hop); ctx.scale(1 - wave * .06, 1 + wave * .09);
    if (sprites.spirits) {
      const im = sprites.spirits, sw = im.width/3, sh = im.height/3;
      const which = Math.max(0,Math.min(2,stage-1));
      ctx.drawImage(im,which*sw,0,sw,sh,-size*1.7,-size*1.8,size*3.4,size*3.4);
      ctx.restore(); return;
    }
    const glaze = ctx.createLinearGradient(0, -size, 0, size * .7);
    glaze.addColorStop(0, '#e4ffff'); glaze.addColorStop(.45, '#71dfd8'); glaze.addColorStop(1, '#159eac');
    ctx.beginPath(); ctx.moveTo(-size, size * .47);
    ctx.bezierCurveTo(-size * 1.03, -size * .05, -size * .28, -size * .69, size * .04, -size);
    ctx.bezierCurveTo(size * .41, -size * .59, size * 1.10, -size * .08, size, size * .47);
    ctx.bezierCurveTo(size * .72, size * .98, -size * .78, size * .98, -size, size * .47);
    ctx.fillStyle = glaze; ctx.fill(); ctx.strokeStyle = '#287f87'; ctx.lineWidth = size * .10; ctx.stroke();
    ctx.fillStyle = '#184e57';
    for (const sign of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sign * size * .33, size * .15, size * .105, size * .14, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.beginPath(); ctx.arc(0, size * .28, size * .15, .1, Math.PI - .1); ctx.lineWidth = size * .06; ctx.stroke();
    ctx.fillStyle = '#fff9'; ctx.beginPath(); ctx.ellipse(-size * .36, -size * .29, size * .20, size * .08, -.7, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  const pages = { map: '농장 지도', spirit: '정령의 집', fruit: '과일밭', herb: '허브밭', ...rooms, orders: '납품' };
  const left = () => Math.round(G.L.W * .065);
  const width = () => G.L.W - left() * 2;
  const size = () => G.mode === 'pad' ? 32 : 44;
  const row = () => G.mode === 'pad' ? 94 : 145;
  const format = (time) => Math.max(0, Math.ceil((time - now()) / 1000)) + '초';
  function act(rect, label, fn, disabled = false, active = false) {
    button(rect, label, { size: size(), disabled, active });
    actions.push({ rect, fn, disabled });
  }
  function mapPage(e, y) {
    const x = left(), w = width(), h = row(), pad = G.mode === 'pad';
    const status = !e.spirits.some(s => s.bed >= 0) ? '정령의 집에서 물의 정령에게 화단을 맡겨 주세요.'
      : !e.delivered ? '과일이나 허브를 키워 공방에 첫 상품을 납품해 주세요.'
      : '첫 납품을 마쳤어요. 공방 납품을 이어가면 새 정령을 만나요.';
    const locations = [['fruit', '🍓'], ['herb', '🌿'], ['spirit', '💧'], ['jam', '🍯'], ['tea', '🍵'], ['perfume', '🌸']];
    const mapH = h * (pad ? 5.95 : 7.1), cols = pad ? 3 : 2;
    const customMap = sprites[G.mode === 'pad' ? 'mapPad' : 'mapPhone'];
    const map = customMap || G.img['vil_map_' + G.mode];
    ctx.save();
    rrect(x, y, w, mapH, 28); ctx.clip();
    if (map) ctx.drawImage(map, x, y, w, mapH);
    else { ctx.fillStyle = '#91a76e'; ctx.fillRect(x, y, w, mapH); }
    ctx.fillStyle = 'rgba(23,54,35,.29)'; ctx.fillRect(x, y, w, mapH);
    ctx.restore();
    const edge = 30, gap = 20, cw = (w - edge * 2 - gap * (cols - 1)) / cols;
    const step = (mapH - h * .75) / (locations.length / cols);
    const spots = [[.11,.70,.25,.25],[.59,.70,.28,.25],[.43,.01,.15,.24],[.13,.02,.23,.32],[.67,.0,.28,.28],[.58,.29,.27,.31]];
    locations.forEach(([id, icon], i) => {
      if (customMap) {
        const [l,t,a,b] = spots[i];
        actions.push({ rect: [x+l*w,y+t*mapH,a*w,b*mapH], fn: () => { active = id; }, disabled: false });
        return;
      }
      const xx = x + edge + i % cols * (cw + gap), yy = y + h * .32 + Math.floor(i / cols) * step;
      act([xx, yy, cw, h * 1.1], icon + '  ' + pages[id], () => { active = id; });
    });
    text(status, x, y + mapH + h * .55, pad ? 29 : 34, '#3c6152');
    if (e.delivered > 0 && !e.firstGift) act([x, y + mapH + h * .9, w, h * .72], '첫 납품 선물 받기 · 다이아 3개', () => {
      if (e.firstGift || !e.delivered) return;
      e.firstGift = true; G.S.gems += 3; save(true);
    });
  }
  function drawFarmMap(im) {
    const W=G.L.W,H=G.L.H, pad=G.mode==='pad';
    ctx.fillStyle='#31583b';ctx.fillRect(0,0,W,H);
    const ratio=Math.min(W/im.width,H/im.height);
    const w=im.width*ratio,h=im.height*ratio,x=(W-w)/2,y=(H-h)/2;
    ctx.drawImage(im,x,y,w,h);
    const locations = ['jam','spirit','tea','perfume','fruit','herb'];
    const padAreas = [[.14,.04,.22,.28],[.43,.006,.19,.23],[.66,.02,.29,.27],[.56,.27,.33,.30],[.13,.57,.32,.25],[.58,.57,.32,.25]];
    const phoneAreas = [[.02,.14,.36,.21],[.39,.09,.24,.24],[.63,.13,.36,.18],[.51,.30,.48,.19],[.035,.63,.43,.20],[.54,.63,.43,.20]];
    const areas=pad?padAreas:phoneAreas;
    locations.forEach((id,i)=>{
      const [l,t,a,b]=areas[i], ar=[x+l*w,y+t*h,a*w,b*h];
      actions.push({rect:ar,fn:()=>{active=id;},disabled:false});
    });
    const moduleWidth=pad?260:300, moduleHeight=pad?85:108, offset=28;
    act([W-moduleWidth-offset,H-moduleHeight-offset,moduleWidth,moduleHeight],'정원으로',()=>go('garden'));
    act([offset,H-moduleHeight-offset,moduleWidth,moduleHeight],'납품',()=>{active='orders';});
    const e=data();
    if(e.delivered && !e.firstGift) {
      act([(W-moduleWidth)/2,H-moduleHeight-offset,moduleWidth,moduleHeight],'첫 납품 선물',()=>{e.firstGift=true;G.S.gems+=3;save(true);});
    }
  }
  function spiritPage(e, y) {
    const x = left(), w = width(), h = row(), pad = G.mode === 'pad', advance = pad ? 125 : 240;
    e.spirits.forEach((s, i) => {
      const yy = y + i * advance, maxLevel = level(s) === 3, slots = G.S.beds.length;
      drawSlime(x + 35, yy + h * .35, 28, now(), false,level(s));
      text(`정령 ${i + 1} · 친밀 ${s.bond}/12`, x + 85, yy + h * .35, size(), '#225654');
      const yy2 = pad ? yy : yy + h * .66;
      const bx = pad ? x + w * .29 : x;
      const bw = Math.min(w * .12, 140);
      for (let bed = 0; bed < slots; bed++) {
        const occupied = e.spirits.some((it, k) => k !== i && it.bed === bed);
        act([bx + bed * (bw + 10), yy2, bw, h * .72], `${bed + 1}번`, () => assign(i, s.bed === bed ? -1 : bed), occupied, s.bed === bed);
      }
      const id = gifts.find(id => count(G.S.flowers, id) > 0);
      act([x + w * .77, yy2, w * .23, h * .72], maxLevel ? '육성 완료' : id ? `${FLOWER[id].name} 선물` : '꽃 필요', () => gift(i, id), maxLevel || !id);
    });
    if (e.spirits.length < thresholds.length) {
      const goal = thresholds[e.spirits.length], yy = y + e.spirits.length * advance + 12;
      act([x, yy, w, h * .77], `새 물의 정령 · 공방 납품 ${e.delivered}/${goal}`, recruit, e.delivered < goal);
    }
  }
  function farmPage(e, group, y) {
    const pad = G.mode === 'pad', x = left(), w = width(), h = row();
    const farmArt = sprites.beds, bed = G.img.bed_base;
    const box = pad ? 690 : 910;
    const bx = pad ? x + 44 : x + (w-box)/2, by = y;
    const inset = farmArt ? box*.13 : box*.14, pitch = (box-2*inset)/4;
    const id = selectedCrop[group], seed = crops[id];
    if (farmArt) {
      const sw = farmArt.width/2;
      ctx.drawImage(farmArt,group==='fruit'?0:sw,0,sw,farmArt.height,bx,by,box,box);
    } else if (bed) ctx.drawImage(bed,bx,by,box,box);
    else { rrect(bx,by,box,box,35);ctx.fillStyle='#92582d';ctx.fill(); }
    e.fields[group][bedIndex[group]].forEach((cell,i) => {
      const r = [bx+inset+(i%4)*pitch,by+inset+Math.floor(i/4)*pitch,pitch,pitch];
      const ready = cell && cell.until && now() >= cell.until;
      const growing = cell && cell.until && !ready;
      if (cell) {
        const cx=r[0]+pitch/2, cy=r[1]+pitch/2;
        if (growing) {ctx.beginPath();ctx.ellipse(cx,cy+pitch*.23,pitch*.33,pitch*.19,0,0,Math.PI*2);ctx.fillStyle='#412a1c88';ctx.fill();}
        const sprite = sprites[group], stage = ready?2:growing?1:0, kind=namesByGroup[group].indexOf(cell.id);
        if (sprite) {const sw=sprite.width/6,sh=sprite.height/3;ctx.drawImage(sprite,kind*sw,stage*sh,sw,sh,r[0]+5,r[1]+2,pitch-10,pitch-10);}
        else text(crops[cell.id].icon,cx,cy,pitch*.53,'#fff','center');
        text(ready?'수확':growing?format(cell.until):'물주기',cx,r[1]+pitch*.84,pad?21:30,'#fff9e8','center',true);
      }
      actions.push({rect:r,disabled:!!growing,fn:()=>{if(!farm(group,i,id)&&!cell) openPuzzle(group);}});
    });
    const sx=pad?x+w*.51:x, sy=pad?y+38:by+box+20, width2=pad?w*.49:w;
    const gap=12, cw=(width2-gap*2)/3;
    namesByGroup[group].forEach((cropId,i)=>{
      const c=crops[cropId], yy=sy+Math.floor(i/3)*h, xx=sx+(i%3)*(cw+gap);
      act([xx,yy,cw,h*.78],`${c.icon} ${c.label} ${count(e.seeds,cropId)}`,()=>{selectedCrop[group]=cropId;},false,id===cropId);
    });
    const tray=sy+h*2.08;
    act([sx,tray,(width2-gap)*.50,h*.80],`${seed.label} 씨앗 구매`,()=>buy(id),G.S.coins<seed.price);
    const pr=[sx+(width2+gap)*.50,tray,(width2-gap)*.50,h*.80];
    act(pr,'씨앗 퍼즐',()=>openPuzzle(group));
    e.fields[group].forEach((_,j)=>act([sx+j*(cw+gap),tray+h,cw,h*.79],`${j+1}번 밭`,()=>{bedIndex[group]=j;},false,bedIndex[group]===j));
  }
  function workshopPage(e, room, y) {
    const x = left(), w = width(), h = row(), gap = 16, cw = (w - gap) / 2;
    recipes.filter(r => r.room === room).forEach((r, i) => {
      act([x + i % 2 * (cw + gap), y + Math.floor(i / 2) * h, cw, h * .82], r.label, () => { selectedRecipe[room] = r.id; }, false, selectedRecipe[room] === r.id);
    });
    const job = e.jobs[room], r = recipes[job ? job.id : selectedRecipe[room]];
    const yy = y + h * 3.35;
    rrect(x, yy, w, h * 2.73, 32); ctx.fillStyle = '#e7ebd5'; ctx.fill();
    text(r.label, x + 24, yy + h * .49, size() + 6, '#285a4c');
    const need = `${crops[r.crop].label} ${count(e.stock, r.crop)}/2` + (r.flower ? ` · ${FLOWER[r.flower].name} ${count(G.S.flowers, r.flower)}/1` : '');
    text(job ? (now() >= job.until ? '완성됐어요' : `만드는 중 · ${format(job.until)}`) : need, x + 24, yy + h * 1.13, size(), '#53604a');
    act([x + 24, yy + h * 1.63, w - 48, h * .81], job ? '완성품 수거' : '제작 시작', job ? () => collect(room) : () => make(r.id), job ? now() < job.until : !canStart(e, r));
  }
  function orderPage(e, y) {
    const x = left(), w = width(), h = row(), available = recipes.filter(r => count(e.products, r.id));
    text(`공방 납품 ${e.delivered}건`, x, y + h * .2, size() + 8, '#345e52');
    if (!available.length) text('공방에서 완성품을 수거하면 여기에 나타나요.', x, y + h * 1.1, size(), '#675b3e');
    available.slice(0, G.mode === 'pad' ? 6 : 10).forEach((r, i) => {
      const yy = y + h * (.8 + i);
      text(`${r.label} ×${count(e.products, r.id)}`, x, yy + h * .38, size(), '#594b33');
      act([x + w * .60, yy, w * .40, h * .76], `납품  +${r.reward} 골드`, () => deliver(r.id));
    });
  }
  BUTTONS.expansion = [];
  BUTTONS.farmPuzzle = ['farmback', 'hint'];
  G.screens.expansion = {
    onEnter(prev) {
      initArt();
      if (prev === 'farmPuzzle') return;
      returnTo = prev === 'village' ? 'village' : 'garden';
      active = 'map';
      const e = data(); save();
      if (e.welcomed) return;
      openPopup({ title: '마을 너머의 농장', draw(r) {
        const [x, y, w, h] = r;
        drawSlime(x + w / 2, y + h * .24, G.mode === 'pad' ? 57 : 75, now(), false);
        wrap('“꽃밭에 물 주는 건 내가 도울게. 달해는 어떤 꽃을 심을지 골라 줘!”\n\n새 농장에는 과일밭과 허브밭, 공방이 있어요. 첫 상품을 만들어 납품해 보세요.', x + 24, y + h * .39, w - 48, size(), '#5c4c34');
        const done = [x + w * .16, y + h * .77, w * .68, h * .19];
        button(done, '농장 둘러보기', { size: size() });
        this.btns = [{ rect: done, fn() { e.welcomed = true; G.popup = null; save(true); } }];
      } });
    },
    slow: () => true,
    draw() {
      const e = data(), W = G.L.W, H = G.L.H, pad = G.mode === 'pad', x = left(), w = width(), h = row();
      actions = [];
      const map = sprites[pad?'mapPad':'mapPhone'];
      if (active==='map' && map) { drawFarmMap(map); return; }
      const backdrop = sprites[active+'Room'] || G.img['bg_garden_' + G.mode];
      if (backdrop) ctx.drawImage(backdrop, 0, 0, W, H);
      else { ctx.fillStyle = '#729167'; ctx.fillRect(0, 0, W, H); }
      ctx.fillStyle = 'rgba(17,42,36,.56)'; ctx.fillRect(0, 0, W, H);
      rrect(x - 32, 32, w + 64, H - 64, 44); ctx.fillStyle = '#f8f0dc'; ctx.fill();
      text('달해와 정령의 농장', x, pad ? 89 : 115, pad ? 48 : 58, '#2d5949');
      text(`${G.S.coins} 골드`, x + w, pad ? 89 : 115, size(), '#806135', 'right');
      const ids = Object.keys(pages), cols = pad ? ids.length : 4, bw = (w - (cols - 1) * 12) / cols;
      ids.forEach((id, i) => act([x + i % cols * (bw + 12), (pad ? 151 : 185) + Math.floor(i / cols) * h, bw, h * .75], pages[id], () => { active = id; }, false, active === id));
      const y = pad ? 262 : 535;
      if (active === 'map') mapPage(e, y);
      else if (active === 'spirit') spiritPage(e, y);
      else if (active === 'fruit' || active === 'herb') farmPage(e, active, y);
      else if (active === 'orders') orderPage(e, y);
      else workshopPage(e, active, y);
      act([x + w * .65, H - h - 29, w * .35, h * .77], returnTo === 'village' ? '마을로' : '정원으로', () => go(returnTo));
      if (dev) act([x, H - h - 29, w * .40, h * .77], '시험용 시간 +5분', () => {
        const delta = 300000;
        for (const beds of Object.values(e.fields)) for (const field of beds) for (const c of field) if (c && c.until) c.until -= delta;
        for (const job of Object.values(e.jobs)) job.until -= delta;
        for (const bed of G.S.beds) for (const c of bed) if (c.wet && c.until) c.until -= delta;
        save(true);
      });
    },
    up(p, tap) {
      if (!tap) return;
      const action = actions.find(a => inRect(p, a.rect));
      if (action && !action.disabled) { action.fn(); G.dirty = true; }
    },
  };
  return { data, recipes, recruit, assign, gift, tick, buy, farm, make, collect, deliver, drawSlime, openPuzzle, matchData, matchCrops, matchButton, matchHeader, matchTile, prepareArt:initArt, matchIcon: id => sprites[id], matchGroup: () => puzzleGroup };
})();
