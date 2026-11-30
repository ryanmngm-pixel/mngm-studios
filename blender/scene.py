"""
MNGM Studios: "The Build".

One machined block, suspended in the dark, separates into the six layers of a
website and closes again as a finished interface. A single pin of light (the
period in "MNGM.") runs through every layer.

Everything is procedural: no downloaded models or textures.

    python scene.py preview 0 60 120          # quick low-res stills
    python scene.py export ../public/build/v2  # model and occlusion for the website
    python scene.py frames desktop 0 10       # full-quality film frames 0..9
    python scene.py save                      # write mngm-build.blend

Runs under the `bpy` module or `blender -b -P scene.py -- <args>`.
"""

import math
import os
import random
import sys

import bpy
import bmesh
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.environ.get("MNGM_OUT", os.path.join(HERE, "out"))
FONT = os.environ.get("MNGM_FONT", "")

W, D = 4.0, 2.5          # plate footprint
PITCH = 0.178            # closed stack spacing
SPREAD = 1.22            # exploded stack spacing
LAYERS = 6
FRAMES = {"desktop": 121, "mobile": 73}
SIZE = {"desktop": (1440, 900), "mobile": (780, 1040)}
PIN = (1.74, -0.99)      # where the pin of light passes through the plates

random.seed(7)


# ---------------------------------------------------------------- materials

def principled(name, color, metallic=0.0, rough=0.5, **extra):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Metallic"].default_value = metallic
    b.inputs["Roughness"].default_value = rough
    for key, value in extra.items():
        b.inputs[key.replace("_", " ")].default_value = value
    return m


def brushed(m, scale, rough_lo, rough_hi, bump):
    """Noise stretched along one axis: the grain left by a brushing wheel."""
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    co = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = scale
    nz = nt.nodes.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = 6
    nz.inputs["Detail"].default_value = 3
    rg = nt.nodes.new("ShaderNodeMapRange")
    rg.inputs["To Min"].default_value = rough_lo
    rg.inputs["To Max"].default_value = rough_hi
    bp = nt.nodes.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value = bump
    bp.inputs["Distance"].default_value = 0.01
    ln = nt.links.new
    ln(co.outputs["Object"], mp.inputs["Vector"])
    ln(mp.outputs["Vector"], nz.inputs["Vector"])
    ln(nz.outputs["Fac"], rg.inputs["Value"])
    ln(rg.outputs["Result"], b.inputs["Roughness"])
    ln(nz.outputs["Fac"], bp.inputs["Height"])
    ln(bp.outputs["Normal"], b.inputs["Normal"])
    return m


def emissive(name, color, strength):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0.004, 0.004, 0.005, 1)
    b.inputs["Roughness"].default_value = 0.4
    b.inputs["Emission Color"].default_value = (*color, 1)
    b.inputs["Emission Strength"].default_value = strength
    return m


def build_materials():
    m = {}
    m["graphite"] = brushed(principled("Graphite", (0.022, 0.023, 0.027), 0.35), (3, 3, 3), 0.42, 0.56, 0.04)
    m["alu"] = brushed(principled("Brushed aluminium", (0.60, 0.61, 0.63), 1.0, Anisotropic=0.5), (1.2, 60, 60), 0.22, 0.40, 0.10)
    m["steel"] = brushed(principled("Dark anodised", (0.085, 0.088, 0.098), 1.0), (1.2, 40, 40), 0.28, 0.42, 0.06)
    m["bone"] = principled("Bone ceramic", (0.74, 0.73, 0.69), 0.0, 0.42)
    m["glass"] = principled("Frosted glass", (0.80, 0.84, 0.95), 0.0, 0.34, Transmission_Weight=0.92, IOR=1.35)
    m["black"] = principled("Screen glass", (0.004, 0.004, 0.005), 0.0, 0.16)
    m["pin"] = emissive("Pin of light", (0.22, 0.30, 1.0), 3.2)
    m["ui"] = emissive("UI bone", (0.85, 0.83, 0.78), 0.0)
    m["ui_dim"] = emissive("UI ash", (0.20, 0.20, 0.22), 0.0)
    m["ui_halo"] = emissive("UI halo", (0.376, 0.445, 1.0), 0.0)
    return m


# ----------------------------------------------------------------- geometry

def link(ob, parent, mat):
    bpy.context.scene.collection.objects.link(ob)
    ob.parent = parent
    if mat:
        ob.data.materials.append(mat)
    return ob


