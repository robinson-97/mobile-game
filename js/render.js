// Tekent het dorp met de beelden uit assets/ (uitgesneden door art/maak.py).
'use strict';

const cv = document.getElementById('map'), cx = cv.getContext('2d', { alpha: false });
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const parts = [], TAU = Math.PI * 2;
const FONT = 'Fredoka,system-ui,sans-serif';
const U = 1 / KAART.s, MAP = { l: -KAART.x * U, t: -KAART.y * U, w: KAART.w * U, h: KAART.h * U }, ZIJ = 420 * U;
const liggend = () => innerWidth > innerHeight;
const ruis = i => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };

// ---------- Beelden ----------
const IMG = {};
// lengte van elke figuur in speleenheden
const LANG = { samoerai: 60, yari: 60, ronin: 60, hero: 74, boer: 55, shinobi: 55, bandiet: 58, wolf: 44, schutter: 58, schild: 62, sloper: 66, kage: 55, trom: 58, oni: 90, baas1: 102, baas2: 122, baas3: 106, baas4: 128, baas5: 124, volk: 52 };
const FILES = [['kaart', 'kaart'], ['zijl', 'zij-l'], ['zijr', 'zij-r'], ...['bouwplaats', 'boom', 'poort0', 'poort1', 'poort2', 'schaduw1', ...BIDS.filter(b => b !== 'poort' && b !== 'schaduw').flatMap(b => [b + 1, b + 2])].map(n => [n, 'gebouw/' + n]), ...Object.keys(LANG).map(n => [n, 'eenheid/' + n]), ...['vlot', 'lantaarn', 'banier', 'munt', 'rol'].map(n => [n, 'icoon/' + n])];
function loadAll(onStep) {
  let n = 0; return Promise.all(FILES.map(([k, f]) => new Promise(r => { const i = new Image(); i.onload = i.onerror = () => { onStep(++n / FILES.length); r(); }; i.src = `assets/${f}.webp`; IMG[k] = i; })));
}
const ok = i => i && i.complete && i.naturalWidth;

// ---------- Camera: slepen, knijpen, scrollen ----------
const cam = { s: 0.75, x: 0, y: 0, w: 0, h: 0, dpr: 1, shake: 0, min: 0.5, vx: 0, vy: 0, to: null, rand: { t: 60, b: 90, r: 0 } };
function resize() {
  const H = innerHeight, W = innerWidth, anders = !cam.w || (cam.w > cam.h) !== (W > H); cam.dpr = Math.min(2.5, devicePixelRatio || 1); cam.w = W; cam.h = H; cv.width = Math.round(W * cam.dpr); cv.height = Math.round(H * cam.dpr);
  cam.min = Math.max(W / (MAP.w + ZIJ * 2), H / (liggend() ? 900 : 1290)); cam.to = null; if (anders) { cam.s = camBegin(); cam.x = camMidden(); cam.y = 20; } klem();
}
const camBegin = () => liggend() ? Math.max(cam.min * 1.25, cam.h / 640) : Math.max(cam.min, cam.w / 480, cam.h / 1010);
const camMidden = () => 0;
function klem() { cam.s = clamp(cam.s, cam.min, Math.max(2.4, cam.min * 2)); const a = cam.w / 2 / cam.s, b = cam.h / 2 / cam.s; const o = cam.rand, q = 1 / cam.s, e = ZIJ * (liggend() ? 0.8 : 0.2), l = MAP.l - e + a, r = MAP.l + MAP.w + e - a + o.r * q; cam.x = l > r ? (l + r) / 2 : clamp(cam.x, l, r); cam.y = clamp(cam.y, MAP.t + b - o.t * q, MAP.t + MAP.h - b + o.b * q); }
function camGa(x, y, s = cam.s) { cam.to = { x, y, s }; cam.vx = cam.vy = 0; }
function camStap(dt) {
  if (cam.to) { const k = calm ? 1 : 1 - Math.exp(-dt * 7), o = cam.to; cam.x += (o.x - cam.x) * k; cam.y += (o.y - cam.y) * k; cam.s += (o.s - cam.s) * k; if (Math.hypot(o.x - cam.x, o.y - cam.y) < 0.6 && Math.abs(o.s - cam.s) < 0.004) cam.to = null; }
  else if (!cam.vast) { cam.x -= cam.vx * dt; cam.y -= cam.vy * dt; const k = Math.exp(-dt * 6); cam.vx *= k; cam.vy *= k; }
  klem();
}
const toWorld = (px, py) => { const r = cv.getBoundingClientRect(); return { x: (px - r.left - cam.w / 2) / cam.s + cam.x, y: (py - cam.h / 2) / cam.s + cam.y }; };
const toScreen = p => ({ x: (p.x - cam.x) * cam.s + cam.w / 2, y: (p.y - cam.y) * cam.s + cam.h / 2 });

