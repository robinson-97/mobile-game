// Schermen, bediening en de spelloop.
'use strict';

const $ = id => document.getElementById(id), KEY = 'sakuramura-1';
const el = { hud: $('hud'), hint: $('hint'), dock: $('dock'), sheet: $('sheet'), modal: $('modal') };
const pic = (n, alt) => `<img class="ic" src="assets/icoon/${n}.webp" alt="${alt}">`;
const I = { c: pic('munt', 'munten'), w: pic('rol', 'wijsheid'), u: pic('bloem', 'eenheid') };
const scene = n => `<img src="assets/scene/${n}.webp" alt="">`;
const huis = id => `assets/gebouw/${id === 'poort' ? 'poort0' : id + (st.b[id].open && tierOf(st, id) === 3 && id !== 'schaduw' ? 2 : 1)}.webp`;
let st = null, B = null, mode = 'title', speed = 1, paused = false, aim = null, best = 0, evShown = false, sheetOf = null, tab = 'gebouwen', resume = null;
const ui = { sel: null, labels: false, can: {}, idle: [], volk: [], dirs: [] };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch {} }
function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && s.v === 1 && !s.over ? s : null; } catch { return null; } }
try { best = +localStorage.getItem(KEY + '-best') || 0; } catch {}
function keepBest(w) { if (w > best) { best = w; try { localStorage.setItem(KEY + '-best', w); } catch {} } }

const price = k => `<span class="price"><span class="${st.coins < k.c ? 'lack' : ''}">${I.c}${k.c}</span>${k.w ? `<span class="${st.wis < k.w ? 'lack' : ''}">${I.w}${k.w}</span>` : ''}</span>`;
let hintT = 0;
function hint(t, s = 0) { clearTimeout(hintT); el.hint.hidden = !t; el.hint.textContent = t || ''; if (s) hintT = setTimeout(() => el.hint.hidden = true, s * 1000); }

// ---------- Vaste balken ----------
function hud() {
  if (!st) return;
  const h = Math.round(st.heart * 100);
  el.hud.hidden = mode === 'title';
  el.hud.innerHTML = `<div class="res"><span>${I.c}${Math.round(st.coins + (B ? B.gain.coins : 0))}</span><span>${I.w}${Math.round(st.wis)}</span><span>${I.u}${Math.round(st.unity)}</span></div>
  <div class="hp"><span>Kasteel</span><span class="bar"><i style="width:${h}%;${h < 35 ? 'background:#ff6248' : ''}"></i></span><span>${h}%</span></div>
  <div class="side"><button class="rond" data-a="sound" aria-label="Geluid ${snd.on ? 'uit' : 'aan'}zetten"><svg class="i" viewBox="0 0 20 20"><path d="M2 7h4l5-4v14l-5-4H2z" fill="currentColor"/>${snd.on ? '<path d="M13.5 7a4 4 0 010 6M15.5 4.5a7.5 7.5 0 010 11" stroke="currentColor" stroke-width="1.7" fill="none"/>' : '<path d="M13 7l5 6M18 7l-5 6" stroke="currentColor" stroke-width="1.8"/>'}</svg></button></div>`;
}
const HOEK = ['noordwest', 'noordoost', 'zuidoost', 'zuidwest'];
const DIR = ['noordwesten', 'noordoosten', 'zuidoosten', 'zuidwesten'];
const join = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' en ' + a.at(-1) : a[0];
function dock() {
  el.dock.className = mode; el.dock.hidden = mode === 'title' || mode === 'end' || !!sheetOf;
  if (mode === 'prep') {
    const w = waveInfo(st), n = w.list.length + (w.boss ? 1 : 0), rc = repairCost(st);
    el.dock.innerHTML = `<button data-a="village">Dorp</button><button class="next" data-a="wave"><b>Golf ${st.wave}${w.boss ? ', eindbaas' : ''}</b><small>${n} uit ${w.dirs.length > 2 ? w.dirs.length + ' kanten' : w.dirs.map(d => HOEK[d]).join(' en ')}</small></button>${rc > 0 && st.heart < 0.995 ? `<button class="her" data-a="repair" aria-label="Herstel het kasteel" ${st.coins < rc ? 'disabled' : ''}>${pic('hamer', 'herstel')}${rc}</button>` : ''}<button class="go" data-a="fight">Start</button>`;
  } else if (mode === 'battle') {
    el.dock.innerHTML = `<div class="abs">${ABILITIES.filter(a => st.b[a.b].open).map(a => `<button class="ab" data-a="ab" data-id="${a.id}" title="${a.d}"><b><img src="assets/icoon/${a.id}.webp" alt=""><i></i></b><span>${a.s}</span></button>`).join('')}</div>
    <div class="ctl"><button class="rond" data-a="pause"></button><button class="rond" data-a="speed" aria-label="Tempo"></button><button class="rond" data-a="banner" aria-label="Haal banier weg">${pic('banier', '')}</button></div>`; tick();
  }
}
let lastHud = '';
function tick() {                                // lichte updates tijdens het gevecht
  if (mode !== 'battle' || !B) return;
  for (const b of el.dock.querySelectorAll('.ab')) { const id = b.dataset.id, c = B.cd[id], m = B.cdMax?.[id] || 1; b.classList.toggle('wait', c > 0); b.classList.toggle('aim', aim === id); b.firstElementChild.lastElementChild.style.setProperty('--p', c > 0 ? 1 - c / m : 1); b.children[1].textContent = c > 0 ? Math.ceil(c) + ' s' : ABILITIES.find(a => a.id === id).s; }
  const [x, y, z] = el.dock.querySelectorAll('.ctl button'); if (z) { z.hidden = !st.banner; if (y.textContent !== speed + '×') y.textContent = speed + '×'; if (x.dataset.p !== String(paused)) { x.dataset.p = paused; x.setAttribute('aria-label', paused ? 'Verder' : 'Pauze'); x.innerHTML = `<svg class="i" viewBox="0 0 20 20"><path fill="currentColor" d="${paused ? 'M5 3l12 7-12 7z' : 'M4 3h4v14H4zM12 3h4v14h-4z'}"/></svg>`; } }
  const k = [Math.round(B.gain.coins), Math.round(st.heart * 100), Math.round(st.unity), st.wis].join(); if (k !== lastHud) { lastHud = k; hud(); }
}