def slab(name, parent, mat, w, d, h, at=(0, 0, 0), r=0.10, bevel=0.012, hole=None):
    """Rounded-rectangle plate. `hole` = (w, d, r) cuts a rounded window through it."""
    def outline(w, d, r, n=10 if w > 2 else 3):
        pts = []
        for cx, cy, start in ((w/2-r, d/2-r, 0), (-w/2+r, d/2-r, 90), (-w/2+r, -d/2+r, 180), (w/2-r, -d/2+r, 270)):
            for i in range(n + 1):
                a = math.radians(start + 90 * i / n)
                pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
        return pts

    bm = bmesh.new()
    r = max(r, 0.001)
    outer = [bm.verts.new((x, y, 0)) for x, y in outline(w, d, r)]
    if hole:
        inner = [bm.verts.new((x, y, 0)) for x, y in outline(*hole)]
        n = len(outer)
        faces = [bm.faces.new((outer[i], outer[(i+1) % n], inner[(i+1) % n], inner[i])) for i in range(n)]
    else:
        faces = [bm.faces.new(outer)]
    ext = bmesh.ops.extrude_face_region(bm, geom=faces)
    bmesh.ops.translate(bm, vec=(0, 0, h), verts=[g for g in ext["geom"] if isinstance(g, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = link(bpy.data.objects.new(name, me), parent, mat)
    ob.location = at
    if bevel:
        mod = ob.modifiers.new("Bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 2
        mod.limit_method = "ANGLE"
        mod.angle_limit = math.radians(50)
        mod.harden_normals = True
    for p in me.polygons:
        p.use_smooth = False
    return ob


def box(name, parent, mat, x0, y0, x1, y1, z, h, r=0.02, bevel=0.006):
    return slab(name, parent, mat, x1 - x0, y1 - y0, h, ((x0 + x1) / 2, (y0 + y1) / 2, z), r, bevel)


def lathe(name, parent, mat, profile, at=(0, 0, 0), steps=96):
    """Spin an (r, z) profile: precision-turned rings."""
    bm = bmesh.new()
    n = len(profile)
    rings = [[bm.verts.new((r * math.cos(2*math.pi*s/steps), r * math.sin(2*math.pi*s/steps), z)) for r, z in profile] for s in range(steps)]
    for s in range(steps):
        a, b = rings[s], rings[(s + 1) % steps]
        for i in range(n - 1):
            bm.faces.new((a[i], b[i], b[i+1], a[i+1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = link(bpy.data.objects.new(name, me), parent, mat)
    ob.location = at
    for p in me.polygons:
        p.use_smooth = True
    mod = ob.modifiers.new("Split", "EDGE_SPLIT")
    mod.split_angle = math.radians(35)
    return ob


def text(name, parent, mat, body, size, x, y, z):
    cu = bpy.data.curves.new(name, "FONT")
    cu.body = body
    cu.size = size
    cu.space_line = 0.82
    cu.space_character = 0.94
    cu.extrude = 0.001
    if FONT:
        cu.font = bpy.data.fonts.load(FONT, check_existing=True)
    ob = link(bpy.data.objects.new(name, cu), parent, mat)
    ob.location = (x, y, z)
    return ob


# ------------------------------------------------------------------- layers

def layer_strategy(p, m):
    slab("Base", p, m["graphite"], W, D, 0.15)
    cols, rows, g = 12, 7, 0.028
    iw, id_ = W - 0.28, D - 0.28
    cw, cd = iw / cols, id_ / rows
    plan = {(1, 5): "alu", (2, 5): "alu", (3, 5): "alu", (1, 3): "alu", (2, 3): "alu",
            (6, 5): "steel", (7, 5): "steel", (6, 4): "steel", (7, 4): "steel", (6, 3): "steel", (7, 3): "steel",
            (1, 1): "steel", (3, 1): "steel", (5, 1): "steel", (7, 1): "steel"}
    for c in range(cols):
        for r in range(rows):
            x0, y0 = -iw/2 + c*cw, -id_/2 + r*cd
            mat = plan.get((c, r))
            if not mat and x0 + cw > PIN[0] - .12 and y0 < PIN[1] + .12:
                continue
            box(f"Pad {c}.{r}", p, m[mat or "graphite"], x0+g/2, y0+g/2, x0+cw-g/2, y0+cd-g/2, 0.148, 0.07 if mat else 0.03, 0.018, 0.005)


def layer_design(p, m):
    slab("Glass", p, m["glass"], W, D, 0.15)
    z = 0.152
    a = [("bone", -1.75, .95, -1.30, 1.04), ("steel", .55, .96, .90, 1.03), ("steel", 1.0, .96, 1.35, 1.03), ("steel", 1.45, .96, 1.75, 1.03),
         ("bone", -1.75, .42, -.15, .62), ("bone", -1.75, .14, -.55, .34), ("steel", -1.75, -.06, -.45, 0.0), ("steel", -1.75, -.18, -.75, -.12),
         ("alu", -1.75, -.44, -1.15, -.28), ("alu", .15, -.44, 1.75, .72),
         ("steel", -1.75, -1.06, -.62, -.62), ("steel", -.52, -1.06, .56, -.62), ("steel", .66, -1.06, 1.46, -.62)]
    for i, (mat, *b) in enumerate(a):
        box(f"Block {i}", p, m[mat], *b, z, 0.05, 0.025)


def layer_development(p, m):
    slab("Chassis", p, m["steel"], W, D, 0.15)
    cells = []

    def split(x0, y0, x1, y1, depth):
        w, d = x1 - x0, y1 - y0
        if depth == 0 or (w < .5 and d < .5) or (depth < 3 and random.random() < .16):
            cells.append((x0, y0, x1, y1))
            return
        k = random.uniform(.36, .64)
        if w > d * 1.1:
            split(x0, y0, x0 + w*k, y1, depth-1)
            split(x0 + w*k, y0, x1, y1, depth-1)
        else:
            split(x0, y0, x1, y0 + d*k, depth-1)
            split(x0, y0 + d*k, x1, y1, depth-1)

    split(-W/2+.14, -D/2+.14, W/2-.14, D/2-.14, 6)
    for i, (x0, y0, x1, y1) in enumerate(cells):
        if x0 < PIN[0] + .12 and x1 > PIN[0] - .12 and y0 < PIN[1] + .12 and y1 > PIN[1] - .12:
            continue
        g = .018
        mat = random.choices(["graphite", "steel", "alu", "bone"], [5, 4, 2.2, .5])[0]
        h = random.choice([.04, .06, .08, .11])
        box(f"Module {i}", p, m[mat], x0+g, y0+g, x1-g, y1-g, .148, h, .02)
        if mat == "graphite" and (x1-x0) > .3 and (y1-y0) > .3:
            box(f"Inlay {i}", p, m["steel"], x0+.08, y0+.08, x1-.08, y1-.08, .148+h-.004, .016, .015)


def layer_performance(p, m):
    slab("Spreader", p, m["steel"], W, D, 0.15)
    n = 46
    for i in range(n):
        x = -W/2 + .16 + (W - .32) * i / (n - 1)
        y0 = -D/2 + (.62 if x > 1.45 else .14)
        box(f"Fin {i}", p, m["alu"], x-.013, y0, x+.013, D/2-.14, .148, .14, .004, .003)


def layer_search(p, m):
    slab("Dial plate", p, m["graphite"], W, D, 0.15)
    c = (-.35, 0, .148)
    for i, (r, w, mat) in enumerate([(.24, .05, "alu"), (.46, .025, "steel"), (.66, .04, "alu"), (.88, .018, "steel"), (1.04, .05, "alu")]):
        lathe(f"Ring {i}", p, m[mat], [(r-w, 0), (r-w, .055), (r-w+.008, .063), (r+w-.008, .063), (r+w, .055), (r+w, 0)], c)
    for i in range(72):
        a = 2 * math.pi * i / 72
        big = i % 6 == 0
        t = slab(f"Tick {i}", p, m["bone" if big else "steel"], .07 if big else .04, .012, .02, (c[0]+1.15*math.cos(a), c[1]+1.15*math.sin(a), .148), .002, 0)
        t.rotation_euler.z = a
    lathe("Lens", p, m["glass"], [(0.001, .085), (.08, .08), (.14, .062), (.18, .03), (.18, 0)], c)
    for i in range(7):
        box(f"Index {i}", p, m["alu" if i == 2 else "steel"], 1.10, .88 - i*.24, 1.10 + [.62, .5, .68, .42, .56, .36, .3][i], .94 - i*.24, .148, .04, .012)


def layer_evolution(p, m):
    slab("Bezel", p, m["alu"], W, D, 0.17, hole=(W-.16, D-.16, .06))
    slab("Screen", p, m["black"], W-.15, D-.15, 0.145, r=.06, bevel=0)
    z = .1465
    text("UI mark", p, m["ui"], "MNGM", .17, -1.74, .88, z)
    for i, x in enumerate((.50, .86, 1.22)):
        box(f"UI nav {i}", p, m["ui_dim"], x, .92, x+.22, .95, z, .001, .008, 0)
    box("UI cta", p, m["ui"], 1.50, .885, 1.76, .985, z, .001, .012, 0)
    text("UI headline", p, m["ui"], "Built to be\nexperienced.", .40, -1.76, .22, z)
    box("UI line a", p, m["ui_dim"], -1.74, -.42, -.50, -.385, z, .001, .01, 0)
    box("UI line b", p, m["ui_dim"], -1.74, -.52, -.80, -.485, z, .001, .01, 0)
    box("UI button", p, m["ui"], -1.74, -.83, -1.20, -.67, z, .001, .012, 0)
    for i, r in enumerate((.16, .32, .48, .64)):
        lathe(f"UI ring {i}", p, m["ui_dim" if i else "ui"], [(r-.006, 0), (r-.006, .001), (r+.006, .001), (r+.006, 0)], (1.08, -.06, z))
    for i, (x0, x1) in enumerate(((-1.74, -.92), (-.84, -.02), (.06, .88))):
        box(f"UI rule {i}", p, m["ui_dim"], x0, -1.04, x1, -1.03, z, .001, .003, 0)


# -------------------------------------------------------------------- scene

def look_at(ob, target):
    ob.rotation_euler = (Vector(target) - ob.location).to_track_quat("-Z", "Y").to_euler()


def area(name, loc, target, size, energy, color=(1, 1, 1)):
    li = bpy.data.lights.new(name, "AREA")
    li.shape = "RECTANGLE"
    li.size, li.size_y = size
    li.energy = energy
    li.color = color
    ob = bpy.data.objects.new(name, li)
    bpy.context.scene.collection.objects.link(ob)
    ob.location = loc
    look_at(ob, target)
    return ob


class Build:
    def __init__(self):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        sc = self.sc = bpy.context.scene
        self.m = build_materials()
        w = sc.world = bpy.data.worlds.new("World")
        w.use_nodes = True
        w.node_tree.nodes["Background"].inputs[0].default_value = (.022, .024, .030, 1)

        self.root = bpy.data.objects.new("Root", None)
        sc.collection.objects.link(self.root)
        self.layers = []
        for i, fn in enumerate((layer_strategy, layer_design, layer_development, layer_performance, layer_search, layer_evolution)):
            e = bpy.data.objects.new(fn.__name__, None)
            sc.collection.objects.link(e)
            e.parent = self.root
            fn(e, self.m)
            self.layers.append(e)

        self.pin = lathe("Pin", self.root, self.m["pin"], [(.001, 0), (.013, 0), (.013, 1), (.001, 1)], (*PIN, 0), 32)
        self.dot = lathe("Dot", self.layers[-1], self.m["pin"], [(.001, .012), (.042, .010), (.05, .004), (.05, 0)], (*PIN, .146), 48)

        self.key = area("Softbox", (-1.5, 4.5, 9), (0, 0, 1), (7, 3), 520, (1, .97, .94))
        self.rim = area("Rim strip", (6.5, 4.0, 3.5), (0, 0, 1.5), (.7, 7), 330, (.80, .86, 1))
        self.rim2 = area("Rim left", (-7, 2.0, 2.0), (0, 0, 1.5), (.5, 7), 170, (.86, .90, 1))
        self.focus = area("Focus", (-2, -5, 4), (0, 0, 1), (4, 1.2), 90)

        self.edge = area("Edge strip", (-5.5, -6, .4), (0, 0, .5), (.5, 3.2), 150, (.9, .93, 1))

        cam = bpy.data.cameras.new("Camera")
        self.cam = bpy.data.objects.new("Camera", cam)
        cam.sensor_fit = "HORIZONTAL"
        sc.collection.objects.link(self.cam)
        sc.camera = self.cam

    # explode, azimuth, elevation, distance, focus height (in layers), screen light, key light
    KEYS = [
        (0.00, -36, 22, 10.3, 2.6, 0, 1.15),   # sealed block
        (0.94, -31, 27, 10.4, 0.25, 0, 0.75),   # strategy
        (1.00, -15, 26, 10.4, 1.10, 0, 0.75),   # design
        (1.00, 10, 26, 10.4, 2.10, 0, 0.75),     # development
        (1.00, 29, 27, 11.2, 3.55, 0, 0.75),    # optimisation
        (0.62, 18, 33, 11.2, 4.3, 0.15, 0.80),  # evolution
        (0.00, -5, 57, 10.6, 3.0, 1.0, 0.05),    # finished interface
    ]
    MOBILE = {"dist": .80, "lens": 50}

    def pose(self, u, kind):
        """u in 0..1. Half-linear, half-eased between keys so every chapter settles."""
        x = min(max(u, 0), 1) * (len(self.KEYS) - 1)
        i = min(int(x), len(self.KEYS) - 2)
        t = x - i
        e = t * t * t * (t * (6 * t - 15) + 10)
        t = .35 * t + .65 * e
        ex, az, el, dist, foc, ui, key = (a + (b - a) * t for a, b in zip(self.KEYS[i], self.KEYS[i + 1]))

        gap = PITCH + (SPREAD - PITCH) * ex
        for n, layer in enumerate(self.layers):
            layer.location.z = n * gap
        self.pin.scale.z = 5 * gap + .14
        top = 5 * gap

        tz = foc * gap + .08
        az, el = math.radians(az), math.radians(el)
        target = Vector((0, 0, tz))
        mobile = kind == "mobile"
        dist *= self.MOBILE["dist"] if mobile else 1
        self.cam.location = target + Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el))) * dist
        look_at(self.cam, target)
        self.cam.data.lens = self.MOBILE["lens"] if mobile else 50
        # Desktop keeps copy on the left; phones keep copy underneath
        self.cam.data.shift_x = 0 if mobile else -.15
        self.cam.data.shift_y = -.14 if mobile else 0

        self.key.location = (-1.5, 4.5, top + 7)
        look_at(self.key, (0, 0, tz))
        self.key.data.energy = 620 * key
        for li, x, y in ((self.rim, 6.5, 4.0), (self.rim2, -7, 2.0)):
            li.location = (x, y, tz + 2.2)
            look_at(li, (0, 0, tz))
        self.edge.location = (-5.5, -6, tz + .3)
        look_at(self.edge, (0, 0, tz))
        self.focus.location = target + Vector((-2.6, -4.6, 3.4))
        look_at(self.focus, target)
        self.focus.data.energy = 150 + 330 * ex

        for name, s in (("ui", 1.15), ("ui_dim", 1.0), ("ui_halo", 1.6)):
            self.m[name].node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = s * ui

    def setup(self, size, samples, engine="CYCLES"):
        sc = self.sc
        sc.render.engine = engine
        sc.render.resolution_x, sc.render.resolution_y = size
        sc.render.resolution_percentage = 100
        sc.render.film_transparent = True
        sc.render.image_settings.file_format = "PNG"
        sc.render.image_settings.color_mode = "RGBA"
        sc.view_settings.view_transform = "AgX"
        sc.view_settings.look = "AgX - Medium High Contrast"
        sc.view_settings.exposure = .55
        if engine == "CYCLES":
            c = sc.cycles
            c.samples = samples
            c.use_adaptive_sampling = True
            c.adaptive_threshold = .03
            c.use_denoising = True
            c.denoiser = "OPENIMAGEDENOISE"
            c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transmission_bounces = 6, 2, 4, 5
            c.caustics_reflective = c.caustics_refractive = False
            c.seed = 3
            sc.render.use_persistent_data = True
            prefs = bpy.context.preferences.addons["cycles"].preferences
            try:
                prefs.compute_device_type = "METAL"
                prefs.get_devices()
                for d in prefs.devices:
                    d.use = d.type == "METAL"
                c.device = "GPU"
            except Exception as err:
                print("CPU render:", err)

    def render(self, u, kind, path):
        self.pose(u, kind)
        self.sc.render.filepath = path
        bpy.ops.render.render(write_still=True)


# ------------------------------------------------------------------- export

def export(b, dst):
    """
    Compact mesh for the website (src/buildScene.js reads it):
      gzip( uint32 header length | JSON | int16 xyz(+pad) | int8 normal(+pad) | uint32 index )
    plus one top-down occlusion map per layer.
    """
    import gzip, json, struct
    from array import array
    os.makedirs(dst, exist_ok=True)
    dg = bpy.context.evaluated_depsgraph_get()
    scale = 32767 / 2.2
    pos, nor, idx, parts, base = array("h"), array("b"), array("I"), [], 0

    groups = {}
    for ob in bpy.context.scene.objects:
        if ob.type not in {"MESH", "FONT"} or not ob.parent or ob.name in {"Pin"}:
            continue
        layer = b.layers.index(ob.parent) if ob.parent in b.layers else None
        if layer is None:
            continue
        groups.setdefault((layer, ob.data.materials[0].name), []).append(ob)

    for (layer, mat), obs in sorted(groups.items()):
        seen, start = {}, len(idx)
        inv = b.layers[layer].matrix_world.inverted()
        for ob in obs:
            me = ob.evaluated_get(dg).to_mesh()
            me.calc_loop_triangles()
            m = inv @ ob.matrix_world
            n3 = m.to_3x3().inverted().transposed()
            for tri in me.loop_triangles:
                for li in tri.loops:
                    co = m @ me.vertices[me.loops[li].vertex_index].co
                    n = (n3 @ me.corner_normals[li].vector).normalized()
                    key = (*(round(c * scale) for c in co), *(round(c * 127) for c in n))
                    i = seen.get(key)
                    if i is None:
                        i = seen[key] = base + len(seen)
                        pos.extend((*key[:3], 0))
                        nor.extend((*key[3:], 0))
                    idx.append(i)
            ob.evaluated_get(dg).to_mesh_clear()
        parts.append({"layer": layer, "material": mat, "start": start, "count": len(idx) - start})
        base += len(seen)

    head = json.dumps({"scale": 1 / scale, "vertices": base, "indices": len(idx), "parts": parts}).encode()
    head += b" " * (-len(head) % 4)
    raw = struct.pack("<I", len(head)) + head + pos.tobytes() + nor.tobytes() + idx.tobytes()
    path = os.path.join(dst, "build.mesh")
    with open(path, "wb") as f:
        f.write(gzip.compress(raw, 9, mtime=0))
    print("EXPORT", base, "verts", len(idx) // 3, "tris", len(raw) // 1024, "KB raw", os.path.getsize(path) // 1024, "KB gz", len(parts), "parts")

    # Occlusion: each layer alone, white, under an even sky, seen from straight above
    white = principled("White", (1, 1, 1), 0, 1)
    sc = b.sc
    b.setup((768, 480), 64)
    sc.view_settings.view_transform, sc.view_settings.look, sc.view_settings.exposure = "Standard", "None", 0
    sc.render.film_transparent = False
    sc.world.node_tree.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1)
    sc.cycles.diffuse_bounces = 1
    for li in (b.key, b.rim, b.rim2, b.focus, b.edge):
        li.hide_render = True
    b.pin.hide_render = True
    b.cam.data.type = "ORTHO"
    b.cam.data.ortho_scale = W
    b.cam.data.shift_x = b.cam.data.shift_y = 0
    b.cam.location, b.cam.rotation_euler = (0, 0, 5), (0, 0, 0)
    sc.view_layers[0].material_override = white
    for n, layer in enumerate(b.layers):
        layer.location.z = 0
        for m, other in enumerate(b.layers):
            for ob in other.children:
                ob.hide_render = m != n
        sc.render.filepath = os.path.join(OUT, f"ao-{n}.png")
        bpy.ops.render.render(write_still=True)


def main(argv):
    os.makedirs(OUT, exist_ok=True)
    mode = argv[0] if argv else "save"
    b = Build()
    if mode == "preview":
        kind, pct, samples = argv[1], float(argv[2]), int(argv[3])
        size = tuple(int(s * pct) for s in SIZE[kind])
        b.setup(size, samples)
        for u in argv[4:]:
            b.render(float(u), kind, os.path.join(OUT, f"preview-{kind}-{u}.png"))
    elif mode == "frames":
        kind, start, count = argv[1], int(argv[2]), int(argv[3])
        b.setup(SIZE[kind], 32)
        n = FRAMES[kind]
        for f in range(start, min(start + count, n)):
            path = os.path.join(OUT, kind, f"{f:03d}.png")
            if not os.path.exists(path):
                b.render(f / (n - 1), kind, path)
    elif mode == "export":
        export(b, argv[1])
    elif mode == "save":
        b.setup(SIZE["desktop"], 48)
        b.sc.frame_end = FRAMES["desktop"] - 1
        b.pose(0, "desktop")
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, "mngm-build.blend"), compress=True)


if __name__ == "__main__":
    main(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:])