const disc = (c, x, y, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const oval = (c, x, y, a, b, f, rot = 0) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, a, b, rot, 0, TAU); c.fill(); };
const ring = (c, x, y, r, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.ellipse(x, y, r, r * 0.62, 0, 0, TAU); c.stroke(); };
// Zachte lichtvlekken, vooraf gemaakt, voor vuur, rook en gloed
const soft = (r, g, b) => { const k = document.createElement('canvas'); k.width = k.height = 64; const c = k.getContext('2d'), q = c.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, `rgba(${r},${g},${b},1)`); q.addColorStop(0.4, `rgba(${r},${g},${b},.45)`); q.addColorStop(1, `rgba(${r},${g},${b},0)`); c.fillStyle = q; c.fillRect(0, 0, 64, 64); return k; };
const GLOW = { diep: soft(18, 8, 42), fire: soft(255, 140, 40), lamp: soft(255, 176, 74), hot: soft(255, 230, 160), smoke: soft(96, 84, 128), dust: soft(178, 150, 170), white: soft(255, 255, 255), green: soft(130, 240, 170), blue: soft(150, 200, 255), tox: soft(140, 220, 70), dark: soft(46, 30, 82), mist: soft(140, 126, 206), paars: soft(176, 108, 255) };
function glow(c, k, x, y, r, a = 1, add) { c.globalAlpha = clamp(a, 0, 1); if (add) c.globalCompositeOperation = 'lighter'; c.drawImage(GLOW[k], x - r, y - r, r * 2, r * 2); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
function bar(c, x, y, w, k, col, h = 5) { c.fillStyle = 'rgba(22,12,44,.85)'; c.beginPath(); c.roundRect(x - w / 2 - 1.2, y - 1.2, w + 2.4, h + 2.4, h); c.fill(); if (k > 0.01) { c.fillStyle = col; c.beginPath(); c.roundRect(x - w / 2, y, w * clamp(k, 0, 1), h, h / 2); c.fill(); } }

// ---------- Gebouwen ----------
const tierOf = (st, b) => { const n = level(st, b); return n >= 14 ? 3 : n >= 8 ? 2 : n >= 4 ? 1 : 0; };
const bronMaat = { toren: 500 };
function drawBuilding(c, st, id, t) {
  const [x, y, w] = DORP.huis[id], open = st.b[id].open, T = open ? tierOf(st, id) : 0, n = !open ? 'bouwplaats' : id + (T === 3 && id !== 'schaduw' ? 2 : 1), im = IMG[n], f = w / (bronMaat[id] || 735), [sw, sh] = MAAT[n], voet = y + w * 0.315, i = BIDS.indexOf(id);
  c.save(); c.translate(x - w * 0.03, y + w * 0.09); c.scale(1, 0.56); glow(c, 'diep', 0, 0, w * 0.68, 0.85); c.restore();
  if (ok(im)) c.drawImage(im, x - sw * f / 2, voet - sh * f, sw * f, sh * f);
  if (!open) return;
  const fl = 0.13 + 0.03 * Math.sin(t * 2.1 + i) + 0.02 * Math.sin(t * 9.7 + i * 3); glow(c, id === 'schaduw' ? 'paars' : 'lamp', x, y - w * 0.12, w * 0.62, fl, 1);
  if (T >= 1) for (const k of [-1, 1]) { const lx = x + k * w * 0.37, ly = y + w * 0.17; if (ok(IMG.lantaarn)) c.drawImage(IMG.lantaarn, lx - 9, ly - 33, 18, 33); glow(c, 'lamp', lx, ly - 19, 24, 0.42 + 0.08 * Math.sin(t * 7 + k + i), 1); }
  if (T >= 2) for (const k of [-1, 1]) vlag(c, x + k * w * 0.24, y + w * 0.255, 46, t + i + k);
  if (id === 'onsen') for (let q = 0; q < 5; q++) { const k = (t * 0.2 + q / 5) % 1; glow(c, 'white', x - w * 0.17 + Math.sin(q * 2 + t) * 8, y + w * 0.02 - k * 58, 12 + k * 24, (1 - k) * 0.3 * Math.min(1, k * 5)); }
  if (id === 'smederij') { glow(c, 'fire', x - w * 0.06, y - w * 0.05, w * 0.2, 0.42 + Math.sin(t * 9) * 0.12, 1); for (let q = 0; q < 5; q++) { const k = (t * 0.17 + q / 5) % 1; glow(c, 'smoke', x + w * 0.27 + k * 24, voet - sh * f + 4 - k * 60, 9 + k * 24, (1 - k) * 0.5 * Math.min(1, k * 5)); } }
  if (id === 'eethuis') for (let q = 0; q < 3; q++) { const k = (t * 0.14 + q / 3) % 1; glow(c, 'smoke', x + w * 0.2 + k * 16, y - w * 0.42 - k * 44, 7 + k * 17, (1 - k) * 0.34 * Math.min(1, k * 5)); }
}
function vlag(c, x, y, h, t) {
  c.strokeStyle = '#4a2c22'; c.lineWidth = 2.2; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - h); c.stroke(); disc(c, x, y - h, 2.3, '#f0b93a'); const q = Math.sin(t * 2.6) * 2.4, w = h * 0.36;
  const g = c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, '#a82035'); g.addColorStop(0.5, '#de4148'); g.addColorStop(1, '#9c1d34'); c.fillStyle = g; c.beginPath(); c.moveTo(x + 1, y - h + 3); c.quadraticCurveTo(x + w / 2, y - h + 3 + q, x + w, y - h + 4); c.lineTo(x + w + q * 0.5, y - h * 0.36); c.quadraticCurveTo(x + w / 2, y - h * 0.36 + 3 - q, x + 1, y - h * 0.34); c.fill(); disc(c, x + w / 2, y - h * 0.68, w * 0.24, '#ffe9c4');
}
const SPIEGEL = [1, 0, 1, 0], GW = [128, 128, 158, 158];
function drawGate(c, g, i, s, lvl, bt, t) {
  const im = IMG['poort' + s], [sw, sh] = MAAT['poort' + s], w = GW[i], f = w / 740, m = SPIEGEL[i] ? -1 : 1;
  c.save(); c.translate(g.x, g.y); c.scale(m, 1); if (ok(im)) c.drawImage(im, -sw * f / 2, w * 0.25 - sh * f, sw * f, sh * f); c.restore();
  if (s < 2) { for (const [a, b] of [[-0.33, -0.2], [0.09, -0.06]]) glow(c, 'lamp', g.x + a * w * m, g.y + b * w, 26, 0.45 + 0.08 * Math.sin(t * 6 + a * 9 + i), 1); if (lvl >= 6) vlag(c, g.x - 0.44 * w * m, g.y + 0.06 * w, 50, t + i); if (lvl >= 12) vlag(c, g.x + 0.36 * w * m, g.y + 0.27 * w, 50, t + i + 2); }
  if (bt && bt.hp > 0 && bt.hp < bt.max) bar(c, g.x, g.y - w * 0.62, 62, bt.hp / bt.max, '#ffc45c', 5);
}
// rustige bloesemtuinen op de vrije pleinen
const TUIN = DORP.tuin.map(([x, y, w], i) => [[-0.19, -0.08, 0.48], [0.2, 0.0, 0.4], [-0.03, 0.17, 0.34]].map(([a, b, s], j) => ({ x: x + a * w * (i % 2 ? -1 : 1), y: y + b * w, s: s * w, j })));

