"""Snijdt de bronvellen in art/bron/ tot de spelbeelden in assets/ en zoekt de lampen op de kaart op (js/licht.js).
Gebruik: python art/maak.py   (nodig: pillow, numpy, scipy)"""
import json, os
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd

HIER = os.path.dirname(os.path.abspath(__file__)); UIT = os.path.join(HIER, '..', 'assets')
for d in ('gebouw', 'eenheid', 'icoon', 'scene'): os.makedirs(os.path.join(UIT, d), exist_ok=True)

def bron(n):
    a = np.asarray(Image.open(f'{HIER}/bron/{n}.webp').convert('RGBA')).astype(float)
    a[..., 3] = np.clip((a[..., 3] - 50) / 165, 0, 1) * 255          # waas rond de figuren weg
    return a

def cellen(n, k):
    """Splits een vel van k bij k in losse beelden; uitstekende wapens blijven bij hun eigen figuur."""
    a = bron(n); H, W = a.shape[:2]; lab, m = nd.label(a[..., 3] > 70, np.ones((3, 3)))
    area = nd.sum_labels(np.ones_like(lab), lab, range(1, m + 1)); com = nd.center_of_mass(lab > 0, lab, range(1, m + 1))
    groot = [i for i in range(m) if area[i] > (W / k) ** 2 * .04]; thuis = {}
    for i in groot: thuis[i] = (min(k - 1, int(com[i][0] / H * k)), min(k - 1, int(com[i][1] / W * k)))
    out = [[None] * k for _ in range(k)]
    hoort = np.zeros(m + 1, int) - 1
    for i in range(m):
        if area[i] < 14: continue
        if i in thuis: r, c = thuis[i]
        else: j = min(groot, key=lambda g: (com[g][0] - com[i][0]) ** 2 + (com[g][1] - com[i][1]) ** 2); r, c = thuis[j]
        hoort[i + 1] = r * k + c
    cel = hoort[lab]; cel[lab == 0] = -1
    for r in range(k):
        for c in range(k):
            q = cel == r * k + c; ys, xs = np.where(q.any(1))[0], np.where(q.any(0))[0]; w = np.s_[max(0, ys[0] - 5):ys[-1] + 6, max(0, xs[0] - 5):xs[-1] + 6]
            ms = nd.binary_dilation(q[w], iterations=3) & ((cel[w] == -1) | q[w])
            b = a[w].copy(); b[..., 3] *= ms; im = Image.fromarray(b.astype('uint8')); bb = im.getchannel('A').point(lambda v: 255 * (v > 24)).getbbox()
            out[r][c] = im.crop(bb) if bb else None
    return out

POOL = ThreadPoolExecutor(4)
def bewaar(im, pad, q=88): POOL.submit(im.save, os.path.join(UIT, pad + '.webp'), quality=q, method=4, alpha_quality=95)
def schaal(im, f): return im.resize((max(1, round(im.width * f)), max(1, round(im.height * f))), Image.LANCZOS)

# ---------- gebouwen ----------
G = {}
for vel, namen in (('gebouwen1', 'kasteel1 dojo1 eethuis1 toren1'), ('gebouwen2', 'markt1 smederij1 onsen1 tempel1'), ('gebouwen3', 'schaduw1 bouwplaats poort0 poort2'), ('groot1', 'kasteel2 dojo2 eethuis2 toren2'), ('groot2', 'markt2 smederij2 onsen2 tempel2')):
    c = cellen(vel, 2)
    for n, im in zip(namen.split(), c[0] + c[1]): G[n] = im
# open poort: deuren eruit, dak en posten blijven
p = G['poort0'].copy(); W, H = p.size; ms = Image.new('L', p.size, 0)
ImageDraw.Draw(ms).polygon([(x * W, y * H) for x, y in ((.272, .355), (.565, .475), (.565, .868), (.272, .705))], fill=255)
a = np.asarray(p).copy(); a[..., 3] = np.where(np.asarray(ms) > 0, 0, a[..., 3]); G['poort1'] = Image.fromarray(a)
maat = {n: im.size for n, im in G.items()}
for n, im in G.items(): bewaar(schaal(im, .8 if 'kasteel' in n else .68), 'gebouw/' + n)

