// Alle inhoud van het spel: gebouwen, paden, splitsingen, verbanden, vijanden en gebeurtenissen.
// Teksten met getallen worden uit de effecten zelf gemaakt (fxText), zodat ze altijd kloppen.
'use strict';

// sleutel: [omschrijving, eenheid]. Eenheid '%' = procent, '' = vast getal.
const STAT = {
  sHp: ['levens samoerai', '%'], sDmg: ['schade samoerai', '%'], sSpd: ['aanvalssnelheid', '%'], sMove: ['loopsnelheid', '%'],
  sArm: ['pantser samoerai', '%'], crit: ['kans op voltreffer', '%'], critDmg: ['schade voltreffer', '%'], dodge: ['ontwijken', '%'],
  cleave: ['zwaaischade aan omstanders', '%'], reach: ['bereik wapens', ''], regen: ['genezing per seconde', '%'], lifesteal: ['levens stelen', '%'],
  shield: ['startschild', '%'], thorns: ['schade teruggekaatst', '%'], knock: ['kans op wegslaan', '%'], rage: ['schade onder halve levens', '%'],
  counter: ['tegenaanval na ontwijken', '%'], expose: ['extra schade per treffer op zelfde doel', '%'], gateFight: ['schade dicht bij een poort', '%'],
  armorBreak: ['vijandelijk pantser genegeerd', '%'], execute: ['afmaken onder deze levens', '%'], bossDmg: ['schade tegen bazen', '%'],
  revive: ['kans om op te staan', '%'], secondWind: ['eenmalige genezing bij nood', '%'], lastBreath: ['dodelijke klap overleven per golf', 'x'],
  healKill: ['genezing per verslagen vijand', '%'], gun: ['schade haakbusschot elke 5 s', ''],
  count: ['samoerai', ''], yari: ['speerdragers', ''], ronin: ['ronin', ''], ninja: ['shinobi', ''], militia: ['gewapende boeren', ''], hero: ['zwaardheilige', ''],
  nDmg: ['schade shinobi', '%'],
  tDmg: ['schade torenpijlen', '%'], tRate: ['schietsnelheid toren', '%'], tRange: ['bereik toren', '%'], tArrows: ['extra pijlen per schot', ''],
  tPierce: ['extra doorboorde vijanden', ''], tCrit: ['kans op dubbele pijlschade', '%'], tSplash: ['ontploffing rond inslag', '%'], wallArchers: ['schutters op de poorten', ''],
  burn: ['brandschade per seconde', ''], burnSpread: ['kans dat vuur overslaat', '%'], burnMelee: ['brandschade door zwaarden', ''],
  poison: ['gifschade per seconde', ''], poisonSpread: ['kans dat gif overslaat', '%'], slowHit: ['kans op vertragen', '%'],
  gateHp: ['levens poorten', '%'], gateArm: ['minder schade aan poorten', '%'], gateRegen: ['poortherstel per seconde', '%'], gateReflect: ['stekelschade per klap', ''],
  gateAura: ['schade per seconde bij poorten', ''], gateSlow: ['vertraging bij poorten', '%'], gateBack: ['kapotte poort herrijst per golf', 'x'],
  heartHp: ['levens kasteel', '%'], heartRegen: ['kasteelherstel na elke golf', '%'], heartBolt: ['schade kasteelkanon elke 3 s', ''], lastStand: ['schokgolf als kasteel bijna valt', 'x'],
  abPow: ['kracht van bevelen', '%'], abCd: ['kortere wachttijd bevelen', '%'], abDur: ['duur strijdkreet', '%'], abEcho: ['kans dat bevel direct herlaadt', '%'], bannerPow: ['schade rond de banier', '%'],
  coinWave: ['munten per golf', ''], coinPct: ['alle munten', '%'], coinKill: ['munten per vijand', '%'], coinBoss: ['munten per baas', ''], interest: ['rente over je munten', '%'], goldChance: ['kans op driedubbele buit', '%'],
  discount: ['korting op upgrades', '%'], wisWave: ['wijsheid per golf', ''], wisPct: ['alle wijsheid', '%'], wisBoss: ['wijsheid per baas', ''], wisKill: ['kans op wijsheid per vijand', '%'], wisDmg: ['schade per wijsheid op voorraad (max 40%)', '%'],
  unityWave: ['eenheid per golf', ''], unityPow: ['effect van eenheid', '%'], luck: ['geluk bij keuzes', '%'],
  bolt: ['bliksemschade elke 4 s', ''], boltN: ['extra bliksemdoelen', ''],
  trap: ['valschade per seconde', ''], trapSlow: ['vertraging in vallen', '%'], trapStun: ['netten: seconden vast', ''],
  eDmg: ['schade van vijanden', '%'], eHp: ['levens van vijanden', '%'], eSlow: ['vijanden trager', '%'], bribe: ['vijanden die wegblijven', '%'],
};
const BAD_IF_POSITIVE = { eDmg: 1, eHp: 1 };
const nf = v => String(Math.round(v * 100) / 100).replace('.', ',');
function fxPart(k, v) {
  const [n, u] = STAT[k];
  return (v > 0 ? '+' : '−') + nf(Math.abs(v)) + u + ' ' + n;
}
const fxText = fx => Object.entries(fx).map(([k, v]) => fxPart(k, v)).join(', ');