// ---------- Voorbereiding ----------
function refresh() {
  const S = stats(st);
  for (const id of BIDS) ui.can[id] = st.b[id].open ? [0, 1, 2].some(i => pendingFork(st, id, i) >= 0 || (st.b[id].t[i] < MAXL && canPay(st, cost(st, id, i, S)))) : canPay(st, { c: BUILDINGS[id].cost[0], w: BUILDINGS[id].cost[1] });
  const n = ['samoerai', 'samoerai', 'samoerai', 'samoerai', 'samoerai', 'samoerai', ...Array(Math.min(8, Math.floor(S.count))).fill('samoerai'), ...Array(S.yari).fill('yari'), ...Array(S.ronin).fill('ronin'), ...Array(S.hero).fill('hero'), ...Array(Math.min(6, S.militia)).fill('boer')];
  ui.idle = ui.idle.filter(u => u.type !== 'volk'); while (ui.idle.length > n.length) ui.idle.pop();
  n.forEach((type, i) => { if (ui.idle[i]) ui.idle[i].type = type; else { const a = i * 2.4; ui.idle[i] = { type, a, r: 12, x: 0, y: 0, ang: a, side: 0, hp: 1, max: 1, swing: 0, walk: 0, sp: 0.05 + (i % 4) * 0.018, dir: i % 2 ? 1 : -1, wijd: 0.93 + (i % 3) * 0.12 }; } ui.idle[i].r = type === 'hero' ? 16 : 12; });
  for (let i = 0; i < 6; i++) ui.idle.push(ui.volk[i] ||= { type: 'volk', f: i % 4, w: i % 4, s: 0.2 + i * 0.13, sp: 15 + i % 3 * 5, dir: i % 2 ? 1 : -1, r: 10, side: 0, hp: 1, max: 1, swing: 0, walk: 0, ang: 0, x: 0, y: 0 });
  ui.dirs = waveInfo(st).dirs;
}
function idleMove(dt) {
  for (const u of ui.idle) {
    const x = u.x, y = u.y;
    if (u.type === 'volk') { const w = WEG[u.w], L = w.S.at(-1) - w.gate - 190; if (u.s <= 0) u.dir = 1; if (u.s >= 1) u.dir = -1; u.s += u.dir * u.sp * dt / L; const p = opWeg(w, w.gate + 34 + clamp(u.s, 0, 1) * L); u.x = p.x + (u.f - 1.5) * 9; u.y = p.y + (u.f % 2) * 7; }
    else { u.a += dt * u.sp * u.dir; u.x = Math.cos(u.a) * 160 * u.wijd; u.y = Math.sin(u.a) * 114 * u.wijd; }
    u.walk += Math.hypot(u.x - x, u.y - y); if (u.x !== x || u.y !== y) u.ang = Math.atan2(u.y - y, u.x - x);
  }
}
function prep() {
  cam.vast = false;  mode = 'prep'; B = null; aim = null; st.banner = null; paused = false; parts.length = 0; ui.labels = true; refresh(); hud(); dock(); save();
  if (st.event) showEvent(st.event, false);
  else if (st.wave === 1) hint('Tik op een gebouw. Sleep om rond te kijken.');
  else hint('');
}
function ruimte() { const r = el.sheet.hidden ? null : el.sheet.getBoundingClientRect(); cam.rand = !r ? { t: 60, b: liggend() ? 30 : 75, r: 0 } : liggend() ? { t: 60, b: 40, r: cam.w - r.left } : { t: 60, b: cam.h - r.top + 30, r: 0 }; }
function closeSheet() { sheetOf = null; ui.sel = null; el.sheet.hidden = true; ruimte(); if (mode === 'prep') { refresh(); dock(); ui.labels = true; if (st.wave === 1 && BIDS.some(b => level(st, b))) hint('Klaar? Start de eerste golf'); } }
function openSheet(k) { sheetOf = k; ui.labels = false; ui.sel = BUILDINGS[k] ? k : null; el.sheet.hidden = false; el.dock.hidden = true; hint(''); drawSheet(true); ruimte(); if (BUILDINGS[k]) { const b = BUILDINGS[k], z = cam.s; liggend() ? camGa(b.x + cam.rand.r / 2 / z, b.y - 15, z) : camGa(b.x, b.y - 15 + (cam.rand.b - 70) / 2 / z, z); } }