// ---------- Figuren ----------
function drawUnit(c, u, t) {
  const im = IMG[u.type], h = LANG[u.type], foe = u.side, f = h / 185, vaart = (u.walk || 0) !== u.lw; if (vaart) { u.lw = u.walk; u.mt = t; } u.born ??= t;
  const loop = t - (u.mt ?? -9) < 0.12, ca = Math.cos(u.ang), sa = Math.sin(u.ang); if (Math.abs(ca) > 0.18) u.m = ca < 0 ? -1 : 1; if (Math.abs(sa) > 0.14) u.rug = sa < 0 ? 1 : 0;
  const m = u.m || 1, volk = u.type === 'volk', slag = u.swing > 0, fr = volk ? u.f : (u.rug ? 2 : 0) + (slag ? 1 : 0), ph = (u.walk || 0) / (h * 0.17), boot = foe && opWater(u);
  const a0 = foe ? clamp((t - u.born) / 0.9, 0, 1) : 1, lunge = slag ? Math.sin(clamp(1 - u.swing / 0.25, 0, 1) * Math.PI) * 7 : 0; let y = u.y + 4, x = u.x + ca * lunge; y += sa * lunge * 0.6;
  c.globalAlpha = a0;
  if (boot) { const w = h * 1.75, q = Math.sin(t * 2.2 + u.born) * 1.6; oval(c, u.x, y + 6, w * 0.5, w * 0.2, 'rgba(14,20,58,.4)'); if (ok(IMG.vlot)) c.drawImage(IMG.vlot, u.x - w / 2, y - w * 0.66 + q, w, w * IMG.vlot.naturalHeight / IMG.vlot.naturalWidth); y += q - h * 0.1; }
  else { oval(c, u.x, y, u.r * 1.15, u.r * 0.55, 'rgba(18,8,40,.42)'); if (!volk) { c.strokeStyle = foe ? 'rgba(255,96,72,.75)' : 'rgba(140,226,255,.7)'; c.lineWidth = u.boss ? 2.4 : 1.3; c.beginPath(); c.ellipse(u.x, y, u.r * 1.15, u.r * 0.55, 0, 0, TAU); c.stroke(); } }
  if (u.boss) glow(c, 'fire', u.x, y, u.r * 2.7, (0.36 + Math.sin(t * 4) * 0.08) * a0, 1);
  if (u.sh > 0) { c.globalAlpha = 0.4 + 0.6 * Math.min(1, u.sh / (u.max * 0.25)); ring(c, u.x, y, u.r * 1.15 + 4, '#ffd66e', 2); c.globalAlpha = 1; }
  if (ok(im)) {
    const hop = loop && !boot ? Math.abs(Math.sin(ph)) * h * 0.075 : 0, rot = loop && !boot ? Math.sin(ph) * 0.055 : 0, ad = loop ? 0 : Math.sin(t * 2.6 + (u.born * 7 + (u.hx || 0)) % 6) * 0.014;
    const put = () => { c.save(); c.translate(x, y - hop); c.rotate(rot); c.scale(m * f * (1 - ad), f * (1 + ad)); c.drawImage(im, fr * 340, 0, 340, 270, -160, -250, 340, 270); c.restore(); };
    c.globalAlpha = a0; put(); if (u.flash > 0) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.28; put(); c.globalCompositeOperation = 'source-over'; } c.globalAlpha = 1;
  }
  const top = y - h * 1.08;
  if (volk && u.f === 2) glow(c, 'lamp', x + m * 9, y - 12, 22, 0.5 + 0.08 * Math.sin(t * 6), 1);
  if (u.burnT > 0) { glow(c, 'fire', u.x + Math.sin(t * 17 + u.x) * 5, y - h * 0.35, h * 0.42, 0.85, 1); glow(c, 'hot', u.x, y - h * 0.25, h * 0.2, 0.9, 1); }
  if (u.poiT > 0) glow(c, 'tox', u.x, y - h * 0.35, h * 0.42, 0.45);
  if (u.stun > 0.05) for (let i = 0; i < 3; i++) glow(c, 'hot', u.x + Math.cos(t * 6 + i * 2.1) * 13, top + 6 + Math.sin(t * 6 + i * 2.1) * 5, 6);
  if (u.hp < u.max && u.hp > 0) bar(c, u.x, top - (u.boss ? 8 : 0), u.boss ? 78 : 27, u.hp / u.max, foe ? '#ff6248' : '#69dca4', u.boss ? 7 : 3.6);
}