// Pad: [kanji, naam, uitleg, effect per niveau, basisprijs, splitsing op 3, splitsing op 7]
// Splitsing: twee opties [naam, sfeer, effecten]
const BUILDINGS = {
  kasteel: { k: '城', n: 'Kasteel', d: 'Het hart van het dorp. Valt het kasteel, dan valt alles.', open: true, tracks: [
    ['石', 'Fundament', 'Een kasteel dat blijft staan', { heartHp: 12 }, 18,
      [['Stenen sokkel', 'Dikker, zwaarder, trager te slopen', { heartHp: 40 }], ['Herstelploeg', 'Timmerlieden werken elke nacht door', { heartRegen: 10 }]],
      [['Drakenkanon', 'Het kasteel vuurt zelf terug', { heartBolt: 60 }], ['Laatste bolwerk', 'Onder 30% klapt een schokgolf door het dorp', { lastStand: 1, heartHp: 30 }]]],
    ['令', 'Bevel', 'Sterkere bevelen tijdens het gevecht', { abPow: 8, abCd: 3 }, 20,
      [['Lange adem', 'De strijdkreet galmt door', { abDur: 50 }], ['Korte lijnen', 'Vaker een bevel geven', { abCd: 15 }]],
      [['Echo', 'Soms is een bevel meteen weer klaar', { abEcho: 30 }], ['Meesterbevel', 'Eén bevel beslist de slag', { abPow: 60 }]]],
    ['誉', 'Eer', 'Leef voor de grote gevechten', { bossDmg: 6, wisBoss: 1 }, 18,
      [['Trofeeën', 'Een verslagen baas levert goud op', { coinBoss: 50 }], ['Kronieken', 'Elke slag wordt opgeschreven', { wisWave: 2 }]],
      [['Legendes', 'Verhalen maken krijgers groter', { sDmg: 15, sHp: 15 }], ['Heilige banier', 'Vecht waar jij de banier zet', { bannerPow: 35 }]]],
  ] },
  eethuis: { k: '食', n: 'Eethuis', d: 'Wie goed eet, vecht langer. Wie samen drinkt, vecht voor elkaar.', open: true, tracks: [
    ['肉', 'Eten', 'Meer levens voor elke krijger', { sHp: 8 }, 16,
      [['Vleespotten', 'Zwaar en voedzaam', { sHp: 22 }], ['Lichte maaltijd', 'Snel op de been', { sMove: 14, sSpd: 8 }]],
      [['Feestmaal', 'Elke golf beginnen met een schild', { shield: 25 }], ['Krijgersrantsoen', 'Eten tijdens het vechten', { regen: 1.2 }]]],
    ['酒', 'Drinken', 'Meer eenheid in het dorp', { unityWave: 1 }, 14,
      [['Groene thee', 'Helder van geest', { wisWave: 2, dodge: 4 }], ['Sake', 'Warm bloed, losse handen', { sDmg: 14, unityWave: 1, dodge: -3 }]],
      [['Theeceremonie', 'Eenheid telt zwaarder mee', { unityPow: 50 }], ['Dorpsfeest', 'Boeren pakken een hooivork', { militia: 4 }]]],
    ['蔵', 'Voorraad', 'Krijgers genezen tijdens de slag', { regen: 0.25 }, 15,
      [['Gezouten vis', 'Verkoop wat overblijft', { coinWave: 15 }], ['Veldkeuken', 'Soep achter de linie', { regen: 0.8 }]],
      [['Rijstreserve', 'Betaal werklui in rijst', { discount: 8 }], ['Noodrantsoen', 'Eén hap op het juiste moment', { secondWind: 35 }]]],
  ] },
  dojo: { k: '武', n: 'Dojo', d: 'Kies wat voor samoerai je opleidt: sterk, slim of met velen.', open: true, tracks: [
    ['力', 'Kracht', 'Sterke samoerai slaan harder', { sDmg: 9 }, 18,
      [['Stierstoot', 'Vijanden vliegen achteruit', { knock: 18 }], ['Zware slag', 'Eén zwaai raakt er meer', { cleave: 30 }]],
      [['Oni-woede', 'Gewonde krijgers worden razend', { rage: 70 }], ['Berserkers', 'Alles op de aanval', { sSpd: 28, sArm: -8 }]]],
    ['智', 'Slimheid', 'Slimme samoerai kiezen betere doelen. Vanaf niveau 4 trekken ze zich gewond terug', { crit: 3, dodge: 1.5 }, 18,
      [['Zwakke plekken', 'Precies tussen de platen', { critDmg: 60 }], ['Voetenwerk', 'Nooit staan waar het zwaard valt', { dodge: 10 }]],
      [['Tegenaanval', 'Elke misser wordt afgestraft', { counter: 100 }], ['Meesterplan', 'Samen op één doel', { expose: 4 }]]],
    ['兵', 'Rekruten', 'Meer samoerai in het veld', { count: 1 }, 30,
      [['Speerdragers', 'Lange speren achter de linie', { yari: 2 }], ['Ronin', 'Eén ervaren zwerver', { ronin: 1 }]],
      [['Zwaardheilige', 'Een levende legende sluit zich aan', { hero: 1 }], ['Volksleger', 'Het hele dorp vecht mee', { militia: 6 }]]],
  ] },
  toren: { k: '弓', n: 'Vechttoren', d: 'Boogschutters die hoog boven het dorp waken.', open: true, tracks: [
    ['矢', 'Pijlen', 'Hardere treffers van bovenaf', { tDmg: 12 }, 18,
      [['Pantserboor', 'Dwars door de eerste heen', { tPierce: 1 }], ['Dubbelschot', 'Twee pijlen op één pees', { tArrows: 1 }]],
      [['Boogmeester', 'Een pijl, een leven', { tCrit: 35 }], ['Muurschutters', 'Elke poort een eigen schutter', { wallArchers: 4 }]]],
    ['眼', 'Uitkijk', 'Verder zien, sneller schieten', { tRange: 5, tRate: 5 }, 16,
      [['Verkenners', 'Vijanden verdwalen onderweg', { eSlow: 7 }], ['Arendsoog', 'Tot voorbij de velden', { tRange: 30 }]],
      [['Signaalvuur', 'Bevelen komen sneller aan', { abCd: 15 }], ['Brandpunt', 'Alles op de leider', { bossDmg: 30 }]]],
    ['火', 'Vuur', 'Brandende pijlen', { burn: 2 }, 20,
      [['Pek', 'Plakt, brandt en vertraagt', { slowHit: 25 }], ['Vuurzee', 'Vlammen springen over', { burnSpread: 35 }]],
      [['Drakenadem', 'Heter vuur', { burn: 22 }], ['Buskruitpijlen', 'Elke inslag ontploft', { tSplash: 50 }]]],
  ] },
  poort: { k: '門', n: 'Poortwacht', d: 'Vier poorten in de palissade. Hoe langer ze houden, hoe beter.', open: true, tracks: [
    ['壁', 'Palissade', 'Stevigere poorten', { gateHp: 15 }, 14,
      [['IJzerbeslag', 'Klappen ketsen af', { gateArm: 22 }], ['Snelle reparatie', 'Hamer in de hand tijdens de slag', { gateRegen: 1.5 }]],
      [['Dubbele poort', 'Achter de poort nog een poort', { gateHp: 90 }], ['Valhek', 'Kapot? Eén keer per golf valt er een nieuwe', { gateBack: 1 }]]],
    ['棘', 'Stekels', 'Wie slaat, bloedt', { gateReflect: 4 }, 14,
      [['Kokende olie', 'Schade aan iedereen voor de poort', { gateAura: 8 }], ['Weerhaken', 'Vast in het hout', { gateSlow: 35 }]],
      [['Dodenzone', 'Niemand blijft hier staan', { gateAura: 28 }], ['Vergelding', 'Elke klap komt dubbel terug', { gateReflect: 50 }]]],
    ['守', 'Garnizoen', 'Krijgers leren verdedigen', { sArm: 2 }, 17,
      [['Schildlinie', 'Schouder aan schouder', { sArm: 8 }], ['Uitval', 'Vecht vanuit de poort', { gateFight: 28 }]],
      [['Poortwachters', 'Speren bij elke doorgang', { yari: 4 }], ['Loopgraven', 'Het veld zelf vecht mee', { eSlow: 12 }]]],
  ] },
  markt: { k: '商', n: 'Markt', d: 'Zonder munten geen staal, zonder staal geen dorp.', cost: [70, 0], tracks: [
    ['貨', 'Handel', 'Vaste inkomsten na elke golf', { coinWave: 6 }, 18,
      [['Zijderoute', 'Een karavaan die altijd komt', { coinWave: 25 }], ['Geldschieter', 'Rente over wat je bewaart (max 80)', { interest: 10 }]],
      [['Monopolie', 'Alles loopt via jouw markt', { coinPct: 25 }], ['Boekhandel', 'Rollen uit de hoofdstad', { wisWave: 6 }]]],
    ['銭', 'Buit', 'Meer munten per verslagen vijand', { coinKill: 7 }, 18,
      [['Premiejagers', 'Bazen hebben een prijs op hun hoofd', { coinBoss: 70 }], ['Plunderaars', 'Winstgevend, maar niet eervol', { coinKill: 30, unityWave: -1 }]],
      [['Gelukspenning', 'Soms is een buidel goed gevuld', { goldChance: 12 }], ['Losgeld', 'Gevangenen kennen geheimen', { wisKill: 6 }]]],
    ['談', 'Onderhandelen', 'Goedkoper bouwen', { discount: 1.5 }, 20,
      [['Vaste klanten', 'Vriendenprijs', { discount: 6 }], ['Gilde', 'Ambachtslieden horen bij het dorp', { unityWave: 2, coinWave: 8 }]],
      [['Huurlingen', 'Trouw aan wie betaalt', { ronin: 2 }], ['Smokkelaars', 'Ze kennen de sluipwegen', { ninja: 2 }]]],
  ] },
  smederij: { k: '鍛', n: 'Smederij', d: 'Staal, pantser en vreemde wapens.', cost: [110, 0], tracks: [
    ['刀', 'Katana', 'Scherpere klingen', { sDmg: 8 }, 22,
      [['Gevouwen staal', 'Snijdt door pantser', { armorBreak: 50 }], ['Vlijmscherp', 'Wonden die blijven bloeden', { poison: 5 }]],
      [['Vervloekt zwaard', 'Enorme kracht, onrust in het dorp', { sDmg: 50, unityWave: -2 }], ['Heilig zwaard', 'Voltreffers die genezen', { critDmg: 60, lifesteal: 6 }]]],
    ['鎧', 'Harnas', 'Minder schade per klap', { sArm: 2.5 }, 22,
      [['Zwaar harnas', 'Een wandelende muur', { sHp: 28, sMove: -8 }], ['Schubben', 'Soepel en licht', { dodge: 6, sArm: 3 }]],
      [['Spiegelharnas', 'Klappen kaatsen terug', { thorns: 40 }], ['Onbreekbaar', 'Weiger één keer te sterven', { lastBreath: 1 }]]],
    ['槍', 'Wapenkunst', 'Langer bereik, bredere zwaai', { reach: 2, cleave: 4 }, 22,
      [['Naginata', 'Brede bogen', { cleave: 28 }], ['Kettingsikkel', 'Vijanden verstrikt', { slowHit: 25 }]],
      [['Haakbussen', 'Eerst een schot, dan het zwaard', { gun: 45 }], ['Torenwerkplaats', 'Beter materiaal voor de schutters', { tDmg: 40, tRate: 15 }]]],
  ] },
  onsen: { k: '湯', n: 'Badhuis', d: 'Heet water, kruiden en een kast die op slot blijft.', cost: [120, 6], tracks: [
    ['薬', 'Kruiden', 'Genezing tijdens de slag', { regen: 0.35 }, 22,
      [['Zalven', 'Constante verzorging', { regen: 0.9 }], ['Overwinningsroes', 'Elke zege geeft kracht', { healKill: 5 }]],
      [['Levenselixer', 'Terug van de rand', { revive: 30 }], ['Adrenaline', 'Een laatste golf van kracht', { secondWind: 40 }]]],
    ['温', 'Warm bad', 'Soepele spieren, tevreden mensen', { sSpd: 2.5, unityWave: 0.5 }, 22,
      [['Stoombad', 'Sneller slaan', { sSpd: 12 }], ['Samen baden', 'Rangen vallen weg', { unityWave: 3 }]],
      [['Heilige bron', 'Zelfs het kasteel knapt op', { heartRegen: 18 }], ['Lavabron', 'Klingen gloeien van hitte', { burnMelee: 10 }]]],
    ['毒', 'Gif', 'Vergiftigde klingen', { poison: 1.5 }, 24,
      [['Verlamming', 'Zware benen', { slowHit: 25 }], ['Kogelvis', 'Een druppel is genoeg', { poison: 9 }]],
      [['Plaag', 'Gif springt over bij de dood', { poisonSpread: 60 }], ['Genadeslag', 'Zwakke vijanden vallen meteen', { execute: 12 }]]],
  ] },
  tempel: { k: '寺', n: 'Tempel', d: 'Hier groeit wijsheid. De kami kijken mee.', cost: [40, 14], tracks: [
    ['禅', 'Meditatie', 'Meer wijsheid na elke golf', { wisWave: 1 }, 24,
      [['Stilte', 'Lange uren, diepe inzichten', { wisWave: 3 }], ['Verlichting', 'Zien waar het zwaard moet landen', { crit: 7, abCd: 8 }]],
      [['Nirvana', 'Alle bronnen stromen', { wisPct: 40 }], ['Innerlijk vuur', 'Bewaarde wijsheid wordt kracht', { wisDmg: 0.6 }]]],
    ['祈', 'Zegen', 'Krijgers beginnen met een schild', { shield: 3 }, 24,
      [['Amuletten', 'Keuzes pakken beter uit', { luck: 10 }], ['Heilig schild', 'Licht rond elke krijger', { shield: 14 }]],
      [['Goddelijke gunst', 'De kami sturen hen terug', { revive: 30 }], ['Zonnestraal', 'Bevelen dragen licht', { abPow: 45 }]]],
    ['雷', 'Geesten', 'Bliksem en geluk', { bolt: 9, luck: 1 }, 26,
      [['Kitsune', 'De vos leidt de bliksem', { bolt: 30 }], ['Komainu', 'Stenen leeuwen bij de poort', { gateHp: 40 }]],
      [['Raijin', 'De dondergod trommelt', { boltN: 3 }], ['Fujin', 'De windgod blaast tegen', { eSlow: 12, tRange: 15 }]]],
  ] },
  schaduw: { k: '忍', n: 'Schaduwhuis', d: 'Officieel bestaat dit gebouw niet.', cost: [100, 26], tracks: [
    ['影', 'Shinobi', 'Snelle moordenaars die schutters opzoeken', { nDmg: 14 }, 26,
      [['Tweeling', 'Twee schaduwen erbij', { ninja: 2 }], ['Rookbommen', 'Moeilijk te raken', { dodge: 7 }]],
      [['Schaduwklonen', 'Welke is echt?', { ninja: 4 }], ['Stille dood', 'Geen tweede slag nodig', { execute: 9, nDmg: 40 }]]],
    ['罠', 'Vallen', 'Vallen op de weg voor elke poort', { trap: 5 }, 22,
      [['Kraaienpoten', 'Elke stap doet pijn', { trapSlow: 35 }], ['Kuilen', 'Diep en scherp', { trap: 22 }]],
      [['Landmijnen', 'De weg zelf ontploft', { trap: 60 }], ['Netten', 'Even helemaal vast', { trapStun: 1.5 }]]],
    ['諜', 'Spionage', 'Verzwakte vijanden', { eDmg: -1.5 }, 24,
      [['Sabotage', 'Bedorven rijst in hun kamp', { eHp: -9 }], ['Informanten', 'Elk gerucht is geld waard', { wisWave: 3, coinWave: 10 }]],
      [['Omkoping', 'Sommigen komen niet opdagen', { bribe: 10 }], ['Valse bevelen', 'Verwarring in de rijen', { eDmg: -16 }]]],
  ] },
};
const BIDS = Object.keys(BUILDINGS);
const MAXL = 10, FORKS = [3, 7];