function trackCard(id, i, S) {
  const t = BUILDINGS[id].tracks[i], b = st.b[id], L = b.t[i], pf = pendingFork(st, id, i), k = cost(st, id, i, S), ok = canPay(st, k);
  const pips = Array.from({ length: MAXL }, (_, n) => `<i class="${n < L ? 'on' : ''}"></i>${FORKS.includes(n + 1) ? `<i class="fk ${b.f[i][FORKS.indexOf(n + 1)] >= 0 ? 'on' : ''}"></i>` : ''}`).join('');
  const mul = m => Object.fromEntries(Object.entries(t[3]).map(([a, v]) => [a, v * m]));
  const chosen = b.f[i].map((c, j) => c >= 0 ? `<div class="tag"><b>${t[5 + j][c][0]}</b>: ${fxText(t[5 + j][c][2])}</div>` : '').join('');
  const later = [0, 1].filter(j => b.f[i][j] < 0 && j !== pf);
  const btn = pf >= 0 ? '' : L >= MAXL ? '<span class="buy no">Voltooid</span>' : `<button class="buy ${ok ? '' : 'no'}" data-a="up" data-i="${i}" aria-label="${t[1]} naar niveau ${L + 1}">Niveau ${L + 1}${price(k)}</button>`;
  return `<article class="tr"><div class="top"><div><h3>${t[1]}</h3><small>${t[2]}</small></div>${btn}</div><div class="pips" aria-label="Niveau ${L} van ${MAXL}">${pips}</div>
  ${pf >= 0 ? `<h3>Kies een richting. Dit is blijvend.</h3><div class="opts">${t[5 + pf].map((o, c) => `<button class="opt" data-a="fork" data-i="${i}" data-c="${c}">${o[0]}<small>${o[1]}</small><em>${fxText(o[2])}</em></button>`).join('')}</div>`
    : `<div class="fx">${L ? `<b>Nu:</b> ${fxText(mul(L))}<br>` : ''}${L < MAXL ? `<b>Per niveau:</b> ${fxText(t[3])}` : ''}</div>`}${chosen}
  ${later.length ? `<details ${openDet.has(id + i) ? 'open' : ''} data-d="${id + i}"><summary>Splitsing op niveau ${join(later.map(j => String(FORKS[j])))}</summary>${later.map(j => `<p><b>${FORKS[j]}: ${t[5 + j][0][0]}</b> (${fxText(t[5 + j][0][2])}) of <b>${t[5 + j][1][0]}</b> (${fxText(t[5 + j][1][2])})</p>`).join('')}</details>` : ''}</article>`;
}
const openDet = new Set();
el.sheet.addEventListener('toggle', e => { const d = e.target.dataset?.d; if (d) e.target.open ? openDet.add(d) : openDet.delete(d); }, true);
function linkRow(l) {
  const on = linkOn(st, l), q = ([b, i]) => `${BUILDINGS[b].tracks[i][1]} ${Math.min(LINK_LVL, st.b[b].t[i])}/${LINK_LVL}`;
  return `<div class="li ${on ? 'on' : ''}"><i class="st1"></i><span>${l[0]}<small>${l[1]}. ${fxText(l[4])}</small></span><small class="q">${on ? 'Actief' : q(l[2]) + '<br>' + q(l[3])}</small></div>`;
}
const wallet = () => `<span class="price"><span>${I.c}${Math.round(st.coins)}</span><span>${I.w}${Math.round(st.wis)}</span></span>`;
function drawSheet(top) {
  const keep = top ? 0 : el.sheet.querySelector('.body')?.scrollTop || 0, S = stats(st); let h;
  if (BUILDINGS[sheetOf]) {
    const id = sheetOf, b = BUILDINGS[id], A = ABILITIES.find(a => a.b === id);
    h = `<div class="hero"><img src="${huis(id)}" alt=""><div><h2>${b.n}</h2><p>${b.d}</p></div><button class="x" data-a="close" aria-label="Sluiten">×</button></div><div class="body">`;
    if (!st.b[id].open) {
      const k = { c: b.cost[0], w: b.cost[1] };
      h += `<button class="go" data-a="unlock" ${canPay(st, k) ? '' : 'disabled'} style="display:flex;justify-content:center;gap:12px;align-items:center;margin-top:14px;min-height:54px">Bouwen ${price(k)}</button><p class="fx" style="padding:12px 0 0">Je hebt nu ${wallet().replace('class="price"', 'class="price" style="display:inline-flex"')}. Dit gebouw brengt drie paden${A ? ` en een nieuw bevel: <b>${A.n}</b>. ${A.d}` : ''}.</p>` + b.tracks.map(t => `<article class="tr"><h3>${t[1]}</h3><small>${t[2]}</small><div class="fx"><b>Per niveau:</b> ${fxText(t[3])}</div></article>`).join('');
    } else {
      h += `<div class="sum1"><span>Je hebt</span>${wallet()}</div>` + b.tracks.map((_, i) => trackCard(id, i, S)).join('');
      const L = LINKS.filter(l => l[2][0] === id || l[3][0] === id); if (L.length) h += `<h3 class="sub">Verbanden met andere gebouwen</h3>` + L.map(linkRow).join('');
    }
    h += '</div>';
  } else if (sheetOf === 'dorp') {
    h = `<div class="head"><div><h2>Het dorp</h2><p>Eenheid ${Math.round(st.unity)}: krijgers doen ${Math.round((unityMul(st.unity, S.unityPow) - 1) * 100) >= 0 ? '+' : ''}${Math.round((unityMul(st.unity, S.unityPow) - 1) * 100)}% schade</p></div><button class="x" data-a="close" aria-label="Sluiten">×</button></div>
    <div class="tabs">${[['gebouwen', 'Gebouwen'], ['verbanden', 'Verbanden'], ['krachten', 'Krachten']].map(t => `<button data-a="tab" data-t="${t[0]}" class="${tab === t[0] ? 'on' : ''}">${t[1]}</button>`).join('')}</div><div class="body">`;
    if (tab === 'gebouwen') h += BIDS.map(id => { const b = BUILDINGS[id], o = st.b[id].open; return `<button class="li" data-a="goto" data-id="${id}"><img class="th" src="${huis(id)}" alt=""><span>${b.n}<small>${o ? b.tracks.map((t, i) => `${t[1]} ${st.b[id].t[i]}`).join(', ') : 'Nog niet gebouwd'}</small></span>${o ? `<b class="nr">${level(st, id)}</b>` : price({ c: b.cost[0], w: b.cost[1] })}</button>`; }).join('');
    if (tab === 'verbanden') h += `<p class="fx">Twee paden op niveau ${LINK_LVL} vormen samen een verband.</p>` + LINKS.slice().sort((a, b) => linkOn(st, b) - linkOn(st, a)).map(linkRow).join('');
    if (tab === 'krachten') { const L = Object.keys(STAT).filter(k => Math.abs(S[k]) > 0.001); h += `<p class="fx">Eenheid boven 75 brengt twee boeren op de been. Onder 25 lopen er twee samoerai weg.</p><div>${L.map(k => `<div class="st"><span>${STAT[k][0][0].toUpperCase() + STAT[k][0].slice(1)}</span><b>${S[k] > 0 ? '+' : '−'}${nf(Math.abs(S[k]))}${STAT[k][1]}</b></div>`).join('') || '<p class="fx">Nog geen upgrades.</p>'}</div>${st.temps.length ? '<h3 class="sub">Tijdelijk</h3>' + st.temps.map(t => `<div class="st"><span>${fxText(t[1])}</span><b>${t[0]} ${t[0] > 1 ? 'golven' : 'golf'}</b></div>`).join('') : ''}`; }
    h += '</div>';
  } else {
    const w = waveInfo(st), n = {}; w.list.forEach(k => n[k] = (n[k] || 0) + 1); if (w.boss) n[w.boss] = 1;
    h = `<div class="head"><div><h2>Golf ${st.wave}</h2><p>Ze komen uit het ${join(w.dirs.map(d => DIR[d]))}</p></div><button class="x" data-a="close" aria-label="Sluiten">×</button></div><div class="body">${w.weather ? `<div class="tag"><b>${WEATHER[w.weather].n}</b>: ${WEATHER[w.weather].d}. ${fxText(WEATHER[w.weather].fx)}</div>` : ''}${Object.keys(n).sort((a, b) => ENEMIES[b].hp - ENEMIES[a].hp).map(k => `<div class="li"><i class="un" style="background-image:url(assets/eenheid/${k}.webp);background-size:363px 72px;background-position:-16px -15px"></i><span>${n[k] > 1 ? n[k] + '× ' : ''}${ENEMIES[k].n}<small>${ENEMIES[k].d}</small></span><small>${Math.round(ENEMIES[k].hp * hpScale(st.wave))} levens${ENEMIES[k].arm ? `<br>${ENEMIES[k].arm}% pantser` : ''}</small></div>`).join('')}</div>`;
  }
  el.sheet.innerHTML = h; el.sheet.querySelector('.body').scrollTop = keep;
}