# ---------- figuren: 4 houdingen naast elkaar, voeten op hetzelfde punt ----------
FW, FH, BX, BY = 340, 270, 160, 250; U = {}
for vel, namen in (('figuren1', 'samoerai yari ronin hero'), ('figuren2', 'boer shinobi bandiet schutter'), ('figuren3', 'schild sloper kage trom'), ('figuren4', 'wolf oni baas1 baas2'), ('figuren5', 'baas3 baas4 baas5 volk')):
    for n, rij in zip(namen.split(), cellen(vel, 4)):
        U[n] = rij
        if n == 'volk':
            for m, im in zip(('monnik', 'koopman', 'vrouw', 'kind'), rij): U[m] = [im]
        f = 185 / rij[0].height
        if 1:
            blad = Image.new('RGBA', (FW * 4, FH))
            for i, im in enumerate(rij):
                g = schaal(im, 185 / im.height * (.72 if i == 3 else 1) if n == 'volk' else f); al = np.asarray(g.getchannel('A')) / 255.; h = al.shape[0]
                voet = al[int(h * .72):].sum(0); lijf = al[int(h * .25):int(h * .75)].sum(0); x = np.arange(len(voet)); cx = .5 * (voet @ x) / voet.sum() + .5 * (lijf @ x) / lijf.sum()
                vak = Image.new('RGBA', (FW, FH)); vak.paste(g, (round(BX - cx), BY - h)); blad.paste(vak, (i * FW, 0))
            q = np.asarray(blad).astype(float); q[..., :3] = 255 * (q[..., :3] / 255) ** .8 * 1.06; bewaar(Image.fromarray(np.clip(q, 0, 255).astype('uint8')), 'eenheid/' + n)   # lichter, zodat ze 's avonds opvallen