// Verbanden: twee paden op niveau 4 of hoger geven samen een bonus. [naam, uitleg, [gebouw,pad], [gebouw,pad], effect]
const LINKS = [
  ['Berenkracht', 'Goed gevoed en hard getraind', ['eethuis', 0], ['dojo', 0], { sHp: 15, sDmg: 15 }],
  ['Weg van de thee', 'Rust in hoofd en hand', ['eethuis', 1], ['dojo', 1], { crit: 8, unityWave: 2 }],
  ['Helse hemel', 'Vuur van boven, vuur bij de poort', ['toren', 2], ['poort', 1], { burn: 10, gateAura: 10 }],
  ['IJzeren wal', 'Harnas en palissade uit één oven', ['smederij', 1], ['poort', 0], { sArm: 6, gateHp: 40 }],
  ['Vergiftigd staal', 'De smid en de kruidenvrouw', ['smederij', 0], ['onsen', 2], { poison: 8, slowHit: 15 }],
  ['Oorlogskas', 'Buit wordt meteen besteed', ['markt', 1], ['dojo', 2], { coinKill: 20, count: 2 }],
  ['Donderpijlen', 'De kami leiden elke pijl', ['tempel', 2], ['toren', 0], { bolt: 30, tCrit: 15 }],
  ['Schaduwmarkt', 'Alles is te koop', ['schaduw', 2], ['markt', 2], { discount: 6, wisWave: 3 }],
  ['Heilige oorlog', 'Gezegend en geëerd', ['tempel', 1], ['kasteel', 2], { shield: 12, bossDmg: 20 }],
  ['Volmaakte rust', 'Lichaam en geest hersteld', ['onsen', 1], ['tempel', 0], { regen: 0.8, abCd: 12 }],
  ['Jachtveld', 'Zij zien, de val slaat dicht', ['toren', 1], ['schaduw', 1], { trap: 25, tRange: 15 }],
  ['Eén stem', 'Elk bevel wordt gevolgd', ['kasteel', 1], ['eethuis', 1], { abPow: 30, unityPow: 25 }],
  ['Zwaarddans', 'Lange klingen, snelle voeten', ['smederij', 2], ['onsen', 1], { sSpd: 12, cleave: 15 }],
  ['Onsterfelijken', 'De genezers verslaan de dood', ['onsen', 0], ['eethuis', 0], { revive: 15, regen: 0.5 }],
];
const LINK_LVL = 4;