// ---------- Vensters ----------
function modal(html, cls = '') { el.modal.className = cls; el.modal.innerHTML = html; el.modal.hidden = false; el.modal.scrollTop = 0; el.modal.tabIndex = -1; el.modal.focus({ preventScroll: true }); }
const closeModal = () => { el.modal.hidden = true; el.modal.innerHTML = ''; };
const card = (k, inner) => `<div class="card dak">${scene(k)}<div class="in">${inner}</div></div>`;
const chips = P => P.length ? `<div class="res2">${P.map(p => `<span class="${p[0] < 0 ? 'neg' : ''}">${p[2] ? p[1] : (p[0] > 0 ? '+' : '−') + Math.abs(p[0]) + ' ' + p[1]}</span>`).join('')}</div>` : '';
function showEvent(id, battle) {
  const e = EVENTS.find(x => x.id === id), S = stats(st); paused = battle ? true : paused; hint('');
  modal(card(id, `<h2>${e.t}</h2><p>${e.x}</p>${e.o.map((o, i) => { const c = o.c ? evCoins(st, o.c) : 0; return `<button class="ch" data-a="choose" data-id="${id}" data-i="${i}" data-b="${battle ? 1 : ''}" ${c > st.coins ? 'disabled' : ''}><span>${o.t}${c ? ` (${c} munten)` : ''}</span><small>${o.p ? `<b>${chance(st, o.p, S)}%</b> kans` : 'Zeker'}</small></button>`; }).join('')}`)); sfx('open');
}
function choose(id, i, battle) {
  const r = resolveEvent(st, id, i, battle ? B : null); if (!r) return; st.event = null; if (!battle) { refresh(); save(); } hud(); sfx(r.good ? 'good' : 'bad');
  const risky = EVENTS.find(e => e.id === id).o[i].p;
  modal(card(id, `<h2>${!risky ? 'Je besluit staat' : r.good ? 'Het pakt goed uit' : 'Het pakt slecht uit'}</h2><p>${r.text}</p>${chips(r.parts)}<button class="go" data-a="${battle ? 'resume' : 'done'}">Verder</button>`));
}
function waveEnd() {
  const d = B.done; keepBest(d.wave);
  if (!d.win) {
    mode = 'end'; dock(); sfx('lose'); hint(''); try { localStorage.removeItem(KEY); } catch {}
    const top = BIDS.slice().sort((a, b) => level(st, b) - level(st, a))[0];
    return modal(card('verlies', `<h2>Het kasteel is gevallen</h2><p>Je hield stand tot golf ${d.wave}. Je beste golf is ${best}.</p><div class="sum"><div><b>${st.kills}</b>verslagen</div><div><b>${LINKS.filter(l => linkOn(st, l)).length}</b>verbanden</div><div><b>${level(st, top)}</b>${BUILDINGS[top].n}</div></div><button class="go" data-a="new">Bouw het dorp opnieuw</button>`));
  }
  sfx('win'); const s = v => (v >= 0 ? '+' : '−') + Math.abs(Math.round(v)), fin = d.wave === FINAL;
  save();
  modal(card(d.boss || 'winst', `<h2>${fin ? 'De Zwarte Shogun is verslagen' : d.boss ? ENEMIES[d.boss].n + ' is verslagen' : `Golf ${d.wave} afgeslagen`}</h2><p>${fin ? 'Het dorp is gered. Wie wil, vecht door in de eindeloze nacht.' : d.clean ? 'Het kasteel is niet geraakt. Het dorp is trots.' : 'Het kasteel heeft klappen gehad.'}${d.lost ? ` ${d.lost} ${d.lost > 1 ? 'krijgers vielen' : 'krijger viel'}, maar ${d.lost > 1 ? 'zijn' : 'is'} op tijd terug.` : ''}</p>
  <div class="sum"><div><img src="assets/icoon/munt.webp" alt=""><b>${s(d.base + d.kc)}</b>munten</div><div><img src="assets/icoon/rol.webp" alt=""><b>${s(d.wis)}</b>wijsheid</div><div><img src="assets/icoon/bloem.webp" alt=""><b>${s(d.du)}</b>eenheid</div></div><button class="go" data-a="after">${fin ? 'Vecht door' : 'Versterk het dorp'}</button>`));
}
function title() {
  mode = 'title'; resume = load(); st = resume || newState(); refresh(); ui.labels = false; el.hud.hidden = el.dock.hidden = true;
  camGa(camMidden(), 40, camBegin()); modal(`<div class="ttl"><div class="bord dak"><img src="assets/icoon/lampion.webp" alt=""><img src="assets/icoon/lampion.webp" alt=""><h1>Sakuramura</h1><p>Dertig golven. Tien gebouwen. Eén dorp dat op jou rekent.</p></div><div class="acts">${resume ? `<button class="go" data-a="continue">Verder met golf ${resume.wave}</button><button class="alt" data-a="new">Nieuw dorp</button>` : '<button class="go" data-a="new">Verdedig het dorp</button>'}${best ? `<p>Beste golf: ${best}</p>` : ''}</div></div>`, 'title');
}