// ---------- Effecten ----------
function dots(x, y, n, k, v, r, d) { for (let i = 0; i < n && parts.length < 460; i++) { const a = Math.random() * TAU, q = v * (0.3 + Math.random()); parts.push({ type: 'dot', x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q * 0.8 - v * 0.3, t: 0, d: d * (0.6 + Math.random() * 0.6), k, r: r * (0.6 + Math.random() * 0.7) }); } }
function takeFx(B) {
  for (const e of B.out) {
    const p = { ...e, t: 0, d: 0.45 }; if (e.type === 'num' || e.type === 'coin') p.d = 0.85; if (e.type === 'slash') p.d = 0.2; if (e.type === 'bolt') p.d = 0.35; if (e.type === 'blast') { p.d = 0.55; dots(e.x, e.y, Math.min(18, e.v / 8), 'fire', e.v * 1.2, 15, 0.5); dots(e.x, e.y, Math.min(12, e.v / 12), 'smoke', e.v * 0.8, 24, 0.9); }
    if (e.type === 'die') { dots(e.x, e.y, 6, 'dust', 60, 17, 0.7); continue; } if (e.type === 'smoke') { dots(e.x, e.y, 22, 'dark', 130, 38, 1); continue; } if (e.type === 'gatefall') dots(e.x, e.y, 20, 'dust', 120, 30, 1); if (e.type === 'wood') dots(e.x + (Math.random() - 0.5) * 40, e.y, 2, 'dust', 40, 9, 0.4);
    if (e.type === 'blast' || e.type === 'gatefall') cam.shake = calm ? 0 : Math.max(cam.shake, e.type === 'gatefall' ? 7 : Math.min(7, e.v / 24)); if (e.type === 'hearthit' && !calm) cam.shake = Math.max(cam.shake, 2.5);
    if (parts.length < 460) parts.push(p); sfx(e.type, e);
  }
  B.out.length = 0;
}
function drawFx(c, dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.t += dt; const k = p.t / p.d; if (k >= 1) { parts.splice(i, 1); continue; }
    if (p.type === 'dot') { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy *= 0.94; glow(c, p.k, p.x, p.y, p.r * (0.7 + k * 0.8), (1 - k) * 0.85, p.k === 'fire'); }
    else if (p.type === 'slash') { const r = p.s ? 27 : 18, a = p.v - 1.3 + k * 1.8; c.globalAlpha = 1 - k; c.fillStyle = p.s ? '#ffe9b0' : '#fff'; c.beginPath(); c.arc(p.x, p.y - 12, r, a, a + 1.7); c.arc(p.x - Math.cos(a + 0.85) * r * 0.32, p.y - 12 - Math.sin(a + 0.85) * r * 0.32, r * 0.92, a + 1.55, a + 0.15, true); c.fill(); c.globalAlpha = 1; }
    else if (p.type === 'blast') { glow(c, 'hot', p.x, p.y, p.v * (0.5 + k * 0.6), (1 - k) * 0.9, 1); c.globalAlpha = 1 - k; ring(c, p.x, p.y, p.v * Math.sqrt(k), '#ffe2a0', 7 * (1 - k)); c.globalAlpha = 1; }
    else if (p.type === 'ring') { c.globalAlpha = 1 - k; ring(c, p.x, p.y, p.v * Math.sqrt(k), '#fff', 10 * (1 - k)); c.globalAlpha = 1; }
    else if (p.type === 'heal') { glow(c, 'green', p.x, p.y - 14 - k * 16, 24, 1 - k, 1); c.globalAlpha = 1 - k; c.fillStyle = '#eafff0'; c.fillRect(p.x - 1.8, p.y - 34 - k * 14, 3.6, 13); c.fillRect(p.x - 6.5, p.y - 29.3 - k * 14, 13, 3.6); c.globalAlpha = 1; }
    else if (p.type === 'bolt') { glow(c, 'blue', p.x, p.y, 70, 1 - k, 1); for (const [w, col] of [[9, 'rgba(150,200,255,.5)'], [3.5, '#fff']]) { c.globalAlpha = 1 - k; c.strokeStyle = col; c.lineWidth = w; c.lineJoin = 'round'; c.beginPath(); c.moveTo(p.x + 46, p.y - 300); c.lineTo(p.x - 10, p.y - 190); c.lineTo(p.x + 24, p.y - 160); c.lineTo(p.x - 14, p.y - 70); c.lineTo(p.x + 8, p.y - 58); c.lineTo(p.x, p.y); c.stroke(); } c.globalAlpha = 1; }
    else if (p.type === 'gun' || p.type === 'shoot') { if (p.type === 'gun') glow(c, 'hot', p.x + Math.cos(p.v) * 22, p.y - 14 + Math.sin(p.v) * 18, 18, 1 - k, 1); }
    else if (p.type === 'net') { c.globalAlpha = 1 - k; c.strokeStyle = '#f3e8cc'; c.lineWidth = 1.6; c.beginPath(); for (let j = -2; j < 3; j++) { c.moveTo(p.x + j * 8, p.y - 30); c.lineTo(p.x + j * 9, p.y + 8); c.moveTo(p.x - 18, p.y - 11 + j * 8); c.lineTo(p.x + 18, p.y - 11 + j * 8); } c.stroke(); c.globalAlpha = 1; }
    else if (p.type === 'exec') { c.globalAlpha = 1 - k; c.strokeStyle = '#ff5038'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(p.x - 14, p.y - 28); c.lineTo(p.x + 14, p.y); c.moveTo(p.x + 14, p.y - 28); c.lineTo(p.x - 14, p.y); c.stroke(); c.globalAlpha = 1; }
    else if (p.type === 'num' || p.type === 'coin') { const gold = p.type === 'coin'; if (gold && !p.v) continue; c.globalAlpha = Math.min(1, (1 - k) * 2); c.font = `600 ${(gold ? 13 : 14) / cam.s}px ${FONT}`; c.textAlign = 'center'; c.lineWidth = 3.2 / cam.s; c.lineJoin = 'round'; c.strokeStyle = 'rgba(16,18,26,.85)'; c.fillStyle = gold ? '#ffd45e' : '#fff'; const s = (gold ? '+' : '') + p.v, y = p.y - 34 - k * 28 + (gold ? 14 : 0); c.strokeText(s, p.x, y); c.fillText(s, p.x, y); c.globalAlpha = 1; }
  }
}
function drawBanner(c, b, t) {
  c.setLineDash([10, 9]); c.lineDashOffset = -t * 14; ring(c, b.x, b.y, 105, 'rgba(255,206,130,.75)', 2.2); c.setLineDash([]); oval(c, b.x + 6, b.y, 16, 5, 'rgba(18,8,40,.45)'); glow(c, 'lamp', b.x, b.y - 20, 60, 0.3 + 0.06 * Math.sin(t * 5), 1);
  const im = IMG.banier; if (ok(im)) { const h = 86, w = h * im.naturalWidth / im.naturalHeight; c.save(); c.translate(b.x, b.y + 3); c.transform(1, 0, calm ? 0 : Math.sin(t * 2.4) * 0.03, 1, 0, 0); c.drawImage(im, -w * 0.18, -h, w, h); c.restore(); }
}
const bordje = (c, w, h, q) => { c.beginPath(); c.moveTo(-w / 2 + q, -h / 2); c.lineTo(w / 2 - q, -h / 2); c.lineTo(w / 2, -h / 2 + q); c.lineTo(w / 2, h / 2 - q); c.lineTo(w / 2 - q, h / 2); c.lineTo(-w / 2 + q, h / 2); c.lineTo(-w / 2, h / 2 - q); c.lineTo(-w / 2, -h / 2 + q); c.closePath(); c.fill(); };
function label(c, p, txt, n, up, prijs) {        // vaste schermgrootte, dus altijd leesbaar
  c.save(); c.font = `600 13px ${FONT}`; const tw = c.measureText(txt).width, P = prijs ? [['munt', prijs[0]], ['rol', prijs[1]]].filter(q => q[1]) : [], nw = prijs ? P.reduce((a, q) => a + 23 + String(q[1]).length * 8, 0) : 26, w = tw + 20 + nw; if (p.x < -50 || p.x > cam.w + 50 || (!liggend() && (p.y < 66 || p.y > cam.h - 88))) return c.restore(); c.translate(clamp(p.x, w / 2 + 6, cam.w - w / 2 - 6), p.y);
  c.shadowColor = 'rgba(12,4,30,.55)'; c.shadowBlur = 8; c.shadowOffsetY = 2; c.fillStyle = '#3b2030'; bordje(c, w + 5, 31, 8); c.shadowColor = 'transparent'; c.fillStyle = up ? '#ffc35a' : '#94573a'; bordje(c, w + 2.5, 28.5, 7); c.fillStyle = prijs ? '#443163' : '#2c1c50'; bordje(c, w - 2, 24, 5);
  c.fillStyle = prijs ? '#d8ccf4' : '#fff6e8'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(txt, -w / 2 + 11, 1); c.font = `600 12.5px ${FONT}`;
  if (prijs) { let x = -w / 2 + tw + 17; for (const [i, v] of P) { if (ok(IMG[i])) c.drawImage(IMG[i], x, -8.5, 17, 17); c.fillStyle = '#fff6e8'; c.fillText(v, x + 19, 1); x += 23 + String(v).length * 8; } }
  else { c.fillStyle = up ? '#ffb54a' : 'rgba(190,168,255,.22)'; c.beginPath(); c.roundRect(w / 2 - 28, -10, 25, 20, 10); c.fill(); c.fillStyle = up ? '#2a1838' : '#fff6e8'; c.textAlign = 'center'; c.fillText(n, w / 2 - 15.5, 1); }
  c.restore();
}