// Bevelen tijdens het gevecht
const ABILITIES = [
  { id: 'kreet', k: '喝', n: 'Strijdkreet', s: 'Kreet', b: 'kasteel', cd: 28, aim: false, d: 'Alle krijgers slaan sneller en harder' },
  { id: 'regen', k: '矢', n: 'Pijlenregen', s: 'Pijlen', b: 'toren', cd: 24, aim: true, d: 'Pijlen op een plek die jij aanwijst' },
  { id: 'damp', k: '癒', n: 'Genezende damp', s: 'Damp', b: 'onsen', cd: 38, aim: false, d: 'Geneest alle krijgers' },
  { id: 'wind', k: '風', n: 'Goddelijke wind', s: 'Wind', b: 'tempel', cd: 42, aim: false, d: 'Blaast alle vijanden terug' },
  { id: 'schaduw', k: '影', n: 'Schaduwslag', s: 'Schaduw', b: 'schaduw', cd: 34, aim: true, d: 'Verlamt en verwondt een groep' },
];

// Vijanden. pts = gewicht in een golf, from = eerste golf
const ENEMIES = {
  bandiet: { n: 'Bandiet', d: 'Gewoon voetvolk', hp: 46, dmg: 7, rate: 1, spd: 46, reach: 25, r: 13, arm: 0, coin: 3, pts: 1, from: 1 },
  wolf: { n: 'Wolf', d: 'Razendsnel, weinig levens', hp: 30, dmg: 6, rate: 0.7, spd: 92, reach: 22, r: 11, arm: 0, coin: 2, pts: 0.8, from: 2 },
  schutter: { n: 'Schutter', d: 'Schiet van afstand', hp: 34, dmg: 8, rate: 1.6, spd: 42, reach: 165, r: 12, arm: 0, coin: 4, pts: 1.4, from: 4 },
  schild: { n: 'Schilddrager', d: 'Veel pantser', hp: 85, dmg: 8, rate: 1.2, spd: 36, reach: 25, r: 15, arm: 40, coin: 6, pts: 2.2, from: 6 },
  sloper: { n: 'Poortsloper', d: 'Negeert krijgers, sloopt poorten', hp: 95, dmg: 26, rate: 1.7, spd: 38, reach: 28, r: 16, arm: 10, coin: 7, pts: 2.6, from: 8 },
  kage: { n: 'Muurklimmer', d: 'Klimt over de palissade', hp: 55, dmg: 12, rate: 0.7, spd: 70, reach: 24, r: 12, arm: 0, coin: 6, pts: 2.2, from: 10 },
  trom: { n: 'Trommelaar', d: 'Maakt vijanden om zich heen sneller', hp: 75, dmg: 4, rate: 1.5, spd: 40, reach: 120, r: 14, arm: 0, coin: 8, pts: 2.6, from: 12 },
  oni: { n: 'Oni', d: 'Groot, sterk en traag', hp: 260, dmg: 24, rate: 1.4, spd: 32, reach: 34, r: 22, arm: 15, coin: 14, pts: 6, from: 14 },
  baas1: { n: 'Roverhoofdman Goro', d: 'Slaat alles om zich heen', hp: 360, dmg: 12, rate: 1.4, spd: 30, reach: 38, r: 26, arm: 10, coin: 45, boss: 1, slam: 1 },
  baas2: { n: 'Akuma, de rode oni', d: 'Schokgolven en veel levens', hp: 760, dmg: 21, rate: 1.5, spd: 28, reach: 42, r: 32, arm: 15, coin: 60, boss: 1, slam: 1 },
  baas3: { n: 'Krijgsheer Date', d: 'Roept versterking op', hp: 1050, dmg: 28, rate: 1.1, spd: 32, reach: 38, r: 27, arm: 35, coin: 80, boss: 1, summon: 1 },
  baas4: { n: 'Orochi, de slang', d: 'Spuwt vuur van afstand', hp: 1300, dmg: 34, rate: 1.3, spd: 27, reach: 190, r: 34, arm: 15, coin: 100, boss: 1, slam: 1 },
  baas5: { n: 'De Zwarte Shogun', d: 'Schokgolven en versterking', hp: 1900, dmg: 42, rate: 1.1, spd: 28, reach: 44, r: 33, arm: 35, coin: 150, boss: 1, slam: 1, summon: 1 },
};
const WEATHER = {
  mist: { n: 'Mist', d: 'De toren ziet minder ver', fx: { tRange: -25 } },
  regen: { n: 'Regen', d: 'Vuur dooft snel, iedereen glijdt', fx: { burn: -6, eSlow: 8 } },
  maan: { n: 'Bloedmaan', d: 'Vijanden slaan harder, meer buit', fx: { eDmg: 15, coinKill: 40 } },
  wind: { n: 'Storm', d: 'Pijlen waaien weg', fx: { tRate: -20, coinWave: 10 } },
};

