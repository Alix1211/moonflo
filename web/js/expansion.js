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
  const plotSize = 6;
  let active = 'map', selectedCrop = { fruit: 'berry', herb: 'mint' }, selectedRecipe = { jam: 0, tea: 6, perfume: 12 };
  let actions = [], returnTo = 'garden';
  const now = () => Date.now();
  const data = () => G.S.expansion || (G.S.expansion = {
    spirits: [{ bed: -1, bond: 0, next: 0, cursor: 0 }], delivered: 0,
    seeds: { berry: 3, mint: 3 }, stock: {}, products: {}, jobs: {},
    fields: { fruit: Array(plotSize).fill(null), herb: Array(plotSize).fill(null) },
  });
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
    const e = data(), crop = crops[id], field = e.fields[group];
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
  const canStart = (e, r) => !e.jobs[r.room] && count(e.stock, r.crop) >= 2 && (!r.flower || count(G.S.flowers, r.flower) >= 1);
  function make(id, t = now()) {
    const e = data(), r = recipes[id];
    if (!r || !canStart(e, r)) return false;
    e.stock[r.crop] -= 2;
    if (r.flower) G.S.flowers[r.flower]--;
    e.jobs[r.room] = { id, until: t + r.seconds * 1000 };
    save(true); return true;
  }
  function collect(room, t = now()) {
    const e = data(), job = e.jobs[room];
    if (!job || t < job.until) return false;
    delete e.jobs[room]; e.products[job.id] = count(e.products, job.id) + 1;
    save(true); return true;
  }
  function deliver(id) {
    const e = data(), recipe = recipes[id];
    if (!recipe || count(e.products, id) < 1) return false;
    e.products[id]--; e.delivered++; G.S.coins += recipe.reward;
    save(true); return true;
  }
  function drawSlime(x, y, size, t, moving) {
    const wave = Math.sin(t / (moving ? 95 : 280)), hop = moving ? Math.abs(wave) * size * .24 : 0;
    ctx.save(); ctx.translate(x, y - hop); ctx.scale(1 - wave * .06, 1 + wave * .09);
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
    const map = G.img['vil_map_' + G.mode];
    ctx.save();
    rrect(x, y, w, mapH, 28); ctx.clip();
    if (map) ctx.drawImage(map, x, y, w, mapH);
    else { ctx.fillStyle = '#91a76e'; ctx.fillRect(x, y, w, mapH); }
    ctx.fillStyle = 'rgba(23,54,35,.29)'; ctx.fillRect(x, y, w, mapH);
    ctx.restore();
    const edge = 30, gap = 20, cw = (w - edge * 2 - gap * (cols - 1)) / cols;
    const step = (mapH - h * .75) / (locations.length / cols);
    locations.forEach(([id, icon], i) => {
      const xx = x + edge + i % cols * (cw + gap), yy = y + h * .32 + Math.floor(i / cols) * step;
      act([xx, yy, cw, h * 1.1], icon + '  ' + pages[id], () => { active = id; });
    });
    text(status, x, y + mapH + h * .55, pad ? 29 : 34, '#3c6152');
    if (e.delivered > 0 && !e.firstGift) act([x, y + mapH + h * .9, w, h * .72], '첫 납품 선물 받기 · 다이아 3개', () => {
      if (e.firstGift || !e.delivered) return;
      e.firstGift = true; G.S.gems += 3; save(true);
    });
  }
  function spiritPage(e, y) {
    const x = left(), w = width(), h = row(), pad = G.mode === 'pad', advance = pad ? 125 : 240;
    e.spirits.forEach((s, i) => {
      const yy = y + i * advance, maxLevel = level(s) === 3, slots = G.S.beds.length;
      drawSlime(x + 35, yy + h * .35, 28, now(), false);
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
    const x = left(), w = width(), h = row(), gap = 14, cw = (w - 2 * gap) / 3;
    const list = Object.keys(crops).filter(id => crops[id].group === group);
    list.forEach((id, i) => {
      const c = crops[id], xx = x + i % 3 * (cw + gap), yy = y + Math.floor(i / 3) * h;
      act([xx, yy, cw, h * .80], `${c.icon} ${c.label}  ${count(e.seeds, id)}`, () => { selectedCrop[group] = id; }, false, selectedCrop[group] === id);
    });
    const id = selectedCrop[group], crop = crops[id];
    act([x, y + h * 2 + 5, w, h * .8], `${crop.label} 씨앗 구매 · ${crop.price} 골드`, () => buy(id), G.S.coins < crop.price);
    e.fields[group].forEach((cell, i) => {
      const xx = x + i % 3 * (cw + gap), yy = y + h * 3.4 + Math.floor(i / 3) * h * 1.38;
      const ready = cell && cell.until && now() >= cell.until;
      const label = !cell ? '＋ 심기' : !cell.until ? '물주기' : ready ? '수확' : format(cell.until);
      rrect(xx, yy, cw, h * 1.20, 28); ctx.fillStyle = '#e1d5aa'; ctx.fill();
      text(cell ? `${crops[cell.id].icon} ${crops[cell.id].label}` : '빈 화단', xx + cw / 2, yy + h * .30, size(), '#614e36', 'center');
      act([xx + 12, yy + h * .53, cw - 24, h * .56], label, () => farm(group, i, id), !cell ? !count(e.seeds, id) : !!(cell.until && !ready));
    });
    text(list.map(id => `${crops[id].label} ${count(e.stock, id)}`).join(' · '), x, y + h * 6.45, G.mode === 'pad' ? 26 : 31, '#42643e');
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
  G.screens.expansion = {
    onEnter(prev) {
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
      const backdrop = G.img['bg_garden_' + G.mode];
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
        for (const field of Object.values(e.fields)) for (const c of field) if (c && c.until) c.until -= delta;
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
  return { data, recruit, assign, gift, tick, buy, farm, make, collect, deliver, drawSlime };
})();
