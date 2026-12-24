"""Rendert de menu-onderdelen (lijst, dak, knoppen) in de low-poly stijl van het spel. Gebruik: python art/kader.py  (nodig: bpy, pillow)"""
import bpy, math, os, sys
from mathutils import Vector
UIT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'menu'); os.makedirs(UIT, exist_ok=True)

def lin(h): return [((int(h[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (1, 3, 5)] + [1]
def mat(kl, ruw=.55, metaal=0, gloei=0):
    m = bpy.data.materials.new('m'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = lin(kl); b.inputs['Roughness'].default_value = ruw; b.inputs['Metallic'].default_value = metaal
    if gloei: b.inputs['Emission Color'].default_value = lin(kl); b.inputs['Emission Strength'].default_value = gloei
    return m
def begin(w, h, px):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 48; s.cycles.use_denoising = False; s.render.film_transparent = True; s.view_settings.view_transform = 'Standard'
    s.render.resolution_x, s.render.resolution_y = round(w * px), round(h * px); w_ = bpy.data.worlds.new('w'); s.world = w_; w_.use_nodes = True; w_.node_tree.nodes['Background'].inputs[0].default_value = lin('#8f86d8'); w_.node_tree.nodes['Background'].inputs[1].default_value = .75
    c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = max(w, h); o = bpy.data.objects.new('c', c); o.location = (0, 0, 20); s.collection.objects.link(o); s.camera = o
    for kl, e, r in (('#ffd2a0', 3.1, (-.55, -.6, 0)), ('#7f8cff', .8, (.7, .6, 0))):
        l = bpy.data.lights.new('l', 'SUN'); l.energy = e; l.color = lin(kl)[:3]; l.angle = .2; q = bpy.data.objects.new('l', l); q.rotation_euler = r; s.collection.objects.link(q)
def blok(x, y, z, a, b, d, m, bev=.05, seg=1, rot=0, var=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z), rotation=(0, 0, rot)); o = bpy.context.object; o.scale = (a, b, d); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); o.data.materials.append(m)
    k = o.modifiers.new('b', 'BEVEL'); k.width = bev; k.segments = seg; return o
def kegel(x, y, z, r1, r2, h, m, n=6, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cone_add(vertices=n, radius1=r1, radius2=r2, depth=h, location=(x, y, z), rotation=rot); o = bpy.context.object; o.data.materials.append(m); return o
def klaar(n):
    from PIL import Image
    f = '/tmp/_kader.png'; s = bpy.context.scene; s.render.filepath = f; bpy.ops.render.render(write_still=True); im = Image.open(f).convert('RGBA'); im.save(f'{UIT}/{n}.webp', quality=92, method=4); return im
HOUT, HOUT2, GOUD = '#6b3d2c', '#83492f', '#ffcb4f'

def kader():
    begin(4, 4, 90); h, h2, g = mat(HOUT, .6), mat(HOUT2, .6), mat(GOUD, .32, .55); b = .3; e = 2 - b / 2 - .04
    for k in (-1, 1):
        blok(0, k * e, .12, 3.9, b, .3, h2, .07); blok(k * e, 0, 0, b, 3.9, .3, h, .07)
        blok(0, k * (e - .19), -.06, 3.5, .07, .2, g, .02); blok(k * (e - .19), 0, -.06, .07, 3.5, .2, g, .02)
        for j in (-1, 1): blok(k * (e - .02), j * (e - .02), .3, .37, .37, .2, g, .08); kegel(k * (e - .02), j * (e - .02), .45, .11, .05, .14, mat('#c9432f', .4), 6)
    klaar('kader')
def dak():
    W, H = 12, 1.8; begin(W, H, 100); t, t2, n, g, w = mat('#1f5f6e', .62), mat('#18505e', .62), mat('#2f7788', .55), mat(GOUD, .32, .55), mat(HOUT2, .6)
    st = .4; N = int(W / st)
    def krul(x): q = max(0, abs(x) - 4.5) / 1.5; return .36 * q * q
    blok(0, -.52, -.5, 11, .16, .3, w, .03)
    for i in range(N):
        x = -W / 2 + st * (i + .5)
        if abs(x) > 5.75: continue
        dy = krul(x); hell = math.copysign(math.atan(.48 * max(0, abs(x) - 4.5) / 1.5), x) if abs(x) > 4.5 else 0
        for r in range(3):
            o = blok(x, .24 - r * .27 + dy, .1 + r * .08, st * .97, .32, .12, [t, t2][(i + r) % 2 if abs(x) > 99 else r % 2], .035); o.rotation_euler = (-.38, 0, hell)
            bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=.085, depth=.3, location=(x - st / 2, .24 - r * .27 + krul(x - st / 2 if x > 0 else x), .2 + r * .08), rotation=(math.pi / 2 - .38, 0, hell)); bpy.context.object.data.materials.append(n)
        kegel(x - st / 2, -.44 + dy, .42, .115, .1, .1, g, 8)
    for i in range(N * 2):
        x = -W / 2 + st / 2 * (i + .5)
        if abs(x) < 5.6: q = max(0, abs(x) - 4.5) / 1.5; o = blok(x, .43 + krul(x), .35, st / 2 * 1.08, .2, .26, n, .03); o.rotation_euler = (0, 0, math.copysign(math.atan(.48 * q), x))
    for k in (-1, 1): blok(k * 5.6, .62, .6, .3, .34, .3, g, .09, rot=k * .5); kegel(k * 5.76, .66, .62, .13, .0, .5, g, 6, (0, k * math.pi / 2 * .5, k * .5)); blok(k * 5.62, -.2, .55, .2, .2, .2, g, .06, rot=.78)
    im = klaar('_dak'); os.remove(f'{UIT}/_dak.webp'); L = 200                      # 3 delen: linkerhoek, herhaald midden, rechterhoek
    for n_, a, b in (('dak-l', 0, L), ('dak-m', 400, 400 + 400), ('dak-r', 1200 - L, 1200)): im.crop((a, 0, b, 180)).save(f'{UIT}/{n_}.webp', quality=92, method=4)
def knop(n, vlak, rand, gloei=0, noppen=None):
    begin(3, 1.2, 100); r, v = mat(rand, .4, .45 if noppen is None else 0), mat(vlak, .5, 0, gloei)
    blok(0, 0, 0, 2.94, 1.14, .3, r, .13, 1); blok(0, .015, .14, 2.72, .92, .16, v, .1, 1)
    if noppen: 
        for x in (-1, 1):
            for y in (-1, 1): kegel(x * 1.3, y * .4, .22, .06, .03, .08, noppen_m(), 6)
    klaar(n)
def noppen_m(): return mat(GOUD, .32, .55)
kader(); dak(); knop('knop', '#e8912e', '#ffd766', .06); knop('knop2', '#57407f', '#6b3d2c', 0, 1); knop('knop3', '#4d4468', '#4a3d58', 0, None)