// Gebeurtenissen. p = kans op goede afloop (geluk en eenheid tellen erbij op). Zonder p staat de uitkomst vast.
// fx: c munten (groeit mee met de golf), w wijsheid, u eenheid, h kasteel%, perm blijvend, temp [golven, effecten], foes extra vijanden, heal, hurt
const EVENTS = [
  { id: 'ronin', when: 'prep', k: '浪', t: 'De gewonde ronin', x: 'Een zwerver zakt in elkaar voor de poort. Hij draagt het wapen van een vijandige clan.', o: [
    { t: 'Verzorg hem', p: 60, g: ['Hij zweert trouw aan het dorp.', { perm: { ronin: 1 } }], b: ['Een spion. In de nacht verdwijnt hij met de kas.', { c: -30, u: -5 }] },
    { t: 'Neem zijn zwaard en stuur hem weg', g: ['Het zwaard brengt geld op, maar het dorp zwijgt.', { c: 30, u: -6 }] } ] },
  { id: 'monnik', when: 'prep', k: '僧', t: 'De zwijgende monnik', x: 'Een monnik biedt zijn rollen aan. Hij wijst naar je munten, dan naar de hemel.', o: [
    { t: 'Koop de rollen', c: 25, p: 70, g: ['Echte wijsheid uit de bergen.', { w: 12 }], b: ['Het zijn wasserijlijsten.', { w: 1 }] },
    { t: 'Mediteer een nacht met hem', p: 50, g: ['Bij zonsopgang zie je alles helder.', { perm: { crit: 4 }, w: 4 }], b: ['Je valt in slaap. De wacht ook.', { temp: [1, { eDmg: 12 }] }] },
    { t: 'Groet hem en ga verder', g: ['Hij buigt. Het dorp waardeert je beleefdheid.', { u: 3 }] } ] },
  { id: 'oogst', when: 'prep', k: '稲', t: 'Rijpe rijst, donkere lucht', x: 'De oogst kan binnen, maar er komt storm. De boeren vragen om de samoerai.', o: [
    { t: 'Iedereen het veld op', p: 65, g: ['De schuren zijn vol en er wordt gelachen.', { c: 40, u: 8 }], b: ['Uitgeputte krijgers, natte rijst.', { c: 10, temp: [1, { sSpd: -15 }] }] },
    { t: 'De samoerai blijven trainen', g: ['Ze worden beter, de boeren mopperen.', { temp: [3, { sDmg: 15 }], u: -5 }] } ] },
  { id: 'sake', when: 'prep', k: '宴', t: 'Eén vat te veel', x: 'De brouwer heeft een vat over. De krijgers kijken je hoopvol aan.', o: [
    { t: 'Open het vat', p: 55, g: ['Een avond om nooit te vergeten.', { u: 14 }], b: ['Een vechtpartij. Drie gebroken neuzen.', { u: -4, temp: [1, { sHp: -15 }] }] },
    { t: 'Verkoop het vat', g: ['Een nette prijs.', { c: 28 }] } ] },
  { id: 'smid', when: 'prep', k: '刃', t: 'Het zwarte zwaard', x: 'Een handelaar toont een kling die zacht lijkt te neuriën.', o: [
    { t: 'Koop het zwaard', c: 45, p: 55, g: ['Het zwaard kiest jouw kant.', { perm: { sDmg: 12 } }], b: ['Het zwaard fluistert. Niemand slaapt nog.', { perm: { sDmg: 5 }, u: -12 }] },
    { t: 'Laat het omsmelten', c: 15, g: ['Goed staal voor de poorten.', { perm: { gateHp: 15 } }] },
    { t: 'Weiger', g: ['Soms is niets doen wijs.', { w: 3 }] } ] },
  { id: 'kind', when: 'prep', k: '子', t: 'Een kind in het bos', x: 'De dochter van de smid is niet thuisgekomen. In het bos branden vijandelijke vuren.', o: [
    { t: 'Stuur een zoektocht', p: 65, g: ['Ze is terug, met een kaart van het vijandelijke kamp.', { u: 12, temp: [2, { eDmg: -15 }] }], b: ['Ze is terug, maar de zoekers zijn gewond.', { u: 6, temp: [2, { count: -1 }] }] },
    { t: 'Wacht tot de ochtend', p: 35, g: ['Ze wandelt zelf het dorp in.', { w: 5 }], b: ['Het dorp vergeeft je dit niet snel.', { u: -14 }] } ] },
  { id: 'gezant', when: 'prep', k: '使', t: 'De gezant van de Shogun', x: 'Betaal schatting, zegt hij, en de volgende aanval zal zwakker zijn.', o: [
    { t: 'Betaal', c: 40, p: 75, g: ['Hij houdt woord.', { temp: [2, { eHp: -18 }] }], b: ['Hij lacht en rijdt weg met je munten.', { u: -4 }] },
    { t: 'Stuur hem kaal geschoren terug', p: 50, g: ['Het hele dal lacht mee.', { u: 12 }], b: ['Hij komt terug met vrienden.', { u: 5, temp: [1, { eHp: 15 }] }] } ] },
  { id: 'vos', when: 'prep', k: '狐', t: 'De witte vos', x: 'Elke avond zit een witte vos op het tempelpad. Vandaag ligt er een munt voor zijn poten.', o: [
    { t: 'Leg er een offer bij', c: 20, p: 70, g: ['De volgende ochtend ligt er veel meer.', { c: 65, perm: { luck: 3 } }], b: ['De vos eet het offer op en loopt weg.', { w: 2 }] },
    { t: 'Neem de munt', p: 35, g: ['Een oude, zeldzame munt.', { c: 50 }], b: ['Vanaf nu gaat alles net mis.', { perm: { luck: -4 } }] } ] },
  { id: 'brand', when: 'prep', k: '焼', t: 'Brand in de voorraadschuur', x: 'Vlammen slaan uit het dak. Er is maar tijd om één ding te redden.', o: [
    { t: 'Red de munten', g: ['De kist is veilig. Het eten niet.', { c: 35, temp: [2, { sHp: -10 }] }] },
    { t: 'Red het eten', g: ['Niemand gaat met honger naar bed.', { u: 6, c: -15 }] },
    { t: 'Probeer alles te redden', p: 40, g: ['Een wonder. Alles is binnen.', { c: 35, u: 12 }], b: ['Alles kwijt.', { c: -40, u: -5 }] } ] },
  { id: 'duel', when: 'prep', k: '決', t: 'Een uitdaging bij zonsopgang', x: 'Een vijandelijke zwaardvechter eist een duel. Eén tegen één, voor de poort.', o: [
    { t: 'Neem de uitdaging aan', p: 50, g: ['Eén slag. Stilte. Daarna gejuich.', { u: 10, perm: { sDmg: 6 } }], b: ['Je kampioen keert op een baar terug.', { u: -8, temp: [2, { count: -1 }] }] },
    { t: 'Laat de schutters antwoorden', g: ['Doeltreffend. Eervol is anders.', { c: 20, u: -7 }] } ] },
  { id: 'architect', when: 'prep', k: '匠', t: 'De bouwmeester uit Kyoto', x: 'Zij blijft één nacht en wil één ding verbeteren.', o: [
    { t: 'De poorten', g: ['Zwaardere balken, slimmer verbonden.', { perm: { gateHp: 18 } }] },
    { t: 'Het kasteel', g: ['Het fundament is weer recht.', { h: 25, perm: { heartHp: 8 } }] },
    { t: 'De toren', g: ['Een verdieping erbij.', { perm: { tRange: 8, tDmg: 8 } }] } ] },
  { id: 'dief', when: 'prep', k: '盗', t: 'De dief', x: 'Een jongen is betrapt met rijst onder zijn jas. Zijn familie heeft honger.', o: [
    { t: 'Geef hem rijst en een taak', p: 75, g: ['Hij blijkt snel en stil. Heel stil.', { perm: { ninja: 1 }, u: 4 }], b: ['Morgen is hij weg, met meer rijst.', { c: -20 }] },
    { t: 'Straf hem in het openbaar', g: ['Er wordt niet meer gestolen. Er wordt ook minder gepraat.', { perm: { coinWave: 5 }, u: -9 }] } ] },
  { id: 'geest', when: 'prep', k: '霊', t: 'De voorouder', x: 'In een droom vraagt je grootvader: waar vecht je eigenlijk voor?', o: [
    { t: 'Voor de overwinning', g: ['Hij knikt. Zijn hand rust op je zwaard.', { perm: { sDmg: 7 } }] },
    { t: 'Voor elkaar', g: ['Hij glimlacht.', { u: 10, perm: { unityWave: 0.5 } }] },
    { t: 'Dat weet ik nog niet', g: ['Dan ben je wijzer dan ik was.', { w: 10 }] } ] },
  { id: 'gokker', when: 'prep', k: '賭', t: 'Dobbelstenen in een beker', x: 'Even of oneven? De gokker heeft alle tijd.', o: [
    { t: 'Zet hoog in', c: 50, p: 45, g: ['Even!', { c: 125 }], b: ['Oneven.', {}] },
    { t: 'Zet laag in', c: 15, p: 50, g: ['Een aardige winst.', { c: 36 }], b: ['Jammer.', {}] },
    { t: 'Kijk onder de beker', p: 50, g: ['Valse stenen. De omstanders krijgen hun geld terug.', { u: 9 }], b: ['Niets te zien. Pijnlijk.', { u: -5 }] } ] },
  { id: 'vluchteling', when: 'prep', k: '民', t: 'Mensen op de weg', x: 'Veertig vluchtelingen vragen om onderdak. Er is weinig ruimte.', o: [
    { t: 'Open de poort', p: 70, g: ['Ze werken hard en vechten mee.', { perm: { militia: 2 }, u: 5 }], b: ['Er breekt ziekte uit.', { perm: { militia: 1 }, temp: [2, { sHp: -12 }] }] },
    { t: 'Geef eten en wijs de weg', c: 20, g: ['Ze buigen diep.', { u: 5, w: 3 }] },
    { t: 'Houd de poort dicht', g: ['Het blijft lang stil op de muur.', { u: -10 }] } ] },
  { id: 'kruiden', when: 'prep', k: '草', t: 'De paarse paddenstoel', x: 'De kruidenvrouw is enthousiast. Té enthousiast.', o: [
    { t: 'Laat de krijgers proeven', p: 50, g: ['Ze voelen zich onoverwinnelijk.', { temp: [3, { sDmg: 20, sSpd: 10 }] }], b: ['Lange rijen bij het toilet.', { temp: [1, { sSpd: -20 }] }] },
    { t: 'Smeer het op de klingen', g: ['Dat werkt ook.', { perm: { poison: 1.5 } }] } ] },
  // Tijdens het gevecht
  { id: 'gijzelaar', when: 'battle', k: '縛', t: 'Boeren buiten de poort!', x: 'Drie boeren rennen naar het dorp, achtervolgd door ruiters.', o: [
    { t: 'Open de poort', p: 60, g: ['Ze halen het. Het dorp juicht.', { u: 10 }], b: ['Ze halen het. De vijand ook.', { u: 5, foes: ['wolf', 5] }] },
    { t: 'Houd de poort dicht', g: ['Je hoort het tot in het kasteel.', { u: -9 }] } ] },
  { id: 'overloper', when: 'battle', k: '裏', t: 'Een witte vlag', x: 'Midden in de strijd wil een groep vijanden overlopen.', o: [
    { t: 'Vertrouw ze', p: 55, g: ['Ze keren hun speren om.', { ally: ['yari', 3] }], b: ['Een list!', { foes: ['kage', 3] }] },
    { t: 'Vertrouw niemand', g: ['Je krijgers sluiten de rijen.', { w: 3 }] } ] },
  { id: 'vuurwerk', when: 'battle', k: '爆', t: 'De kist met buskruit', x: 'De vuurwerkmaker staat klaar met een lont. Hij heeft geen wenkbrauwen meer.', o: [
    { t: 'Steek aan', p: 60, g: ['De hemel scheurt open.', { blast: 90 }], b: ['Verkeerde kant op.', { h: -8, blast: 25 }] },
    { t: 'Bewaar het voor de handel', g: ['Verstandig.', { c: 25 }] } ] },
  { id: 'genezer', when: 'battle', k: '癒', t: 'De genezers willen naar voren', x: 'Er liggen gewonden buiten de muur.', o: [
    { t: 'Laat ze gaan', p: 65, g: ['Iedereen staat weer.', { heal: 100, u: 5 }], b: ['Ze moeten zelf gered worden.', { heal: 30, u: -5 }] },
    { t: 'Wacht binnen de poort', g: ['Wie terugkomt, wordt verzorgd.', { heal: 35 }] } ] },
  { id: 'schat', when: 'battle', k: '宝', t: 'De krijgskas van de vijand', x: 'Hun geldwagen staat onbewaakt. Dat lijkt tenminste zo.', o: [
    { t: 'Grijp de wagen', p: 50, g: ['Vol tot de rand.', { c: 60 }], b: ['Hinderlaag!', { c: 10, foes: ['bandiet', 6] }] },
    { t: 'Blijf op je post', g: ['Discipline wint oorlogen.', { u: 4 }] } ] },
  { id: 'trommel', when: 'battle', k: '鼓', t: 'De grote trom', x: 'De oude trommelaar vraagt of hij mag. Zijn hart is zwak, zijn armen zijn sterk.', o: [
    { t: 'Laat hem slaan', p: 70, g: ['Elke slag dreunt in de borst.', { buff: 20, u: 5 }], b: ['Hij zakt in elkaar. Zijn laatste slag galmt na.', { buff: 12, u: -7 }] },
    { t: 'Laat hem rusten', g: ['Hij knikt. Hij vertelt verhalen aan de kinderen.', { u: 3, w: 2 }] } ] },
];