// ---------- Acties ----------
function setAim(id) { aim = aim === id ? null : id; hint(aim ? 'Tik op de plek voor ' + ABILITIES.find(a => a.id === id).n : ''); }
const ACT = {
  sound() { snd.on = !snd.on; try { localStorage.setItem('sakuramura-geluid', snd.on ? 'aan' : 'uit'); } catch {} wake(); hud(); },
  new() { closeModal(); st = newState(); ui.idle.length = 0; prep(); }, continue() { closeModal(); prep(); },
  village() { openSheet('dorp'); }, wave() { openSheet('golf'); }, close: closeSheet, tab(d) { tab = d.t; drawSheet(true); }, goto(d) { openSheet(d.id); },
  repair() { if (repair(st)) { sfx('buy'); save(); refresh(); hud(); dock(); } },
  up(d) { if (upgrade(st, sheetOf, +d.i)) { sfx(pendingFork(st, sheetOf, +d.i) >= 0 ? 'open' : 'buy'); changed(); } else sfx('no'); },
  fork(d) { if (chooseFork(st, sheetOf, +d.i, +d.c)) { sfx('fork'); changed(); } },
  unlock() { if (unlock(st, sheetOf)) { sfx('open'); changed(); } },
  fight() { closeSheet(); save(); camGa(camMidden(), 30, camBegin()); B = new Battle(st); mode = 'battle'; ui.labels = false; evShown = false; paused = false; aim = null; lastHud = ''; parts.length = 0; sfx('start'); hud(); dock(); hint(st.wave === 1 ? 'Tik op de kaart: je krijgers verzamelen bij je banier' : `Golf ${st.wave}`, st.wave === 1 ? 7 : 2); },
  ab(d) { const a = ABILITIES.find(x => x.id === d.id); if (B.cd[a.id] > 0) return sfx('no'); if (a.aim) setAim(a.id); else B.ability(a.id); tick(); },
  banner() { st.banner = null; tick(); }, speed() { speed = speed % 3 + 1; tick(); }, pause() { paused = !paused; tick(); hint(paused ? 'Pauze' : ''); },
  choose(d) { choose(d.id, +d.i, !!d.b); }, resume() { closeModal(); paused = false; tick(); }, done() { closeModal(); prep(); }, after() { closeModal(); prep(); },
};
function changed() { save(); refresh(); hud(); drawSheet(); }
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; wake(); if (!['up', 'fork', 'unlock', 'fight', 'choose'].includes(b.dataset.a)) sfx('tap'); ACT[b.dataset.a]?.(b.dataset); });
const vinger = new Map(); let sleep = null, knijp = 0;
function tik(e) {
  const p = toWorld(e.clientX, e.clientY);
  if (mode === 'battle' && !paused) {
    if (aim) { B.ability(aim, p.x, p.y); aim = null; hint(''); } else { st.banner = { x: clamp(p.x, MAP.l + 20, MAP.l + MAP.w - 20), y: clamp(p.y, -350, 560) }; omheen(st.banner); sfx('tap'); } return tick();
  }
  if (mode !== 'prep') return;
  let id = null, bd = 1; for (const k of BIDS) { if (k === 'poort') continue; const [x, y, w] = DORP.huis[k], d = Math.hypot((x - p.x) / (w * 0.5), (y - w * 0.14 - p.y) / (w * 0.5)); if (d < bd) { bd = d; id = k; } } if (!id && GATES.some(g => dist(g, p) < 75)) id = 'poort';
  if (id) { sfx('tap'); openSheet(id); } else if (sheetOf) closeSheet();
}
cv.addEventListener('pointerdown', e => { wake(); if (e.isPrimary) vinger.clear(); try { cv.setPointerCapture(e.pointerId); } catch {} vinger.set(e.pointerId, e); cam.vast = true; cam.vx = cam.vy = 0; knijp = 0; sleep = vinger.size === 1 ? { x: e.clientX, y: e.clientY, los: false, t: e.timeStamp } : { ...sleep, los: true }; });
cv.addEventListener('pointermove', e => {
  const v = vinger.get(e.pointerId); if (!v || !sleep) return; const dx = e.clientX - v.clientX, dy = e.clientY - v.clientY, dt = Math.max(8, e.timeStamp - v.timeStamp) / 1000;
  if (vinger.size > 1) {
    vinger.set(e.pointerId, e); const [a, b] = [...vinger.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), mx = (a.clientX + b.clientX) / 2, my = (a.clientY + b.clientY) / 2; if (knijp) { cam.to = null; zoom(d / knijp.d, mx, my); cam.x -= (mx - knijp.mx) / cam.s; cam.y -= (my - knijp.my) / cam.s; klem(); } knijp = { d, mx, my }; return;
  }
  if (!sleep.los && Math.hypot(e.clientX - sleep.x, e.clientY - sleep.y) < 9) return;
  if (!sleep.los) { sleep.los = true; vinger.set(e.pointerId, e); return; }
  vinger.set(e.pointerId, e); sleep.laatst = e.timeStamp; cam.to = null; cam.x -= dx / cam.s; cam.y -= dy / cam.s; cam.vx = cam.vx * 0.6 + dx / cam.s / dt * 0.4; cam.vy = cam.vy * 0.6 + dy / cam.s / dt * 0.4; klem();
});
function los(e) { if (!vinger.delete(e.pointerId)) return; if (vinger.size) { knijp = 0; return; } cam.vast = false; if (e.timeStamp - (sleep?.laatst || 0) > 90) cam.vx = cam.vy = 0; if (e.type === 'pointerup' && sleep && !sleep.los) tik(e); sleep = null; }
cv.addEventListener('pointerup', los); cv.addEventListener('pointercancel', los);
function zoom(f, px, py) { const a = toWorld(px, py); cam.s = clamp(cam.s * f, cam.min, Math.max(2.4, cam.min * 2)); const b = toWorld(px, py); cam.x += a.x - b.x; cam.y += a.y - b.y; klem(); }
cv.addEventListener('wheel', e => { e.preventDefault(); cam.to = null; cam.vx = cam.vy = 0; if (e.ctrlKey || e.metaKey) return zoom(Math.exp(-e.deltaY * 0.008), e.clientX, e.clientY); const m = e.deltaMode ? 30 : 1; cam.x += (e.shiftKey ? e.deltaY : e.deltaX) * m / cam.s; cam.y += (e.shiftKey ? 0 : e.deltaY) * m / cam.s; klem(); }, { passive: false });
addEventListener('keydown', e => { if (e.key === 'Escape' && sheetOf) closeSheet(); const p = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (p && el.modal.hidden) { cam.to = null; cam.x += p[0] * 45 / cam.s; cam.y += p[1] * 45 / cam.s; klem(); } if (e.key === '+' || e.key === '=') zoom(1.15, cam.w / 2, cam.h / 2); if (e.key === '-') zoom(1 / 1.15, cam.w / 2, cam.h / 2); });
addEventListener('resize', () => { resize(); ruimte(); klem(); }); 
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'battle' && el.modal.hidden) { paused = true; tick(); hint('Pauze'); } });

