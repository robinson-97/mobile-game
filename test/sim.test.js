// Controleert de inhoud en speelt automatisch potjes om de balans te meten.
// Gebruik: node test/sim.test.js [aantal potjes per speelstijl] [speelstijl]
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const src = f => fs.readFileSync(path.join(__dirname, '../js', f), 'utf8');
const sim = src('sim.js');
const G = vm.runInThisContext(`(()=>{${src('dorp.js')}\n${src('data.js')}\n${sim}\nreturn {STAT,BUILDINGS,BIDS,LINKS,EVENTS,ABILITIES,newState,stats,cost,canPay,upgrade,pendingFork,chooseFork,unlock,repair,repairCost,Battle,resolveEvent,pickEvent,waveInfo,rng,fxText,evCoins,level}})()`);

// 1. elke statistiek bestaat, en wordt ook echt gebruikt in de spelregels
const used = new Set(), check = fx => Object.keys(fx).forEach(k => { assert(G.STAT[k], 'onbekend: ' + k); used.add(k); });
let options = 0;
for (const b of Object.values(G.BUILDINGS)) for (const t of b.tracks) { check(t[3]); for (const j of [5, 6]) for (const o of t[j]) { check(o[2]); options++; } }
G.LINKS.forEach(l => check(l[4]));
for (const e of G.EVENTS) for (const o of e.o) for (const r of [o.g, o.b]) if (r) { check(r[1].perm || {}); check(r[1].temp?.[1] || {}); assert(!o.p || o.b, e.id); }
for (const k in G.STAT) { assert(used.has(k), 'nergens te krijgen: ' + k); assert(new RegExp(`S\\.${k}\\b`).test(sim), 'zonder werking: ' + k); }
console.log(`Inhoud klopt: ${G.BIDS.length} gebouwen, ${G.BIDS.length * 30} niveaus, ${options} splitsingsopties, ${G.LINKS.length} verbanden, ${G.EVENTS.length} gebeurtenissen`);

// 2. automatische spelers
const play = (style, seed, max = 31) => {
  const R = G.rng(seed), st = G.newState(seed); let crit = 0;
  while (!st.over && st.wave <= max) {
    if (st.event) { const n = G.EVENTS.find(e => e.id === st.event).o.length; for (let i = 0, o = (R() * n) | 0; i < n; i++) if (G.resolveEvent(st, st.event, (o + i) % n, null, R)) break; st.event = null; }
    if (style !== 'niets') {
      if (st.heart < 0.6) G.repair(st);
      for (let n = 0; n < 60; n++) {
        const S = G.stats(st), opts = [];
        for (const b of G.BIDS) {
          if (!st.b[b].open) { if (G.unlock(st, b)) n++; continue; }
          for (let i = 0; i < 3; i++) { while (G.pendingFork(st, b, i) >= 0) G.chooseFork(st, b, i, R() < 0.5 ? 0 : 1); if (st.b[b].t[i] < 10) { const c = G.cost(st, b, i, S); if (G.canPay(st, c)) opts.push([b, i, c.c]); } }
        }
        if (!opts.length) break;
        let o = opts[(R() * opts.length) | 0];
        if (style === 'gericht') { // focust op leger, eten, wapens en inkomsten
          const P = [['dojo', 2], ['eethuis', 0], ['dojo', 0], ['markt', 0], ['smederij', 0], ['smederij', 1], ['eethuis', 1], ['toren', 0], ['kasteel', 0]];
          const good = opts.filter(q => P.some(p => p[0] === q[0] && p[1] === q[1])); if (good.length) o = good.sort((a, b) => a[2] - b[2])[0]; }
        G.upgrade(st, o[0], o[1]);
      }
    }
    const B = new G.Battle(st, R); let ev = false;
    while (!B.done) {
      B.step(1 / 30); B.out.length = 0;
      if (style !== 'niets') { if (B.foes.length > 5) { B.ability('kreet'); B.ability('damp'); B.ability('wind'); const f = B.foes[0]; if (f && Math.hypot(f.x, f.y) < 550) { B.ability('regen', f.x, f.y); B.ability('schaduw', f.x, f.y); } }
        if (!ev && B.t > B.eventAt) { ev = true; const id = G.pickEvent(st, 'battle', R); G.resolveEvent(st, id, (R() * 2) | 0, B, R); } }
      assert(Number.isFinite(B.heart.hp) && B.t < 900, 'gevecht loopt vast');
      for (const u of [...B.allies, ...B.foes]) assert(Number.isFinite(u.x + u.y + u.hp), 'NaN bij ' + u.type);
    }
    assert(Number.isFinite(st.coins + st.wis + st.unity)); (play.t ||= []).push(B.t);
  }
  return st;
};
const N = +process.argv[2] || 12;
for (const s of process.argv[3] ? [process.argv[3]] : ['niets', 'willekeurig', 'gericht']) {
  play.t = []; const t0 = Date.now(), rs = Array.from({ length: N }, (_, i) => play(s, i + 1)), w = rs.map(r => r.wave).sort((a, b) => a - b);
  console.log(s.padEnd(12), 'eindgolf mediaan', w[N >> 1], 'spreiding', w[0], '-', w[N - 1], '| golf 30 gehaald', rs.filter(r => r.won).length + '/' + N, '| eenheid', Math.round(rs.reduce((a, r) => a + r.unity, 0) / N), '| golfduur', Math.round(play.t.reduce((a, c) => a + c, 0) / play.t.length) + 's', '|', Date.now() - t0 + 'ms');
}