# ---------- iconen ----------
I = {}
for n, im in zip('munt rol bloem hart kreet regen damp wind schaduw zwaarden hamer banier vlot lampion kist lantaarn'.split(), sum(cellen('iconen', 4), [])): I[n] = im
for n, im in I.items():
    q = im.copy(); q.thumbnail((240, 240) if n in ('vlot', 'lampion', 'lantaarn', 'banier') else (128, 128), Image.LANCZOS)
    if n not in ('vlot', 'lampion', 'lantaarn', 'banier'): v = Image.new('RGBA', (128, 128)); v.paste(q, ((128 - q.width) // 2, (128 - q.height) // 2)); q = v
    bewaar(q, 'icoon/' + n, 92)

# ---------- kaart, bloesemboom en lampen ----------
K = Image.open(f'{HIER}/bron/kaart.webp').convert('RGB'); K.resize((1728, 3072), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.6, 55, 2)).save(f'{UIT}/kaart.webp', quality=84, method=4)
x0, y0, x1, y1 = 630, 1394, 768, 1546; b = np.asarray(K.crop((x0, y0, x1, y1))).astype(float); R_, G_, B_ = b[..., 0], b[..., 1], b[..., 2]; Y, X = np.mgrid[0:y1 - y0, 0:x1 - x0]
roze = (R_ > 135) & (R_ > G_ * 1.45) & (Y < 118); stam = (R_ > G_ * 1.25) & (R_ > B_ * 1.0) & (abs(X - 66) < 24) & (Y > 96)
m = nd.binary_fill_holes(nd.binary_closing(roze | stam, iterations=2)); m = nd.binary_opening(m, iterations=1); l, k = nd.label(m); m = l == 1 + int(np.argmax(nd.sum_labels(m, l, range(1, k + 1))))
al = np.clip(nd.gaussian_filter(m.astype(float), .9) * 1.6 - .5, 0, 1) * 255; boom = Image.fromarray(np.dstack([b, al]).astype('uint8')); boom = schaal(boom.crop(boom.getbbox()), 2); bewaar(boom, 'gebouw/boom'); maat['boom'] = [v // 2 for v in boom.size]
# zijkanten voor het liggende scherm: gespiegeld bos dat in de avondnevel verdwijnt
E = 420; ruis = nd.zoom(np.random.default_rng(4).random((22, 8)), (2048 / 22, E / 8), order=3)[:2048, :E]
for n, stuk in (('zij-l', K.crop((0, 0, E, 2048))), ('zij-r', K.crop((1152 - E, 0, 1152, 2048)))):
    a = np.asarray(stuk.transpose(Image.FLIP_LEFT_RIGHT)).astype(float); d = np.arange(E)[None, :] / E; d = (1 - d) if n == 'zij-l' else d; mist = np.clip(d * 3.3 + (ruis - .5) * np.minimum(1, d * 8) * .8, 0, 1); mist = (mist * mist * (3 - 2 * mist))[..., None]
    kl = np.array([58, 46, 108]) + (ruis[..., None] - .5) * np.array([44, 40, 58]); a = a * (1 - mist) + kl * mist; im = Image.fromarray(np.clip(a, 0, 255).astype('uint8')).convert('RGBA')
    rg = np.random.default_rng(9 if n == 'zij-l' else 5)
    for y in np.linspace(60, 1990, 15):
        q = rg.uniform(.2, .95); h = int(rg.uniform(110, 190)); b_ = boom.resize((int(h * boom.width / boom.height), h), Image.LANCZOS); t = np.asarray(b_).astype(float); m_ = .3 + .5 * q; t[..., :3] = t[..., :3] * (1 - m_) + np.array([72, 54, 128]) * m_; b_ = Image.fromarray(t.astype('uint8')); x = int((1 - q if n == 'zij-l' else q) * E - b_.width / 2); im.paste(b_, (x, int(y + rg.uniform(-40, 40) - h / 2)), b_)
    im = im.convert('RGB'); vaag = im.filter(ImageFilter.GaussianBlur(2)); im = Image.composite(vaag, im, Image.fromarray((np.repeat(np.clip(d * 6 - .3, 0, 1), 2048, 0) * 255).astype('uint8'))); POOL.submit(im.save, f'{UIT}/{n}.webp', quality=80, method=4)
k = np.asarray(K).astype(float); fel = (k[..., 0] > 225) & (k[..., 1] > 150) & (k[..., 2] < 175); l, n = nd.label(nd.binary_dilation(fel, iterations=1)); ar = nd.sum_labels(fel, l, range(1, n + 1)); co = nd.center_of_mass(fel, l, range(1, n + 1))
L = [[round(c[1]), round(c[0]), round(float(q) ** .5)] for c, q in zip(co, ar) if q > 12]
open(f'{HIER}/../js/licht.js', 'w').write('// Gemaakt door art/maak.py: lampen op de kaart [x, y, grootte] en de maten van de beelden, in kaartpixels.\nconst LICHT = ' + json.dumps(L, separators=(',', ':')) + ';\nconst MAAT = ' + json.dumps({n: list(v) for n, v in maat.items()}, separators=(',', ':')) + ';\n')

# ---------- plaatjes bij gebeurtenissen: een onscherp stukje dorp met de hoofdrolspelers ervoor ----------
def scene(n, plek, rol, gloed=None):
    x, y = plek; A = K.crop((x, y, x + 520, y + 266)).resize((860, 440), Image.LANCZOS).filter(ImageFilter.GaussianBlur(5)); A = Image.blend(A, Image.new('RGB', A.size, (34, 22, 66)), .3).convert('RGBA')
    if gloed: g = Image.new('L', (860, 440), 0); ImageDraw.Draw(g).ellipse((230, 60, 630, 460), fill=190); A.paste(Image.new('RGBA', A.size, gloed), (0, 0), g.filter(ImageFilter.GaussianBlur(70)))
    for wie, px, h, *sp in rol:
        naam, _, houding = wie.partition(':'); im = G.get(naam) or I.get(naam) or U[naam][int(houding or 0)]; im = schaal(im, h / im.height)
        if sp and sp[0] == 'm': im = im.transpose(Image.FLIP_LEFT_RIGHT)
        if sp and sp[0] == 'geest': a = np.asarray(im).astype(float); a[..., :3] = a[..., :3] * .45 + np.array([150, 200, 255]) * .55; a[..., 3] *= .72; im = Image.fromarray(a.astype('uint8'))
        s = Image.new('L', A.size, 0); ImageDraw.Draw(s).ellipse((px - im.width * .36, 408 - 13, px + im.width * .36, 408 + 15), fill=150); A.paste(Image.new('RGBA', A.size, (18, 10, 38, 255)), (0, 0), s.filter(ImageFilter.GaussianBlur(9)))
        A.alpha_composite(im, (max(0, round(px - im.width / 2)), max(0, 412 - im.height))) if px - im.width / 2 >= 0 and px + im.width / 2 <= 860 else A.paste(im, (round(px - im.width / 2), 412 - im.height), im)
    A.convert('RGB').save(f'{UIT}/scene/{n}.webp', quality=84, method=4)
WEG, BRUG, BOS, PLEIN, WATER = (430, 1010), (60, 1250), (300, 60), (380, 620), (250, 1480); ORANJE, BLAUW, ROOD, GOUD = (255, 140, 50, 255), (110, 160, 255, 255), (200, 40, 60, 255), (255, 200, 90, 255)
for a in (('ronin', BRUG, [('poort0', 250, 330), ('ronin', 570, 300, 'm')]), ('monnik', BOS, [('monnik', 340, 310), ('rol', 560, 150)]), ('oogst', WEG, [('eethuis1', 250, 340), ('boer', 530, 270), ('boer', 690, 250, 'm')]),
    ('sake', WEG, [('eethuis2', 300, 390), ('samoerai', 600, 270, 'm'), ('yari', 750, 270, 'm')], ORANJE), ('smid', PLEIN, [('koopman', 300, 300), ('zwaarden', 570, 260)], ROOD), ('kind', BOS, [('boom', 200, 330), ('kind', 440, 240), ('wolf', 680, 210, 'm')]),
    ('gezant', BRUG, [('baas3', 470, 320, 'm'), ('kist', 220, 170), ('schild', 720, 250, 'm')]), ('vos', BOS, [('tempel1', 300, 410), ('lantaarn', 540, 220), ('munt', 680, 110)], BLAUW), ('brand', WEG, [('eethuis1', 420, 370), ('boer', 160, 230), ('vrouw', 710, 230, 'm')], ORANJE),
    ('duel', BRUG, [('samoerai:1', 280, 290), ('bandiet:1', 590, 280, 'm')], ROOD), ('architect', PLEIN, [('bouwplaats', 270, 300), ('vrouw', 560, 290), ('hamer', 720, 150)]), ('dief', WEG, [('markt1', 260, 330), ('kind', 580, 250), ('samoerai', 740, 280, 'm')]),
    ('geest', BOS, [('monnik', 420, 340, 'geest')], BLAUW), ('gokker', WEG, [('koopman', 350, 310), ('munt', 570, 130), ('munt', 690, 100)], GOUD), ('vluchteling', BRUG, [('vrouw', 210, 270), ('kind', 350, 200), ('koopman', 500, 270), ('boer', 670, 270)]),
    ('kruiden', BOS, [('vrouw', 330, 300), ('damp', 570, 210)]), ('gijzelaar', BRUG, [('boer', 560, 260), ('boer', 700, 250), ('wolf:1', 230, 220), ('bandiet:1', 380, 280)]), ('overloper', WEG, [('banier', 430, 320), ('yari', 240, 280), ('bandiet', 620, 280, 'm')]),
    ('vuurwerk', PLEIN, [('koopman', 270, 290), ('regen', 480, 230), ('kist', 680, 180)], ORANJE), ('genezer', WEG, [('onsen1', 260, 330), ('vrouw', 580, 280, 'm'), ('damp', 740, 150)]), ('schat', BRUG, [('kist', 430, 230), ('schild', 660, 280, 'm')], GOUD),
    ('trommel', PLEIN, [('trom', 420, 320), ('banier', 660, 320)], ROOD), ('winst', PLEIN, [('kasteel1', 430, 410), ('samoerai', 160, 270), ('hero', 700, 290, 'm')], GOUD), ('verlies', BRUG, [('poort2', 300, 300), ('baas5', 610, 360, 'm')], ROOD),
    ('baas1', BRUG, [('baas1', 430, 370)], ORANJE), ('baas2', BOS, [('baas2', 430, 390)], ROOD), ('baas3', BRUG, [('baas3', 430, 370)], (130, 80, 255, 255)), ('baas4', WATER, [('baas4:1', 430, 380)], (60, 200, 150, 255)), ('baas5', BRUG, [('baas5', 430, 390)], ROOD)):
    I.setdefault('boom', boom); scene(*a)
POOL.shutdown()
print({n: v for n, v in maat.items()}, len(L), 'lampen')
