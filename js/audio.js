// Klein synthesizertje: trommels, staal en een gestemde snaar. Geen geluidsbestanden nodig.
'use strict';
const snd = { ac: null, on: true, last: {} };
try { snd.on = localStorage.getItem('sakuramura-geluid') !== 'uit'; } catch {}
function wake() { if (!snd.on) return; try { snd.ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (snd.ac.state === 'suspended') snd.ac.resume(); } catch {} }
function tone(f, d, v, type = 'sine', f2 = f, at = 0) {
  const a = snd.ac, t = a.currentTime + at, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(a.destination); o.start(t); o.stop(t + d);
}
function hiss(d, v, hz) {
  const a = snd.ac, n = a.sampleRate * d | 0, b = a.createBuffer(1, n, a.sampleRate), q = b.getChannelData(0); for (let i = 0; i < n; i++) q[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = hz; g.gain.value = v; s.connect(f).connect(g).connect(a.destination); s.start();
}
const koto = (L, v = 0.09) => L.forEach((n, i) => tone(293.66 * 2 ** (n / 12), 0.7, v, 'triangle', undefined, i * 0.09));
const taiko = (v = 0.35) => { tone(120, 0.35, v, 'sine', 48); hiss(0.05, v * 0.5, 900); };
const SFX = {
  slash: [70, () => { hiss(0.06, 0.1, 4200); tone(1900 + Math.random() * 700, 0.05, 0.018, 'square'); }], shoot: [90, () => hiss(0.08, 0.07, 1800)], gun: [90, () => hiss(0.18, 0.3, 700)],
  wood: [130, () => tone(170, 0.09, 0.14, 'triangle', 80)], gatefall: [300, () => { hiss(0.5, 0.5, 300); taiko(0.4); }], hearthit: [160, () => taiko(0.2)], blast: [120, () => { hiss(0.35, 0.35, 260); tone(90, 0.4, 0.25, 'sine', 35); }],
  bolt: [200, () => hiss(0.4, 0.4, 1400)], ring: [200, () => { taiko(0.45); }], boss: [500, () => { [0, 0.28, 0.5].forEach(t => tone(95, 0.45, 0.45, 'sine', 40, t)); }], smoke: [200, () => hiss(0.4, 0.25, 600)],
  buy: [30, () => koto([0, 7])], fork: [30, () => koto([0, 5, 7, 12])], open: [30, () => koto([0, 5, 7, 12, 17])], tap: [30, () => tone(520, 0.05, 0.04, 'triangle')], no: [80, () => tone(150, 0.14, 0.09, 'triangle', 110)],
  good: [30, () => koto([0, 7, 12, 14])], bad: [30, () => koto([7, 1, 0], 0.1)], win: [30, () => { taiko(0.3); koto([0, 5, 7, 12, 14, 19]); }], lose: [30, () => { taiko(0.4); koto([12, 8, 7, 1, 0]); }], start: [30, () => { [0, 0.2, 0.4, 0.5].forEach(t => tone(120, 0.35, 0.35, 'sine', 48, t)); }],
};
function sfx(k) { const s = SFX[k]; if (!s || !snd.on || !snd.ac || snd.ac.state !== 'running') return; const n = performance.now(); if (n - (snd.last[k] || -1e9) < s[0]) return; snd.last[k] = n; try { s[1](); } catch {} }
