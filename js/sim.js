// Spelregels zonder beeld of DOM. Draait ook in Node (zie test/).
'use strict';

for (const k in DORP.huis) [BUILDINGS[k].x, BUILDINGS[k].y] = DORP.huis[k];
const GATES = DORP.poort.map(([x, y, n]) => ({ x, y, n })), SPAWN = DORP.spawn.map(([x, y]) => ({ x, y })), TOWER = BUILDINGS.toren;
// vloeiende kromme door punten (Catmull-Rom)
function curve(P, closed, n = 10) {
  const out = [], N = P.length, at = i => closed ? P[(i + N) % N] : P[Math.max(0, Math.min(N - 1, i))];
  for (let i = 0; i < (closed ? N : N - 1); i++) for (let j = 0; j < n; j++) { const t = j / n, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; out.push([0, 1].map(k => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t))); }
  if (!closed) out.push(P[N - 1]); return out;
}
// de muur is grillig: per richting een afstand tot het kasteel
const RIM = (() => { const A = curve(DORP.muur, 1, 24).map(p => [Math.atan2(p[1], p[0]), Math.hypot(p[0], p[1])]).sort((a, b) => a[0] - b[0]), R = []; for (let i = 0, j = 0; i < 360; i++) { const a = -Math.PI + (i + 0.5) * Math.PI / 180; while (j < A.length - 1 && A[j][0] < a) j++; R.push(A[j][1]); } return R; })();
const rim = p => Math.hypot(p.x, p.y) / RIM[Math.min(359, Math.floor((Math.atan2(p.y, p.x) + Math.PI) * 180 / Math.PI))];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// gebouwen staan in de weg: ruitvormige voetafdruk waar iedereen omheen loopt
const BLOK = Object.keys(DORP.huis).filter(k => k !== 'poort').map(k => { const [x, y, w] = DORP.huis[k], a = w * 0.43; return { x, y, a, b: a * 0.62 }; });
function omheen(p) {
  for (const o of BLOK) { const dx = p.x - o.x, dy = p.y - o.y, q = Math.abs(dx) / o.a + Math.abs(dy) / o.b; if (q >= 1) continue; const k = (1 - q) / (1 / (o.a * o.a) + 1 / (o.b * o.b)); p.x += (dx < 0 ? -1 : 1) / o.a * k; p.y += (dy < 0 ? -1 : 1) / o.b * k; }
}
// wegen: volg de lijn vanaf het dichtstbijzijnde punt, een stukje vooruit
const WEG = DORP.wegen.map((P, i) => { const S = [0]; P.forEach((p, j) => { if (j) S.push(S[j - 1] + Math.hypot(p[0] - P[j - 1][0], p[1] - P[j - 1][1])); }); return { P, S, gate: S[P.findIndex(p => p[0] === DORP.poort[i][0] && p[1] === DORP.poort[i][1])] }; });
function opWeg(w, s) { const { P, S } = w; let j = 1; while (j < P.length - 1 && S[j] < s) j++; const t = Math.max(0, Math.min(1, (s - S[j - 1]) / (S[j] - S[j - 1]))); return { x: P[j - 1][0] + (P[j][0] - P[j - 1][0]) * t, y: P[j - 1][1] + (P[j][1] - P[j - 1][1]) * t }; }
function volg(w, p, buiten) {
  const { P, S } = w; let bd = 1e9, bs = 0;
  for (let j = 1; j < P.length; j++) { if (buiten ? S[j - 1] >= w.gate : S[j] <= w.gate) continue; const [ax, ay] = P[j - 1], dx = P[j][0] - ax, dy = P[j][1] - ay, l = S[j] - S[j - 1], t = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.y - ay) * dy) / (l * l))), d = Math.hypot(p.x - ax - dx * t, p.y - ay - dy * t); if (d < bd) { bd = d; bs = S[j - 1] + l * t; } }
  return opWeg(w, buiten ? Math.min(w.gate, bs + 34) : bs + 34);
}
const opWater = p => p.y > 455 && !inside(p) && p.x < 95;
const FINAL = 30;
const inside = p => rim(p) < 1;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function rng(seed) {                             // mulberry32
  let a = seed >>> 0;
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

// ---------- Blijvende staat ----------
function newState(seed = (Math.random() * 1e9) | 0) {
  const b = {};
  for (const id of BIDS) b[id] = { open: !!BUILDINGS[id].open, t: [0, 0, 0], f: [[-1, -1], [-1, -1], [-1, -1]] };
  return { v: 1, seed, wave: 1, coins: 80, wis: 6, unity: 50, heart: 1, b, perm: {}, temps: [], seen: [], kills: 0, event: null, eventWave: 0, banner: null, won: false, over: false };
}
const level = (st, bid) => st.b[bid].t.reduce((a, c) => a + c, 0);
const linkOn = (st, l) => st.b[l[2][0]].t[l[2][1]] >= LINK_LVL && st.b[l[3][0]].t[l[3][1]] >= LINK_LVL;
const unityMul = (u, pow) => 1 + (u - 50) / 50 * 0.2 * (1 + (pow || 0) / 100);

function stats(st) {
  const S = {}; for (const k in STAT) S[k] = 0;
  const add = (fx, m = 1) => { for (const k in fx) S[k] += fx[k] * m; };
  for (const id of BIDS) {
    if (!st.b[id].open) continue;
    BUILDINGS[id].tracks.forEach((t, i) => {
      add(t[3], st.b[id].t[i]);
      st.b[id].f[i].forEach((c, j) => { if (c >= 0) add(t[5 + j][c][2]); });
    });
  }
  for (const l of LINKS) if (linkOn(st, l)) add(l[4]);
  add(st.perm);
  for (const t of st.temps) add(t[1]);
  add(WEATHER[waveInfo(st).weather]?.fx || {});
  S.dodge = Math.min(S.dodge, 60); S.sArm = Math.min(S.sArm, 75); S.discount = Math.min(S.discount, 45); S.abCd = Math.min(S.abCd, 65); S.eSlow = Math.min(S.eSlow, 45);
  return S;
}

function pendingFork(st, bid, i) {               // geeft 0, 1 of -1
  const b = st.b[bid];
  for (let j = 0; j < 2; j++) if (b.t[i] >= FORKS[j] && b.f[i][j] < 0) return j;
  return -1;
}
function cost(st, bid, i, S = stats(st)) {
  const b = st.b[bid], L = b.t[i], others = level(st, bid) - L;
  const wise = bid === 'tempel' || bid === 'schaduw';
  return {
    c: Math.round(BUILDINGS[bid].tracks[i][4] * 1.27 ** L * (1 + 0.04 * others) * (1 - S.discount / 100)),
    w: Math.round((L >= 4 ? (L - 3) * 2 : 0) + (wise && L >= 1 ? 1 + L * 0.6 : 0)),
  };
}
const canPay = (st, k) => st.coins >= k.c && st.wis >= k.w;
function upgrade(st, bid, i) {
  const b = st.b[bid];
  if (!b.open || b.t[i] >= MAXL || pendingFork(st, bid, i) >= 0) return false;
  const k = cost(st, bid, i);
  if (!canPay(st, k)) return false;
  st.coins -= k.c; st.wis -= k.w; b.t[i]++;
  return true;
}
function chooseFork(st, bid, i, c) {
  const j = pendingFork(st, bid, i);
  if (j < 0) return false;
  st.b[bid].f[i][j] = c; return true;
}
function unlock(st, bid) {
  const [c, w] = BUILDINGS[bid].cost;
  if (st.b[bid].open || !canPay(st, { c, w })) return false;
  st.coins -= c; st.wis -= w; st.b[bid].open = true; return true;
}
const repairCost = st => Math.ceil((1 - st.heart) * (40 + st.wave * 6));
function repair(st) {
  const c = repairCost(st);
  if (c <= 0 || st.coins < c) return false;
  st.coins -= c; st.heart = 1; return true;
}

// ---------- Golven ----------
function waveInfo(st) {
  const w = st.wave, r = rng(st.seed * 31 + w * 7919);
  const dirs = w < 3 ? [0] : w < 6 ? (w % 2 ? [0, 2] : [0]) : [0, 1, 2, 3].filter(() => r() < Math.min(0.9, 0.4 + w * 0.02));
  if (!dirs.length) dirs.push((r() * 4) | 0);
  const types = Object.keys(ENEMIES).filter(k => ENEMIES[k].pts && ENEMIES[k].from <= w);
  let budget = 5 + w * 1.5 + w * w * 0.03;
  const boss = w % 5 === 0 ? 'baas' + (((w / 5 - 1) % 5) + 1) : null;
  const bossKey = w === FINAL ? 'baas5' : boss;
  if (bossKey) budget *= 0.65;
  const fresh = types.find(k => ENEMIES[k].from === w);
  const list = [];
  if (fresh) for (let i = 0; i < Math.max(2, Math.min(3, budget / ENEMIES[fresh].pts / 2)); i++) { list.push(fresh); budget -= ENEMIES[fresh].pts; }
  const mix = ['bandiet']; for (let i = 0; i < 3; i++) mix.push(types[(r() * types.length) | 0]);
  while (budget > 0) { const k = mix[(r() * mix.length) | 0]; list.push(k); budget -= ENEMIES[k].pts; }
  const weather = w >= 7 && !bossKey && r() < 0.35 ? Object.keys(WEATHER)[(r() * 4) | 0] : null;
  return { dirs, list, boss: bossKey, weather, fresh };
}
const hpScale = w => 1.07 ** (w - 1) * (1 + Math.max(0, w - 8) * 0.1) * (w > FINAL ? 1.12 ** (w - FINAL) : 1);
const dmgScale = w => 1.045 ** (w - 1) * (w > FINAL ? 1.08 ** (w - FINAL) : 1);

// ---------- Gebeurtenissen ----------
function pickEvent(st, when, rand = Math.random) {
  const pool = EVENTS.filter(e => e.when === when && !st.seen.includes(e.id));
  const all = pool.length ? pool : EVENTS.filter(e => e.when === when);
  const e = all[(rand() * all.length) | 0];
  st.seen.push(e.id);
  if (st.seen.length > 17) st.seen.shift();
  return e.id;
}
const evCoins = (st, c) => Math.round(c * (1 + (st.wave - 1) * 0.09));
function chance(st, p, S = stats(st)) { return clamp(Math.round(p + S.luck + (st.unity - 50) / 10), 5, 95); }
// Voert een keuze uit en geeft {good, text, parts[]} terug. B = lopend gevecht of null.
function resolveEvent(st, id, oi, B, rand = Math.random) {
  const o = EVENTS.find(e => e.id === id).o[oi];
  if (o.c) { const c = evCoins(st, o.c); if (st.coins < c) return null; st.coins -= c; }
  const good = !o.p || rand() * 100 < chance(st, o.p);
  const [text, fx] = good ? o.g : o.b, parts = [];
  if (o.c) parts.push([-evCoins(st, o.c), 'munten']);
  if (fx.c) { const c = Math.max(-st.coins, evCoins(st, fx.c)); st.coins += c; if (c) parts.push([c, 'munten']); }
  if (fx.w) { st.wis += fx.w; parts.push([fx.w, 'wijsheid']); }
  if (fx.u) { const u = clamp(st.unity + fx.u, 0, 100) - st.unity; st.unity += u; if (u) parts.push([Math.round(u), 'eenheid']); }
  if (fx.h) { st.heart = clamp(st.heart + fx.h / 100, 0.02, 1); parts.push([fx.h, '% kasteel']); if (B) B.heart.hp = clamp(B.heart.hp + B.heart.max * fx.h / 100, 1, B.heart.max); }
  if (fx.perm) for (const k in fx.perm) { st.perm[k] = (st.perm[k] || 0) + fx.perm[k]; parts.push([fxGood(k, fx.perm[k]) ? 1 : -1, fxPart(k, fx.perm[k]) + ' (blijvend)', 1]); }
  if (fx.temp) { st.temps.push([fx.temp[0], fx.temp[1]]); for (const k in fx.temp[1]) parts.push([fxGood(k, fx.temp[1][k]) ? 1 : -1, fxPart(k, fx.temp[1][k]) + (fx.temp[0] > 1 ? ` (${fx.temp[0]} golven)` : ' (1 golf)'), 1]); }
  if (B) {
    if (fx.foes) { for (let i = 0; i < fx.foes[1]; i++) B.addFoe(fx.foes[0], B.info.dirs[0]); parts.push([-1, `${fx.foes[1]} extra vijanden`, 1]); }
    if (fx.ally) { for (let i = 0; i < fx.ally[1]; i++) B.addAlly(fx.ally[0], (i - 1) * 30, -330); parts.push([1, `${fx.ally[1]} strijders erbij, deze golf`, 1]); }
    if (fx.heal) { B.allies.forEach(u => { if (!u.dead) B.heal(u, u.max * fx.heal / 100); }); parts.push([1, `krijgers genezen ${fx.heal}%`, 1]); }
    if (fx.blast) { const d = fx.blast * hpScale(st.wave); B.foes.slice().forEach(f => B.hurt(f, d, 1)); B.fx('blast', 0, 0, 700); parts.push([1, 'schade aan alle vijanden', 1]); }
    if (fx.buff) { B.cry = Math.max(B.cry, fx.buff); parts.push([1, `strijdkreet van ${fx.buff} s`, 1]); }
  }
  return { good, text, parts };
}
const fxGood = (k, v) => (BAD_IF_POSITIVE[k] ? v < 0 : v > 0);

// ---------- Gevecht ----------
class Battle {
  constructor(st, rand = Math.random) {
    this.st = st; this.R = rand; this.S = stats(st); this.info = waveInfo(st);
    const S = this.S, w = st.wave;
    this.t = 0; this.allies = []; this.foes = []; this.shots = []; this.out = []; this.cry = 0; this.cryPow = 0;
    this.cd = {}; this.done = null; this.gain = { kills: 0, coins: 0, wis: 0, lost: 0 };
    const hm = 540 * (1 + S.heartHp / 100) * (1 + w * 0.03);
    this.heart = { x: 0, y: 0, r: 92, max: hm, hp: hm * st.heart, heart: 1 }; this.heart0 = this.heart.hp;
    const gm = 230 * (1 + S.gateHp / 100) * (1 + w * 0.04);
    this.gates = GATES.map((g, i) => ({ ...g, i, r: 24, hp: gm, max: gm, gate: 1, back: S.gateBack, bt: 0 }));
    this.smart = st.b.dojo.t[1];
    this.um = unityMul(st.unity, S.unityPow);
    this.wdmg = 1 + Math.min(40, S.wisDmg * st.wis) / 100;
    this.tcd = 0; this.bcd = 4; this.hcd = 3; this.trapT = 0; this.wcd = [0, 0, 0, 0]; this.lastStand = S.lastStand; this.zones = [];
    // leger
    const put = (type, n) => { for (let i = 0; i < n; i++) { const a = this.R() * 6.28, r = 0.92 + this.R() * 0.22; this.addAlly(type, Math.cos(a) * 158 * r, Math.sin(a) * 112 * r); } };
    put('samoerai', Math.max(2, 6 + Math.floor(S.count) - (st.unity < 25 ? 2 : 0)));
    put('yari', S.yari); put('ronin', S.ronin); put('hero', S.hero);
    put('boer', S.militia + (st.unity >= 75 ? 2 : 0));
    put('shinobi', S.ninja + (st.b.schaduw.open ? 1 : 0));
    // golf
    const L = this.info.list.slice(), gap = Math.max(0.35, 1.5 - w * 0.035);
    this.queue = L.map((k, i) => ({ k, at: 1 + i * gap * (0.7 + this.R() * 0.6), d: this.info.dirs[(this.R() * this.info.dirs.length) | 0] }))
      .filter(() => this.R() * 100 >= S.bribe);
    if (this.info.boss) this.queue.push({ k: this.info.boss, at: L.length * gap * 0.6 + 3, d: this.info.dirs[0] });
    this.queue.sort((a, b) => a.at - b.at);
    this.total = this.queue.length;
    this.eventAt = w >= 3 && w % 3 === 0 ? 9 + this.R() * 6 : Infinity;
    for (const a of ABILITIES) this.cd[a.id] = 0;
  }
  fx(type, x, y, v, s) { if (this.out.length < 200) this.out.push({ type, x, y, v, s }); }
  addAlly(type, x, y) {
    const S = this.S, B = {
      samoerai: [125, 14, 0.95, 88, 26, 13], yari: [80, 12, 1.15, 78, 48, 12], ronin: [170, 22, 0.8, 95, 28, 14], hero: [420, 44, 0.6, 112, 34, 16],
      boer: [48, 6, 1.2, 74, 24, 11], shinobi: [70, 17, 0.55, 150, 24, 11] }[type];
    const hp = B[0] * (1 + S.sHp / 100);
    const u = { side: 0, type, x, y, hx: x, hy: y, max: hp, hp, sh: hp * S.shield / 100, dmg: B[1] * (1 + S.sDmg / 100) * (type === 'shinobi' ? 1 + S.nDmg / 100 : 1) * this.wdmg,
      rate: B[2], spd: B[3] * (1 + S.sMove / 100), reach: B[4] + S.reach, r: B[5], arm: S.sArm, cd: this.R() * 0.5, gcd: this.R() * 3, ang: -1.57, swing: 0, tgt: null, slow: 0, wind: S.secondWind ? 1 : 0, breath: S.lastBreath, flash: 0 };
    this.allies.push(u); return u;
  }
  addFoe(k, d, x, y) {
    const E = ENEMIES[k], S = this.S, w = this.st.wave, s = SPAWN[d];
    const hp = E.hp * hpScale(w) * Math.max(0.4, 1 + S.eHp / 100);
    const u = { side: 1, type: k, E, d, x: x ?? s.x + (this.R() - 0.5) * 34, y: y ?? s.y + (this.R() - 0.5) * 34, max: hp, hp, dmg: E.dmg * dmgScale(w) * Math.max(0.35, 1 + S.eDmg / 100),
      rate: E.rate, spd: E.spd * (1 - S.eSlow / 100), reach: E.reach, r: E.r, arm: E.arm, boss: E.boss, cd: 0.5, ang: 1.57, swing: 0, slow: 0, stun: 0, burn: 0, burnT: 0, poi: 0, poiT: 0, exp: 0, flash: 0, sp: 5, kx: 0, ky: 0, haste: 0 };
    this.foes.push(u); return u;
  }
  heal(u, v) { u.hp = Math.min(u.max, u.hp + v); }
  // ruwe schade aan vijand; pierce = pantser negeren (0..1)
  hurt(f, v, pierce = 0, crit) {
    if (f.dead) return;
    v *= 1 - f.arm / 100 * (1 - pierce);
    if (f.boss) v *= 1 + this.S.bossDmg / 100;
    f.hp -= v; f.flash = 0.1;
    if (crit) this.fx('num', f.x, f.y - f.r, Math.round(v), 1);
    if (f.hp > 0 && !f.boss && f.hp < f.max * this.S.execute / 100) { f.hp = 0; this.fx('exec', f.x, f.y); }
    if (f.hp <= 0) this.kill(f);
  }
  burnFoe(f, v) { if (v > 0) { f.burn = Math.max(f.burn, v); f.burnT = 3; } }
  poisonFoe(f, v) { if (v > 0) { f.poi = Math.max(f.poi, v); f.poiT = 4; } }
  kill(f) {
    f.dead = 1; const S = this.S, st = this.st;
    let c = f.E.coin * (1 + st.wave * 0.02) * (1 + S.coinKill / 100) * (1 + S.coinPct / 100) + (f.boss ? S.coinBoss : 0);
    if (this.R() * 100 < S.goldChance) c *= 3;
    this.gain.coins += c; this.gain.kills++; st.kills++;
    if (this.R() * 100 < S.wisKill) this.gain.wis++;
    if (f.boss) { this.gain.wis += 5 + S.wisBoss; this.fx('blast', f.x, f.y, 130); }
    this.fx('die', f.x, f.y, f.r, 1); this.fx('coin', f.x, f.y, Math.round(c));
    const near = (n, fn) => this.foes.filter(o => !o.dead && o !== f && dist(o, f) < 80).slice(0, n).forEach(fn);
    if (f.burnT > 0 && this.R() * 100 < S.burnSpread) near(3, o => this.burnFoe(o, f.burn));
    if (f.poiT > 0 && this.R() * 100 < S.poisonSpread) near(3, o => this.poisonFoe(o, f.poi));
  }
  hurtAlly(u, v, src) {
    if (u.dead) return;
    const S = this.S;
    if (this.R() * 100 < Math.min(65, S.dodge)) {
      this.fx('miss', u.x, u.y);
      if (S.counter && src && !src.dead && dist(u, src) < 90) { this.hurt(src, u.dmg * S.counter / 100, 0, 1); u.swing = 0.25; }
      return;
    }
    v *= 1 - Math.max(-0.5, u.arm / 100);
    if (S.thorns && src && !src.dead) this.hurt(src, v * S.thorns / 100, 1);
    if (u.sh > 0) { const a = Math.min(u.sh, v); u.sh -= a; v -= a; }
    u.hp -= v; u.flash = 0.1;
    if (u.wind && u.hp < u.max * 0.25 && u.hp > 0) { u.wind = 0; this.heal(u, u.max * S.secondWind / 100); this.fx('heal', u.x, u.y); }
    if (u.hp <= 0 && u.breath > 0) { u.breath--; u.hp = u.max * 0.15; this.fx('heal', u.x, u.y); }
    if (u.hp <= 0) {
      if (this.R() * 100 < S.revive && !u.revived) { u.revived = 1; u.hp = u.max * 0.5; this.fx('heal', u.x, u.y); return; }
      u.dead = 1; this.gain.lost++; this.fx('die', u.x, u.y, u.r, 0);
    }
  }
  strike(u, f) {                                 // klap van een krijger
    const S = this.S;
    let v = u.dmg * this.um * (this.cry > 0 ? 1 + 0.3 * this.pow() : 1);
    if (S.rage && u.hp < u.max / 2) v *= 1 + S.rage / 100;
    if (S.gateFight && this.gates.some(g => dist(g, u) < 120)) v *= 1 + S.gateFight / 100;
    const bn = this.st.banner; if (S.bannerPow && bn && dist(bn, u) < 170) v *= 1 + S.bannerPow / 100;
    if (S.expose) { v *= 1 + f.exp / 100; f.exp = Math.min(40, f.exp + S.expose); }
    const crit = this.R() * 100 < 5 + S.crit; if (crit) v *= 1.6 + S.critDmg / 100;
    const ab = S.armorBreak / 100;
    this.onHit(f, v, ab, crit);
    if (S.lifesteal) this.heal(u, v * S.lifesteal / 100);
    if (S.cleave) { let n = 0; for (const o of this.foes) if (o !== f && !o.dead && dist(o, f) < 55 && n++ < 4) this.onHit(o, v * S.cleave / 100, ab, 0); }
    if (this.R() * 100 < S.knock && !f.boss) { const d = dist(u, f) || 1; f.kx = (f.x - u.x) / d * 260; f.ky = (f.y - u.y) / d * 260; f.stun = Math.max(f.stun, 0.4); }
    if (f.dead && S.healKill) this.heal(u, u.max * S.healKill / 100);
    u.swing = 0.25; this.fx('slash', f.x, f.y, u.ang, crit);
  }
  onHit(f, v, ab, crit) {
    const S = this.S;
    this.burnFoe(f, S.burnMelee * this.dotMul()); this.poisonFoe(f, S.poison * this.dotMul());
    if (this.R() * 100 < S.slowHit) f.slow = 1.5;
    this.hurt(f, v, ab, crit);
  }
  dotMul() { return 1 + this.st.wave * 0.06; }   // vuur, gif, vallen en bliksem groeien licht mee
  pow() { return 1 + this.S.abPow / 100; }
  fast() { return this.cry > 0 ? 1 + 0.35 * this.pow() : 1; }

  ability(id, x, y) {
    const A = ABILITIES.find(a => a.id === id);
    if (!this.st.b[A.b].open || this.cd[id] > 0) return false;
    const S = this.S, P = this.pow(), W = hpScale(this.st.wave) ** 0.8;
    if (id === 'kreet') { this.cry = 7 * (1 + S.abDur / 100); this.fx('ring', 0, 0, 380); }
    if (id === 'regen') this.zones.push({ x, y, r: 95, t: 2.4, tick: 0, dmg: 11 * P * W });
    if (id === 'damp') { this.allies.forEach(u => { if (!u.dead) { this.heal(u, u.max * 0.4 * P); this.fx('heal', u.x, u.y); } }); }
    if (id === 'wind') this.foes.forEach(f => { const d = Math.hypot(f.x, f.y) || 1, k = (f.boss ? 130 : 420) * Math.sqrt(P); f.kx = f.x / d * k; f.ky = f.y / d * k; f.stun = 1.2; this.hurt(f, 6 * P * W, 1); }), this.fx('ring', 0, 0, 700);
    if (id === 'schaduw') { this.foes.slice().forEach(f => { if (Math.hypot(f.x - x, f.y - y) < 95) { f.stun = f.boss ? 1.2 : 2.5; this.hurt(f, 40 * P * W, 1, 1); } }); this.fx('smoke', x, y, 95); }
    const free = this.R() * 100 < S.abEcho;
    this.cd[id] = free ? 1 : A.cd * (1 - S.abCd / 100); this.cdMax = this.cdMax || {}; this.cdMax[id] = Math.max(this.cd[id], 1);
    return true;
  }

  // Route: door de dichtstbijzijnde poort als de palissade in de weg staat
  nav(u, t) {
    const a = inside(u), b = inside(t);
    let cross = a !== b;
    if (!a && !b) for (let i = 1; i < 6; i++) if (inside({ x: u.x + (t.x - u.x) * i / 6, y: u.y + (t.y - u.y) * i / 6 })) cross = true;
    if (!cross) return t;
    let best = null, bd = 1e9;
    for (const g of GATES) { const d = dist(u, g) + dist(g, t); if (d < bd) { bd = d; best = g; } }
    return dist(u, best) < 30 ? t : best;
  }
  move(u, t, dt, spd) {
    const d = dist(u, t); if (d < 1) return;
    const s = Math.min(d, spd * dt);
    u.x += (t.x - u.x) / d * s; u.y += (t.y - u.y) / d * s; u.walk = (u.walk || 0) + s; if (inside(u)) omheen(u);
    const a = Math.atan2(t.y - u.y, t.x - u.x); let da = a - u.ang; da = Math.atan2(Math.sin(da), Math.cos(da)); u.ang += da * Math.min(1, dt * 10);
  }

  step(dt) {
    if (this.done) return;
    const S = this.S, R = this.R; this.t += dt; this.cry = Math.max(0, this.cry - dt);
    for (const k in this.cd) this.cd[k] = Math.max(0, this.cd[k] - dt);
    while (this.queue.length && this.queue[0].at <= this.t) { const q = this.queue.shift(); this.addFoe(q.k, q.d); if (ENEMIES[q.k].boss) this.fx('boss', 0, 0, q.k); }
    const foes = this.foes, dm = this.dotMul();

    // --- krijgers ---
    const bn = this.st.banner;
    for (const f of foes) f.on = 0;
    for (const u of this.allies) if (u.tgt) u.tgt.on++;
    for (const u of this.allies) {
      if (u.dead) continue;
      u.cd -= dt * this.fast() * (1 + S.sSpd / 100); u.swing = Math.max(0, u.swing - dt); u.flash -= dt;
      if (S.regen) this.heal(u, u.max * S.regen / 100 * dt);
      if (this.smart >= 4 && u.hp < u.max * 0.28 && S.regen > 0 && u.type !== 'hero') u.flee = 1;
      if (u.flee && (u.hp > u.max * 0.6 || this.heart.hp < this.heart.max * 0.35)) u.flee = 0;
      if (u.flee) { this.move(u, this.nav(u, { x: u.hx, y: u.hy }), dt, u.spd); continue; }
      let best = null, bs = 1e9;
      for (const f of foes) {
        if (f.dead) continue;
        const hd = rim(f), d = dist(u, f);
        if (bn ? !(dist(bn, f) < 230 || hd < 0.95) : hd > 1.12) continue;
        let s = d;
        if (this.smart) s += f.hp / f.max * 60 * Math.min(1, this.smart / 5) - (f.type === 'trom' || f.type === 'schutter' ? 50 : 0);
        if (u.type === 'shinobi') s -= f.E.reach > 60 || f.boss ? 260 : 0;
        s += (f.on || 0) * (f.boss ? 4 : 16);       // verspreid over meerdere doelen
        if (f === u.tgt) s -= 40;
        if (s < bs) { bs = s; best = f; }
      }
      u.tgt = best;
      if (S.gun && (u.gcd -= dt) <= 0) {
        const g = best && dist(u, best) < 210 ? best : null;
        if (g) { u.gcd = 5; this.shots.push({ x: u.x, y: u.y, t: g, v: 620, dmg: S.gun * dm, k: 'gun', ab: 0.5 }); this.fx('gun', u.x, u.y, u.ang); }
      }
      if (best) {
        const d = dist(u, best);
        if (d < u.reach + best.r) {
          u.ang = Math.atan2(best.y - u.y, best.x - u.x);
          if (u.cd <= 0) { u.cd = u.rate; this.strike(u, best); }
        } else this.move(u, this.nav(u, best), dt, u.spd);
      } else {
        const h = bn ? { x: bn.x + u.hx * 0.45, y: bn.y + u.hy * 0.45 } : { x: u.hx, y: u.hy };
        if (dist(u, h) > 8) this.move(u, this.nav(u, h), dt, u.spd * 0.8);
      }
    }

    // --- vijanden ---
    for (const f of foes) {
      if (f.dead) continue;
      f.flash -= dt; f.swing = Math.max(0, f.swing - dt); f.slow = Math.max(0, f.slow - dt); f.haste = Math.max(0, f.haste - dt);
      if (f.burnT > 0) { f.burnT -= dt; this.hurt(f, f.burn * dt, 1); }
      if (f.poiT > 0 && !f.dead) { f.poiT -= dt; this.hurt(f, f.poi * dt, 1); }
      if (f.dead) continue;
      if (f.kx || f.ky) { f.x += f.kx * dt; f.y += f.ky * dt; f.kx *= 0.9; f.ky *= 0.9; if (Math.abs(f.kx) + Math.abs(f.ky) < 8) f.kx = f.ky = 0; }
      const g = this.gates[f.d], gd = dist(f, g);
      let sl = f.slow > 0 ? 0.55 : 1; if (f.haste > 0) sl *= 1.35;
      if (S.gateAura && gd < 95) this.hurt(f, S.gateAura * dm * dt, 0.5);
      if (S.gateSlow && gd < 95) sl *= 1 - S.gateSlow / 100;
      if (S.trap && gd > 60 && gd < 190 && !inside(f)) {
        this.hurt(f, S.trap * dm * dt, 0.5); sl *= 1 - S.trapSlow / 100;
        if (S.trapStun && !f.net) { f.net = 1; f.stun = f.boss ? 0.5 : S.trapStun; this.fx('net', f.x, f.y); }
      }
      if (f.dead) continue;
      if (f.stun > 0) { f.stun -= dt; continue; }
      f.cd -= dt * (f.haste > 0 ? 1.3 : 1);
      if (f.type === 'trom') for (const o of foes) if (dist(o, f) < 130) o.haste = 0.3;
      if (f.boss) this.bossMove(f, dt);
      // doel kiezen
      let t = null, td = 1e9; const ranged = f.reach > 60, see = ranged ? f.reach : 62;
      if (f.type !== 'sloper') for (const u of this.allies) if (!u.dead) { const d = dist(u, f); if (d < see + f.r && d < td) { td = d; t = u; } }
      const out = !inside(f), climb = f.type === 'kage';
      if (!t && out && !climb && g.hp > 0 && gd < Math.max(f.reach * 0.9, 20) + g.r) t = g;
      if (!t && dist(f, this.heart) < Math.max(f.reach * 0.9, 24) + this.heart.r) t = this.heart;
      if (t) {
        const d = dist(f, t);
        if (d < f.reach + t.r) {
          f.ang = Math.atan2(t.y - f.y, t.x - f.x);
          if (f.cd <= 0) {
            f.cd = f.rate; f.swing = 0.25;
            if (ranged) this.shots.push({ x: f.x, y: f.y, t, v: 300, dmg: f.dmg, k: f.boss ? 'fire' : 'foe', src: f, side: 1 });
            else this.foeHit(f, t, f.dmg);
          }
          continue;
        }
        this.move(f, this.nav(f, t), dt, f.spd * sl); continue;
      }
      const goal = climb ? this.heart : volg(WEG[f.d], f, out && gd > 26);
      this.move(f, goal, dt, f.spd * sl);
    }

    // --- poorten, kasteel, geesten ---
    for (const g of this.gates) {
      if (g.hp > 0) g.hp = Math.min(g.max, g.hp + g.max * S.gateRegen / 100 * dt);
      else if (g.back > 0 && (g.bt += dt) > 8) { g.back--; g.bt = 0; g.hp = g.max * 0.7; this.fx('ring', g.x, g.y, 60); }
    }
    if (S.lastStand && this.lastStand > 0 && this.heart.hp < this.heart.max * 0.3) { this.lastStand--; this.fx('blast', 0, 0, 320); foes.slice().forEach(f => { if (dist(f, this.heart) < 320) { this.hurt(f, 130 * hpScale(this.st.wave), 1); f.kx = f.x * 1.5; f.ky = f.y * 1.5; f.stun = 1.5; } }); }
    if (S.heartBolt && (this.hcd -= dt) <= 0) { const f = this.near(this.heart, 380); if (f) { this.hcd = 3; this.shots.push({ x: 0, y: 0, t: f, v: 420, dmg: S.heartBolt * dm, k: 'ball', splash: 1, ab: 0.5 }); } }
    if (S.bolt && (this.bcd -= dt) <= 0) {
      const live = foes.filter(f => !f.dead && rim(f) < 1.6);
      if (live.length) { this.bcd = 4; for (let i = 0; i <= S.boltN && live.length; i++) { const f = live.splice((R() * live.length) | 0, 1)[0]; this.fx('bolt', f.x, f.y); this.hurt(f, S.bolt * dm, 0.5, 1); } }
    }
    // toren en muurschutters
    const rate = 1.15 / (1 + Math.max(-60, S.tRate) / 100), td = 11 * (1 + S.tDmg / 100);
    if ((this.tcd -= dt * this.fast()) <= 0) {
      const tg = this.nearN(TOWER, 400 * (1 + S.tRange / 100), 1 + S.tArrows);
      if (tg.length) { this.tcd = rate; tg.forEach(f => this.arrow(TOWER, f, td)); }
    }
    for (let i = 0; i < Math.min(4, S.wallArchers); i++) if ((this.wcd[i] -= dt * this.fast()) <= 0) { const p = { x: GATES[i].x * 0.95 + 40, y: GATES[i].y * 0.95 }, f = this.near(p, 230); if (f) { this.wcd[i] = rate * 1.2; this.arrow(p, f, td * 0.7); } }
    // gebieden (pijlenregen)
    for (const z of this.zones) { z.t -= dt; if ((z.tick -= dt) <= 0) { z.tick = 0.3; for (const f of foes) if (!f.dead && dist(f, z) < z.r + f.r) { this.burnFoe(f, S.burn * dm); this.hurt(f, z.dmg * 0.45, 0.3); } } }
    this.zones = this.zones.filter(z => z.t > 0);
    // projectielen
    for (const p of this.shots) {
      const d = dist(p, p.t), s = p.v * dt; p.ang = Math.atan2(p.t.y - p.y, p.t.x - p.x);
      if (d > s + 4) { p.x += (p.t.x - p.x) / d * s; p.y += (p.t.y - p.y) / d * s; if (p.t.dead) { p.life = (p.life || 0) + dt; if (p.life > 0.4) p.dead = 1; } continue; }
      p.dead = 1; this.land(p);
    }
    this.shots = this.shots.filter(p => !p.dead);
    this.separate(this.allies); this.separate(foes);
    this.foes = foes.filter(f => !f.dead); this.allies = this.allies.filter(u => !u.dead);
    this.st.heart = clamp(this.heart.hp / this.heart.max, 0, 1);
    if (this.heart.hp <= 0) return this.finish(false);
    if (!this.queue.length && !this.foes.length) this.finish(true);
    else if (this.t > 240) this.foes.forEach(f => { f.spd = Math.max(f.spd, 90); f.type !== 'kage' && (f.haste = 1); });
  }
  arrow(from, f, dmg) { const S = this.S; this.shots.push({ x: from.x, y: from.y, t: f, v: 520, k: S.burn > 0 ? 'burn' : 'arrow', dmg: dmg * (this.R() * 100 < S.tCrit ? 2 : 1), tower: 1, ab: 0 }); this.fx('shoot', from.x, from.y); }
  land(p) {
    const S = this.S, t = p.t;
    if (p.side) { if (t.gate || t.heart) this.foeHit(p.src, t, p.dmg); else this.hurtAlly(t, p.dmg, p.src); return; }
    if (t.dead) return;
    const dm = this.dotMul();
    if (p.tower) { this.burnFoe(t, S.burn * dm); if (this.R() * 100 < S.slowHit) t.slow = 1.5; }
    if (p.tower && S.tPierce) this.foes.filter(o => o !== t && !o.dead && dist(o, t) < 70).slice(0, S.tPierce).forEach(o => { this.burnFoe(o, S.burn * dm); this.hurt(o, p.dmg * 0.8, 0.3); });
    const sp = p.splash ? 70 : p.tower ? S.tSplash : 0;
    if (sp) { this.fx('blast', t.x, t.y, 48); this.foes.forEach(o => { if (o !== t && !o.dead && dist(o, t) < 60) this.hurt(o, p.dmg * sp / 100, 0.3); }); }
    this.hurt(t, p.dmg, p.ab || 0);
  }
  foeHit(f, t, v) {
    if (t.gate) {
      const S = this.S; t.hp -= v * (1 - S.gateArm / 100); this.fx('wood', t.x, t.y);
      if (S.gateReflect && f && !f.dead && dist(f, t) < 80) this.hurt(f, S.gateReflect * this.dotMul(), 0.5);
      if (t.hp <= 0) { t.hp = 0; this.fx('gatefall', t.x, t.y, t.n); }
    } else if (t.heart) { t.hp -= v; this.fx('hearthit', f ? f.x : 0, f ? f.y : 0); } else this.hurtAlly(t, v, f);
  }
  bossMove(f, dt) {
    if ((f.sp -= dt) > 0) return; f.sp = 7;
    const close = this.allies.filter(u => dist(u, f) < 115);
    if (f.E.slam && close.length) { this.fx('blast', f.x, f.y, 115); close.forEach(u => { this.hurtAlly(u, f.dmg * 0.8, f); const d = dist(u, f) || 1; u.x += (u.x - f.x) / d * 26; u.y += (u.y - f.y) / d * 26; }); }
    if (f.E.summon && this.foes.length < 40) for (let i = 0; i < 3; i++) this.addFoe('bandiet', f.d, f.x + (i - 1) * 32, f.y + 20);
  }
  near(p, r) { return this.nearN(p, r, 1)[0]; }
  nearN(p, r, n) { return this.foes.filter(f => !f.dead && dist(p, f) < r).sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y)).slice(0, n); }
  separate(L) {
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], b = L[j], dx = b.x - a.x, dy = b.y - a.y, m = (a.r + b.r) * 0.95, d2 = dx * dx + dy * dy;
      if (d2 < m * m) { const d = Math.sqrt(d2) || 0.1, p = (m - d) / 2 * 0.35, nx = d2 ? dx / d : 1, ny = dy / d; a.x -= nx * p; a.y -= ny * p; b.x += nx * p; b.y += ny * p; }
    }
  }
  finish(win) {
    const st = this.st, S = this.S, g = this.gain, w = st.wave;
    this.done = { win, wave: w };
    if (!win) { st.over = true; return; }
    const clean = this.heart.hp >= this.heart0 - 1;
    const intr = Math.min(80, Math.floor(st.coins * S.interest / 100));
    const base = Math.round((22 + w * 3.5 + S.coinWave) * (1 + S.coinPct / 100)) + intr;
    const wis = Math.round((2 + Math.floor(w / 5) + S.wisWave + g.wis) * (1 + S.wisPct / 100));
    const du = S.unityWave * 0.8 - 1.5 - w / 6 - Math.min(4, g.lost * 0.4) + (clean ? 2 : 0) + (this.info.boss ? 4 : 0);
    const kc = Math.round(g.coins);
    st.coins += base + kc; st.wis += wis; const u0 = st.unity; st.unity = clamp(st.unity + du, 0, 100);
    st.heart = clamp(st.heart + (8 + S.heartRegen) / 100, 0, 1);
    st.temps = st.temps.map(t => [t[0] - 1, t[1]]).filter(t => t[0] > 0);
    if (w === FINAL) st.won = true;
    st.wave++;
    Object.assign(this.done, { base, kc, wis, du: st.unity - u0, clean, lost: g.lost, kills: g.kills, boss: this.info.boss });
    const r = rng(st.seed + st.wave * 101)();
    if (st.wave === 2 || (st.wave > 3 && r < 0.6)) st.event = pickEvent(st, 'prep', this.R);
  }
}