// ---------- Sfeer: lampen, glinsteringen, vuurvliegjes, mist, bloesem ----------
const LAMP = LICHT.map(([x, y, r], i) => ({ x: (x - KAART.x) * U, y: (y - KAART.y) * U, r: r * U, i }));
const GLINS = []; for (let i = 0; GLINS.length < 46 && i < 4000; i++) { const px = ruis(i) * 1152, py = 1400 + ruis(i + 5000) * 560, p = { x: (px - KAART.x) * U, y: (py - KAART.y) * U, i }; if (!inside(p) && py < 1560 + px * 0.6 && py > 1475 + px * 0.33 && px < 840) GLINS.push(p); }
const VLIEG = Array.from({ length: calm ? 0 : 26 }, (_, i) => ({ x: MAP.l + ruis(i + 70) * MAP.w, y: MAP.t + ruis(i + 170) * MAP.h, i }));
const MIST = Array.from({ length: 9 }, (_, i) => ({ x: MAP.l + ruis(i + 300) * MAP.w, y: MAP.t + (i % 2 ? ruis(i + 9) * 0.1 : 0.84 + ruis(i + 9) * 0.16) * MAP.h, r: 120 + ruis(i + 40) * 110, i }));
const BLAD = Array.from({ length: calm ? 0 : 20 }, (_, i) => ({ x: ruis(i), y: ruis(i + 50), s: 0.6 + ruis(i + 90), a: ruis(i) * 6 }));
function sfeer(c, t, zicht) {
  for (const l of LAMP) if (zicht(l, 40)) { const k = 0.75 + 0.17 * Math.sin(t * 3.1 + l.i * 1.9) + 0.08 * Math.sin(t * 11 + l.i * 5.3); glow(c, 'lamp', l.x, l.y, 9 + l.r * 3.1, 0.34 * k, 1); }
  c.fillStyle = '#ffd08a'; for (const g of GLINS) { const k = Math.sin(t * 1.4 + g.i * 2.3); if (k > 0.1 && zicht(g, 10)) { c.globalAlpha = k * 0.42; c.beginPath(); c.ellipse(g.x + Math.sin(t * 0.6 + g.i) * 5, g.y, 7 + k * 6, 0.9, 0.12, 0, TAU); c.fill(); } } c.globalAlpha = 1;
}
function chevrons(c, i, t) {                     // waar de volgende golf vandaan komt
  const w = WEG[i]; for (let q = 0; q < 4; q++) { const s = ((t * 34 + q * 40) % 160) / 160, p = opWeg(w, 40 + s * (w.gate - 70)), n = opWeg(w, 48 + s * (w.gate - 70)); c.save(); c.translate(p.x, p.y); c.rotate(Math.atan2(n.y - p.y, n.x - p.x)); c.globalAlpha = Math.sin(s * Math.PI); c.shadowColor = '#ff3b2a'; c.shadowBlur = 12; c.strokeStyle = '#ff7a5c'; c.lineWidth = 5; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(-6, -11); c.lineTo(6, 0); c.lineTo(-6, 11); c.stroke(); c.restore(); }
}