let last = 0, acc = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
  if (B && mode === 'battle' && !paused && !B.done) {
    acc += dt * speed; const h = 1 / 60; let n = 0; while (acc >= h && n++ < 12 && !B.done) { B.step(h); acc -= h; } if (acc > h * 4) acc = 0;
    if (!evShown && B.t > B.eventAt && B.foes.length && !B.done) { evShown = true; aim = null; showEvent(pickEvent(st, 'battle'), true); }
    tick(); if (B.done) { const c = B; hud(); hint(''); setTimeout(() => { if (B === c) waveEnd(); }, 700); }
  } else if (!B) idleMove(dt);
  render(st, B, paused ? 0 : dt, now, ui);
}
// Beelden laden, dan pas het spel tonen
function boot() {
  resize(); modal('<img src="assets/kaart.webp" alt=""><div class="ttl"><div class="bord dak"><h1>Sakuramura</h1><p>Het dorp wordt klaargezet</p></div><div class="acts"><div class="load"><i id="lb"></i></div></div></div>', 'title');
  loadAll(p => { const b = $('lb'); if (b) b.style.width = p * 100 + '%'; }).then(() => {
    title(); document.fonts?.load('600 13px Fredoka'); last = performance.now(); requestAnimationFrame(frame);
    const later = ['winst', ...EVENTS.map(e => e.id), 'verlies']; const next = () => { const n = later.shift(); if (n) { const i = new Image(); i.onload = i.onerror = next; i.src = `assets/scene/${n}.webp`; } }; next();
  });
}
boot();
