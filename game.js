{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const SLEUTEL = 'draaijaar-v1';
const MUZIEK = {alles: 'Alles', nl: 'Nederlands', oud: 'Tot 1990', nieuw: 'Vanaf 1990'};
const DOEL = {5: '5 platen', 8: '8 platen', 10: '10 platen'};
const BRON = {app: 'YouTube-app', spel: 'In het spel'};
const UITLEG = {
  spel: 'Je ziet geen titel tijdens het raden. Er kan reclame komen, omdat YouTube je Premium in de browser niet altijd herkent.',
  app: 'Zonder reclame met je Premium-account. Start de plaat en kom terug, de muziek speelt door. YouTube toont wel de titel, dus het gaat om het jaar. Stopt de muziek? Zet in de YouTube-app bij Instellingen achtergrondafspelen op altijd aan.'};
const KLEUR = {1950: '#7a2e1f', 1960: '#a3470a', 1970: '#8a5a00', 1980: '#a81766', 1990: '#5b2a9d', 2000: '#1f4bb8', 2010: '#0a6a66', 2020: '#35102b'};
const kleur = j => KLEUR[Math.floor(j / 10) * 10] || '#35102b';

let O = {namen: [''], muziek: 'alles', doel: '5', bron: 'app', gezien: [], record: 0};
let S = null; // lopend spel
let kapot = new Set(); // platen die YouTube niet wil afspelen
try {
  const d = JSON.parse(localStorage.getItem(SLEUTEL) || '{}');
  Object.assign(O, d.O); S = d.S || null;
} catch {}
const bewaar = () => { try { localStorage.setItem(SLEUTEL, JSON.stringify({O, S})); } catch {} };
const lied = id => SONGS.find(s => s.id === id);
if (S && ![S.nu, ...S.spelers.flatMap(p => p.stapel)].every(lied)) S = null;

document.querySelectorAll('[data-schijf]').forEach(e => e.innerHTML =
  `<svg class="schijf" viewBox="0 0 200 200"><circle cx="100" cy="100" r="99" fill="#35102b"/>
  ${[90, 80, 70].map(r => `<circle cx="100" cy="100" r="${r}" fill="none" stroke="#fff" stroke-opacity=".17"/>`).join('')}
  <g class="rond"><circle cx="100" cy="100" r="99" fill="none"/><path d="M100 14a86 86 0 0 1 61 25L140 60a57 57 0 0 0-40-17zM100 186a86 86 0 0 1-61-25l21-21a57 57 0 0 0 40 17z" fill="#fff" fill-opacity=".14"/>
  <circle cx="100" cy="100" r="60" fill="#ffc93c"/><path d="M40 100a60 60 0 0 0 120 0z" fill="#f6a9c6"/></g>
  <path class="tek" d="M86 74v52l44-26z" fill="#35102b"/></svg>`);
const teken = speelt => { document.querySelector('#plaat .tek').setAttribute('d', speelt ? 'M80 76h14v48H80zM106 76h14v48h-14z' : 'M86 74v52l44-26z'); };

let toastT;
function toast(t) { $('toast').textContent = t; $('toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(() => $('toast').hidden = true, 3800); }
function toon(id) { for (const s of ['start', 'spel', 'einde']) $(s).hidden = s !== id; scrollTo(0, 0); }

/* ---------- YouTube ---------- */
let yt = null, klaar = false, geladen = null, ooit = false, wachtT, embedKan = true;
const inApp = () => O.bron === 'app' || !embedKan;
function naarApp(reden) {
  if (!embedKan) return;
  embedKan = false; clearTimeout(wachtT);
  if (O.bron === 'spel' && S) { toast(reden); if (!$('spel').hidden) speelscherm(); }
  opties();
}
let apiGevraagd = false;
function laadApi() {
  if (apiGevraagd) return; apiGevraagd = true;
  const s = document.createElement('script');
  s.src = 'https://www.youtube.com/iframe_api';
  s.onerror = () => naarApp('Hier speelt de muziek via de YouTube-app.');
  document.head.append(s);
}
window.onYouTubeIframeAPIReady = () => { if (S && !inApp()) plaatOp(false); };
const GEEN = 'De speler start hier niet. De muziek gaat via de YouTube-app.';
function plaatOp(meteen) {
  if (inApp() || !S) return;
  if (!window.YT?.Player) return laadApi();
  if (!yt) {
    geladen = S.nu;
    wachtT = setTimeout(() => naarApp(GEEN), 12000);
    yt = new YT.Player('yt', {videoId: S.nu, width: '100%', height: '100%',
      playerVars: {controls: 0, playsinline: 1, rel: 0, disablekb: 1, fs: 0, iv_load_policy: 3, ...(/^http/.test(location.origin) && {origin: location.origin})},
      events: {
        onReady() { klaar = true; clearTimeout(wachtT); if (S && geladen !== S.nu) plaatOp(false); else status(); },
        onStateChange: e => {
          if (e.data === 1) { ooit = true; clearTimeout(wachtT); }
          if (e.data === 0) { yt.seekTo(0); yt.playVideo(); }
          status(e.data);
        },
        onError: e => {
          if (e.data === 153) return naarApp(GEEN);
          if (!S || S.fase === 'onthuld') return;
          kapot.add(S.nu); pakPlaat(); bewaar(); toast('Die plaat mag hier niet spelen. Je krijgt een andere.');
          speelscherm(); plaatOp(true);
        }}});
    return;
  }
  if (!klaar || geladen === S.nu) return;
  geladen = S.nu;
  if (meteen && ooit) yt.loadVideoById(S.nu); else yt.cueVideoById(S.nu);
  status(3);
  clearTimeout(wachtT); wachtT = setTimeout(() => status(), 4000);
}
function status(st) {
  if (!S || S.fase === 'onthuld') return;
  const app = inApp();
  if (st === undefined) st = klaar && yt?.getPlayerState ? yt.getPlayerState() : null;
  const speelt = !app && st === 1;
  $('draaier').classList.toggle('draait', speelt); teken(speelt);
  $('status').textContent = S.hint ? `Uit de jaren ${Math.floor(lied(S.nu).jaar / 10) * 10}` :
    app ? 'Tik op de plaat. YouTube gaat open.' : speelt ? 'Welk jaar is dit?' : st === 3 || !klaar ? 'Plaat wordt opgezet' : 'Tik op de plaat';
  $('pauze').hidden = $('spoel').hidden = app || !ooit;
  $('pauze').textContent = speelt ? 'Pauze' : 'Speel';
}
$('pauze').onclick = () => yt.getPlayerState() === 1 ? yt.pauseVideo() : yt.playVideo();
$('spoel').onclick = () => { yt.seekTo(yt.getCurrentTime() + 20, true); yt.playVideo(); };

let slot;
const wakker = async () => { try { if (S && !inApp() && (!slot || slot.released)) slot = await navigator.wakeLock.request('screen'); } catch {} };
document.addEventListener('visibilitychange', () => { if (!document.hidden) wakker(); });

// Open de echte YouTube-app: in een browservenster stopt de muziek zodra je teruggaat.
// Binnen claude.ai (een frame) zijn alleen gewone weblinks toegestaan.
const UA = navigator.userAgent, frame = window.top !== window;
const ANDROID = /Android/.test(UA), IOS = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
function appLink(id) {
  const web = 'https://www.youtube.com/watch?v=' + id, a = $('applink'), direct = !frame && (ANDROID || IOS);
  a.href = !direct ? web : ANDROID
    ? `intent://www.youtube.com/watch?v=${id}#Intent;scheme=https;package=com.google.android.youtube;S.browser_fallback_url=${encodeURIComponent(web)};end`
    : 'youtube://www.youtube.com/watch?v=' + id;
  if (direct) a.removeAttribute('target'); else a.target = '_blank';
}

/* ---------- spelverloop ---------- */
const FILTER = {alles: () => true, nl: s => s.nl, oud: s => s.jaar < 1990, nieuw: s => s.jaar >= 1990};
function schud(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function trek() {
  if (!S.bak.length) { // opnieuw schudden, zonder de platen die al ergens liggen
    const ligt = new Set([S.nu, ...S.spelers.flatMap(p => p.stapel)]);
    const over = SONGS.filter(FILTER[S.muziek]).map(s => s.id).filter(id => !ligt.has(id) && !kapot.has(id));
    S.bak = schud(over).sort((a, b) => O.gezien.includes(b) - O.gezien.includes(a)); // achteraan pakken: ongehoord eerst
  }
  return S.bak.pop();
}
function pakPlaat() {
  let id; do id = trek(); while (id && kapot.has(id));
  if (!id) return false;
  S.nu = id; S.plek = null; S.gok = null; S.hint = false; S.fase = 'kies';
  O.gezien = [...O.gezien.filter(x => x !== id), id].slice(-Math.floor(SONGS.length * .8));
  return true;
}
const speler = () => S.spelers[S.beurt];
const solo = () => S.spelers.length === 1;

$('begin').onclick = () => {
  const namen = O.namen.map((n, i) => n.trim() || `Speler ${i + 1}`);
  S = {muziek: O.muziek, doel: +O.doel, beurt: 0, levens: 3, bak: [], nu: null, spelers: namen.map(naam => ({naam, stapel: [], naalden: 1}))};
  for (const p of S.spelers) p.stapel.push(trek());
  pakPlaat(); bewaar(); hervat(true);
};
$('verder').onclick = () => hervat(true);
function hervat(meteen) { toon('spel'); S.fase === 'onthuld' ? onthul() : speelscherm(); plaatOp(meteen); wakker(); }

const rug = (s, nieuw) => `<div class="rug${nieuw ? ' nieuw' : ''}" style="background:${kleur(s.jaar)}"><span class="jaar">${s.jaar}</span><div><b>${esc(s.titel)}</b><i>${esc(s.artiest)}</i></div></div>`;
function kop() {
  const p = speler();
  $('wie').textContent = p.naam;
  $('naalden').textContent = `${p.naalden} ${p.naalden === 1 ? 'naald' : 'naalden'}`;
  $('stand').innerHTML = solo() ? `<span class="nu">${p.stapel.length} ${p.stapel.length === 1 ? 'plaat' : 'platen'}</span><span>${S.levens} ${S.levens === 1 ? 'leven' : 'levens'}</span><span>Record ${O.record}</span>`
    : S.spelers.map((q, i) => `<span class="${i === S.beurt ? 'nu' : ''}">${esc(q.naam)} ${q.stapel.length}/${S.doel}</span>`).join('');
}
function speelscherm() {
  kop();
  const p = speler(), app = inApp();
  $('onthul').hidden = true;
  $('draaier').className = app ? 'app' : '';
  $('applink').hidden = !app; appLink(S.nu);
  $('ruil').disabled = !p.naalden; $('hint').disabled = !p.naalden || S.hint;
  status(); stapel(); onder();
}
function stapel() {
  const st = speler().stapel.map(lied);
  const gleuf = i => `<li class="gleuf"><button data-plek="${i}" class="${S.plek === i ? 'hier' : ''}" aria-pressed="${S.plek === i}">${S.plek === i ? 'Hier komt de nieuwe plaat' :
    i === 0 ? 'Ouder' : i === st.length ? 'Nieuwer' : 'Ertussen'}</button></li>`;
  $('stapel').innerHTML = gleuf(0) + st.map((s, i) => `<li>${rug(s)}</li>` + gleuf(i + 1)).join('');
}
function grenzen() {
  const st = speler().stapel.map(lied), nu = new Date().getFullYear();
  return [S.plek ? st[S.plek - 1].jaar : Math.min(1950, st[0].jaar), S.plek < st.length ? st[S.plek].jaar : nu];
}
function onder() {
  if (S.plek === null) { $('onder').innerHTML = '<button class="hoofd" disabled>Kies een plek in je stapel</button>'; return; }
  const [a, b] = grenzen();
  $('onder').innerHTML = `<div class="gok"><label for="jaargok">Gok het jaar voor een naald</label><output id="gokuit"></output></div>
    <input type="range" id="jaargok" min="${a}" max="${b}" value="${S.gok ?? Math.round((a + b) / 2)}"><button class="hoofd" id="leg">Leg de plaat neer</button>`;
  const uit = () => $('gokuit').textContent = S.gok ?? 'geen gok'; uit();
  const kies = () => { S.gok = +$('jaargok').value; uit(); bewaar(); };
  $('jaargok').oninput = kies; $('jaargok').onclick = kies;
  $('leg').onclick = leg;
}
$('stapel').onclick = e => {
  const b = e.target.closest('[data-plek]'); if (!b || S.fase !== 'kies') return;
  S.plek = +b.dataset.plek; S.gok = null; bewaar(); stapel(); onder();
  const h = document.querySelector('.hier'); h.focus({preventScroll: true});
  // houd de gekozen plek boven de vaste balk
  const over = h.getBoundingClientRect().bottom + 12 - $('onder').getBoundingClientRect().top;
  if (over > 0) scrollBy({top: over, behavior: 'smooth'});
};
$('ruil').onclick = () => { const p = speler(); if (!p.naalden) return; p.naalden--; if (!pakPlaat()) { p.naalden++; return toast('De platenbak is leeg.'); } bewaar(); speelscherm(); plaatOp(true); };
$('hint').onclick = () => { const p = speler(); if (!p.naalden || S.hint) return; p.naalden--; S.hint = true; bewaar(); speelscherm(); };

function leg() {
  const p = speler(), s = lied(S.nu), i = S.plek, st = p.stapel.map(lied);
  const goed = (i === 0 || st[i - 1].jaar <= s.jaar) && (i === st.length || s.jaar <= st[i].jaar);
  const raak = S.gok !== null && Math.abs(S.gok - s.jaar) <= 1;
  if (goed) p.stapel.splice(i, 0, s.id); else if (solo()) S.levens--;
  if (raak) p.naalden++;
  if (solo()) O.record = Math.max(O.record, p.stapel.length);
  S.fase = 'onthuld'; S.uitslag = {goed, raak}; bewaar(); onthul(); scrollTo(0, 0);
}
const winnaar = () => solo() ? S.levens <= 0 : speler().stapel.length >= S.doel;
function onthul() {
  const s = lied(S.nu), {goed, raak} = S.uitslag; kop();
  $('draaier').className = 'open' + (inApp() ? ' app' : '');
  $('onthul').hidden = false;
  const url = 'https://www.youtube.com/watch?v=' + s.id;
  $('onthul').innerHTML = `<div class="hoes" style="background:${kleur(s.jaar)}"><div><h3>${esc(s.titel)}</h3><span>${esc(s.artiest)}</span></div><span class="jaar">${s.jaar}</span></div>
    <p class="oordeel">${goed ? 'Goed gelegd' : 'Verkeerde plek'}</p>
    <p>${goed ? 'Deze plaat is van jou.' : solo() ? `De plaat gaat weg. ${S.levens ? `Je hebt nog ${S.levens} ${S.levens === 1 ? 'leven' : 'levens'}.` : 'Je levens zijn op.'}` : 'De plaat gaat weg.'}
    ${S.gok === null ? '' : raak ? ` Je gokte ${S.gok} en verdient een naald.` : ` Je gokte ${S.gok}.`}</p>
    <a href="${url}" target="_blank" rel="noopener" style="color:inherit;display:inline-block;padding:10px 0;font-weight:700">Bekijk op YouTube</a>`;
  $('stapel').innerHTML = speler().stapel.map(lied).map(x => `<li style="margin-bottom:4px">${rug(x, x.id === s.id)}</li>`).join('');
  const volg = S.spelers[(S.beurt + 1) % S.spelers.length];
  $('onder').innerHTML = `<button class="hoofd" id="volgende">${winnaar() ? 'Naar de uitslag' : solo() ? 'Volgende plaat' : `Nu ${esc(volg.naam)}`}</button>`;
  $('volgende').onclick = () => {
    if (winnaar()) return einde();
    S.beurt = (S.beurt + 1) % S.spelers.length;
    if (!pakPlaat()) return einde('De platenbak is leeg');
    bewaar(); toon('spel'); speelscherm(); plaatOp(true);
  };
}
function einde(reden) {
  stil();
  const r = [...S.spelers].sort((a, b) => b.stapel.length - a.stapel.length || b.naalden - a.naalden), een = solo();
  const n = r[0].stapel.length;
  $('einde').innerHTML = `<div class="poster" aria-hidden="true">${document.querySelector('#start [data-schijf]').innerHTML}</div>
    <h1>${een ? `${n} ${n === 1 ? 'plaat' : 'platen'}` : `${esc(r[0].naam)} wint`}</h1><p>${reden ? reden + '. ' : ''}${een ? (n >= O.record ? 'Dit is je hoogste stapel tot nu toe.' : `Je record staat op ${O.record}.`) : 'De stapels aan het eind:'}</p>
    ${een ? '' : `<ol class="rang">${r.map(p => `<li><span>${esc(p.naam)}</span><span>${p.stapel.length}</span></li>`).join('')}</ol>`}
    <button class="hoofd" id="weer">Speel nog een keer</button><button id="terug">Andere instellingen</button>`;
  S = null; bewaar(); toon('einde');
  $('weer').onclick = () => $('begin').click(); $('terug').onclick = naarStart;
}
function stil() { try { yt?.pauseVideo?.(); } catch {} try { slot?.release(); } catch {} clearTimeout(wachtT); }
function naarStart() { stil(); opties(); toon('start'); }
$('stop').onclick = () => $('stopvraag').showModal();
$('stopNee').onclick = () => $('stopvraag').close();
$('stopJa').onclick = () => { $('stopvraag').close(); S = null; bewaar(); naarStart(); };

/* ---------- startscherm ---------- */
function keuze(vak, naam, lijst, na) {
  $(vak).innerHTML = Object.entries(lijst).map(([k, v]) => `<label><input type="radio" name="${naam}" value="${k}"${String(O[naam]) === k ? ' checked' : ''}><span>${v}</span></label>`).join('');
  $(vak).onchange = e => { O[naam] = e.target.value; bewaar(); na?.(); };
}
function spelers() {
  $('spelers').innerHTML = O.namen.map((n, i) => `<div class="speler"><input id="naam${i}" maxlength="14" autocomplete="off" aria-label="Naam speler ${i + 1}" placeholder="Speler ${i + 1}" value="${esc(n)}">${O.namen.length > 1 ? `<button data-weg="${i}" aria-label="Haal speler ${i + 1} weg">×</button>` : ''}</div>`).join('');
  $('erbij').hidden = O.namen.length >= 8;
  $('soloUitleg').hidden = O.namen.length > 1; $('fDoel').hidden = O.namen.length < 2;
}
$('spelers').oninput = e => { O.namen[+e.target.id.slice(4)] = e.target.value; bewaar(); };
$('spelers').onclick = e => { const w = e.target.dataset.weg; if (w !== undefined) { O.namen.splice(+w, 1); bewaar(); spelers(); } };
$('erbij').onclick = () => { O.namen.push(''); bewaar(); spelers(); $('naam' + (O.namen.length - 1)).focus(); };
function opties() {
  spelers(); $('verder').hidden = !S;
  keuze('kMuziek', 'muziek', MUZIEK); keuze('kDoel', 'doel', DOEL);
  const u = () => { $('bronUitleg').textContent = UITLEG[inApp() ? 'app' : 'spel']; if (O.bron === 'spel') laadApi(); };
  keuze('kBron', 'bron', embedKan ? BRON : {app: BRON.app}, u);
  if (!embedKan) $('kBron').querySelector('input').checked = true;
  u();
}
opties();
}