function render(st, B, dt, now, ui) {
  camStap(dt || 1 / 60);
  const c = cx, d = cam.dpr, t = now / 1000, k = cam.s * d; cam.shake = Math.max(0, cam.shake - dt * 18); const sx = (Math.random() - 0.5) * cam.shake * d, sy = (Math.random() - 0.5) * cam.shake * d;
  const ox = (cam.w / 2 - cam.x * cam.s) * d, oy = (cam.h / 2 - cam.y * cam.s) * d, hw = cam.w / 2 / cam.s, hh = cam.h / 2 / cam.s, zicht = (p, m) => Math.abs(p.x - cam.x) < hw + m && Math.abs(p.y - cam.y) < hh + m;
  c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#392d69'; c.fillRect(0, 0, cv.width, cv.height); c.setTransform(k, 0, 0, k, ox + sx, oy + sy); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  if (ok(IMG.kaart)) c.drawImage(IMG.kaart, MAP.l, MAP.t, MAP.w, MAP.h);
  if (cam.x - hw < MAP.l && ok(IMG.zijl)) c.drawImage(IMG.zijl, MAP.l - ZIJ, MAP.t, ZIJ + 0.6, MAP.h); if (cam.x + hw > MAP.l + MAP.w && ok(IMG.zijr)) c.drawImage(IMG.zijr, MAP.l + MAP.w - 0.6, MAP.t, ZIJ, MAP.h);
  for (const [y0, y1] of [[MAP.t, MAP.t + 110], [MAP.t + MAP.h, MAP.t + MAP.h - 110]]) if (Math.abs(cam.y - y0) < hh + 112) { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, '#392d69'); g.addColorStop(1, 'rgba(57,45,105,0)'); c.fillStyle = g; c.fillRect(cam.x - hw - 9, Math.min(y0, y1), hw * 2 + 18, 110); }
  if (B) takeFx(B);
  sfeer(c, t, zicht);
  if (B?.S.gateAura) GATES.forEach(g => glow(c, 'fire', g.x, g.y, 125, 0.34 + Math.sin(t * 5) * 0.08, 1));
  if (B?.S.trap) WEG.forEach(w => { for (let i = 0; i < 14; i++) { const s = w.gate - 60 - (i * 41 % 105), p = opWeg(w, s), x = p.x + (i * 29 % 46) - 23, y = p.y + (i * 17 % 26) - 13; if (opWater({ x, y })) continue; oval(c, x + 2, y + 1, 5, 2, 'rgba(18,8,40,.4)'); c.fillStyle = '#5c5480'; c.beginPath(); c.moveTo(x, y - 9); c.lineTo(x + 4, y + 1); c.lineTo(x - 4, y + 1); c.fill(); c.fillStyle = '#b9b2dc'; c.beginPath(); c.moveTo(x, y - 9); c.lineTo(x, y + 1); c.lineTo(x - 4, y + 1); c.fill(); } });
  if (!B && ui.labels) for (const i of ui.dirs || []) chevrons(c, i, t);
  if (ui.sel) { const b = BUILDINGS[ui.sel], w = DORP.huis[ui.sel][2] || 130; glow(c, 'lamp', b.x, b.y, w * 0.95, 0.5, 1); }
  if (B) for (const z of B.zones) { oval(c, z.x, z.y, z.r, z.r * 0.62, 'rgba(255,90,60,.2)'); ring(c, z.x, z.y, z.r, '#ff8a68', 3); }
  // alles met hoogte van achter naar voren
  const L = [], pl = level(st, 'poort');
  for (const id of BIDS) if (id !== 'poort') { const [, y, w] = DORP.huis[id]; L.push([y + w * 0.06, () => drawBuilding(c, st, id, t)]); }
  for (const T of TUIN) for (const b of T) L.push([b.y, () => { oval(c, b.x, b.y, b.s * 0.42, b.s * 0.2, 'rgba(20,10,44,.32)'); const q = calm ? 0 : Math.sin(t * 0.9 + b.x) * 0.012, h = b.s * 143 / 122; if (ok(IMG.boom)) { c.save(); c.translate(b.x, b.y); c.transform(1, 0, q, 1, 0, 0); c.drawImage(IMG.boom, -b.s / 2, -h, b.s, h); c.restore(); } }]);
  GATES.forEach((g, i) => { const bt = B?.gates[i], s = bt && bt.hp <= 0 ? 2 : B && B.allies.some(u => dist(u, g) < 46) ? 1 : 0; L.push([g.y + (s === 2 ? -30 : 10), () => drawGate(c, g, i, s, pl, bt, t)]); });
  for (const u of B ? [...B.foes, ...B.allies] : ui.idle) if (zicht(u, 90)) L.push([u.y, () => drawUnit(c, u, t)]);
  if (st.banner) L.push([st.banner.y, () => drawBanner(c, st.banner, t)]);
  L.sort((a, b) => a[0] - b[0]).forEach(l => l[1]());
  if (B?.cry > 0) for (const u of B.allies) glow(c, 'fire', u.x, u.y - 16, 30 + Math.sin(t * 11) * 4, 0.42, 1);
  if (B) {
    for (const z of B.zones) for (let i = 0; i < 18; i++) { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * z.r, x = z.x + Math.cos(a) * r, y = z.y + Math.sin(a) * r * 0.62; c.strokeStyle = 'rgba(255,190,110,.55)'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(x + 9, y - 44); c.lineTo(x + 2, y - 10); c.stroke(); c.strokeStyle = '#fff4dc'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(x + 2, y - 10); c.lineTo(x, y); c.stroke(); }
    for (const p of B.shots) { const q = p.t ? clamp(dist(p, p.t) / 300, 0, 1) : 0, z = (p.tower ? -22 - q * 62 : -20); c.save(); c.translate(p.x, p.y + z); if (p.k === 'ball' || p.k === 'gun') { disc(c, 0, 0, p.k === 'ball' ? 8 : 3.4, '#1d1535'); disc(c, -2, -2, p.k === 'ball' ? 2.6 : 1.2, '#a79fce'); } else { if (p.k === 'burn' || p.k === 'fire') { glow(c, 'fire', 0, 0, p.k === 'fire' ? 30 : 17, 1, 1); glow(c, 'hot', 0, 0, p.k === 'fire' ? 16 : 9, 1, 1); } if (p.k !== 'fire') { c.rotate(p.ang || 0); c.lineCap = 'round'; c.strokeStyle = '#7a4a2c'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(-17, 0); c.lineTo(2, 0); c.stroke(); c.strokeStyle = p.side ? '#ff5a44' : '#fff'; c.lineWidth = 4.4; c.lineCap = 'butt'; c.beginPath(); c.moveTo(-19, 0); c.lineTo(-13, 0); c.stroke(); c.fillStyle = '#f2f4ff'; c.beginPath(); c.moveTo(7, 0); c.lineTo(0, -3); c.lineTo(0, 3); c.fill(); } } c.restore(); }
    if (B.heart.hp < B.heart.max) bar(c, 0, -182, 130, B.heart.hp / B.heart.max, '#69dca4', 8);
  }
  drawFx(c, dt);
  for (const m of MIST) { const x = m.x + Math.sin(t * 0.05 + m.i) * 60; if (zicht({ x, y: m.y }, m.r)) glow(c, 'mist', x, m.y, m.r, 0.2 + 0.05 * Math.sin(t * 0.3 + m.i)); }
  for (const v of VLIEG) { const p = { x: v.x + Math.sin(t * 0.31 + v.i) * 34, y: v.y + Math.cos(t * 0.23 + v.i * 2) * 24 }, q = Math.sin(t * 1.3 + v.i * 1.7); if (q > 0 && zicht(p, 8)) { glow(c, 'hot', p.x, p.y, 6, q * 0.75, 1); disc(c, p.x, p.y, 0.9, '#fff3c4'); } }
  c.setTransform(d, 0, 0, d, 0, 0);
  for (const p of BLAD) { p.x += dt * 0.035 * p.s; p.y += dt * 0.026 * p.s; p.a += dt * 1.4; if (p.y > 1.02 || p.x > 1.03) { p.x = Math.random() * 1.2 - 0.25; p.y = -0.02; } oval(c, p.x * cam.w, p.y * cam.h, 4 * p.s, 2.2 * p.s * Math.abs(Math.sin(p.a * 1.3)) + 0.5, p.s > 1.1 ? '#ffc4dc' : '#ef8dbb', p.a); }
  const wx = B?.info.weather;
  if (wx) { c.globalCompositeOperation = wx === 'mist' ? 'source-over' : 'multiply'; c.fillStyle = { mist: 'rgba(150,140,205,.34)', regen: '#8f9ad8', maan: '#ffb3b8', wind: '#c4c0e6' }[wx]; c.fillRect(0, 0, cam.w, cam.h); c.globalCompositeOperation = 'source-over'; if (wx === 'regen' || wx === 'wind') { c.strokeStyle = 'rgba(214,222,255,.4)'; c.lineWidth = 1; c.beginPath(); for (let i = 0; i < 90; i++) { const q = 0.7 + (i % 5) * 0.12, x = (i * 97 + t * (wx === 'wind' ? 620 : -120)) % cam.w, y = (i * 53 + t * (wx === 'regen' ? 1000 * q : 160)) % cam.h, X = x < 0 ? x + cam.w : x; c.moveTo(X, y); c.lineTo(X - (wx === 'wind' ? 46 : -3), y - (wx === 'wind' ? 7 : 20 * q)); } c.stroke(); } }
  const V = c.createRadialGradient(cam.w / 2, cam.h * 0.48, Math.max(cam.w, cam.h) * 0.3, cam.w / 2, cam.h * 0.48, Math.max(cam.w, cam.h) * 0.75); V.addColorStop(0, 'rgba(22,10,50,0)'); V.addColorStop(1, 'rgba(22,10,50,.42)'); c.fillStyle = V; c.fillRect(0, 0, cam.w, cam.h);
  if (ui.labels) for (const id of BIDS) { const b = BUILDINGS[id], w = DORP.huis[id][2]; label(c, toScreen({ x: b.x, y: b.y + (id === 'poort' ? 52 : w * 0.3) }), b.n, level(st, id), ui.can[id], st.b[id].open ? 0 : BUILDINGS[id].cost); }
  // pijl aan de rand voor vijanden buiten beeld
  if (B) { const dicht = {}; for (const f of B.foes) if (!dicht[f.d] || rim(f) < rim(dicht[f.d])) dicht[f.d] = f; for (const i in dicht) { const p = toScreen(dicht[i]), x = clamp(p.x, 26, cam.w - 26), y = liggend() ? clamp(p.y, 74, cam.h - 30) : clamp(p.y, 84, cam.h - 120); if (Math.hypot(p.x - x, p.y - y) < 14) continue; const q = Math.sin(t * 8) * 4; c.save(); c.translate(x, y); c.rotate(Math.atan2(p.y - y, p.x - x)); c.shadowColor = 'rgba(12,4,30,.6)'; c.shadowBlur = 10; c.fillStyle = '#ff5a40'; c.strokeStyle = '#fff1dd'; c.lineWidth = 2.6; c.lineJoin = 'round'; c.beginPath(); c.moveTo(q + 15, 0); c.lineTo(q - 8, -14); c.lineTo(q - 2, 0); c.lineTo(q - 8, 14); c.closePath(); c.fill(); c.stroke(); c.restore(); } }
}
