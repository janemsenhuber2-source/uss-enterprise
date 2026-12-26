"""Builds the ships in Blender and bakes their finish.

  python -m venv v && v/bin/pip install bpy
  v/bin/python scripts/ships/build.py drone --look out.png   # quick picture
  v/bin/python scripts/ships/build.py drone                  # public/ships/
"""

import argparse
import gzip
import math
import os
import struct
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit
from friends import friends
from ships import ships

ships = {**ships, **friends}

parser = argparse.ArgumentParser()
parser.add_argument("names", nargs="*", default=list(ships))
parser.add_argument("--look")
parser.add_argument("--turn", type=float, default=0.6)
parser.add_argument("--tilt", type=float, default=0.2)
parser.add_argument("--out", default=os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public/ships"))
args = parser.parse_args()

# finish: color, second color, roughness, metal, glow strength
FINISH = {
    kit.ARMOR: ((0.075, 0.088, 0.108), (0.15, 0.165, 0.19), 0.36, 0),
    kit.DARK: ((0.018, 0.02, 0.025), (0.045, 0.048, 0.055), 0.5, 0),
    kit.TRIM: ((0.2, 0.135, 0.075), (0.34, 0.24, 0.14), 0.32, 0),
    kit.BONE: ((0.42, 0.44, 0.46), (0.6, 0.62, 0.64), 0.4, 0),
    kit.GLOW: ((0.9, 0.9, 0.9), (0.9, 0.9, 0.9), 0.5, 1),
    kit.ENGINE: ((0.9, 0.9, 0.9), (0.9, 0.9, 0.9), 0.5, 1),
    kit.WINDOW: ((1.0, 0.72, 0.4), (1.0, 0.72, 0.4), 0.5, 1),
    kit.HEAT: ((1.0, 0.3, 0.05), (1.0, 0.3, 0.05), 0.5, 1),
    kit.PAINT: ((0.3, 0.1, 0.03), (0.42, 0.15, 0.05), 0.42, 0),
    kit.SOLAR: ((0.012, 0.04, 0.12), (0.03, 0.09, 0.24), 0.2, 0),
    kit.GLASS: ((0.05, 0.12, 0.16), (0.07, 0.17, 0.22), 0.16, 0),
    kit.RED: ((1.0, 0.1, 0.05), (1.0, 0.1, 0.05), 0.5, 1),
    kit.GREEN: ((0.18, 1.0, 0.6), (0.18, 1.0, 0.6), 0.5, 1),
}


def material(finish, colors, dirt=1.0):
    low, high, rough, glow = {**FINISH, **colors}[finish]
    m = bpy.data.materials.new(str(finish))
    m.use_nodes = True
    t = m.node_tree
    n, l = t.nodes, t.links
    n.clear()

    def node(kind, inputs=None, **props):
        o = n.new(kind)
        for k, v in props.items():
            setattr(o, k, v)
        for k, v in (inputs or {}).items():
            if isinstance(v, bpy.types.NodeSocket):
                l.new(v, o.inputs[k])
            else:
                o.inputs[k].default_value = v
        return o

    def math_(op, a, b=0.0, c=0.0, clamp=False):
        return node("ShaderNodeMath", {0: a, 1: b, 2: c}, operation=op, use_clamp=clamp).outputs[0]

    def ramp(x, a, b):
        return node("ShaderNodeMapRange", {"Value": x, "From Min": a, "From Max": b}, clamp=True, interpolation_type="SMOOTHSTEP").outputs[0]

    def mix(k, a, b, mode="MIX"):
        o = node("ShaderNodeMix", data_type="RGBA", blend_type=mode)
        for i, v in ((0, k), (6, a), (7, b)):
            if isinstance(v, bpy.types.NodeSocket):
                l.new(v, o.inputs[i])
            else:
                o.inputs[i].default_value = v
        return o.outputs[2]

    where = node("ShaderNodeTexCoord").outputs["Object"]
    tone = node("ShaderNodeAttribute", attribute_name="tone").outputs["Color"]
    split = node("ShaderNodeSeparateColor", {0: tone}).outputs
    out = {}
    if glow:
        out["color"] = node("ShaderNodeRGB").outputs[0]
        out["color"].default_value = (*low, 1)
        out["rough"] = node("ShaderNodeValue").outputs[0]
        out["rough"].default_value = rough
        out["glow"] = node("ShaderNodeValue").outputs[0]
        out["glow"].default_value = 1
        out["normal"] = None
    else:
        coarse = node("ShaderNodeTexNoise", {"Vector": where, "Scale": 2.2, "Detail": 6, "Roughness": 0.62}).outputs[0]
        fine = node("ShaderNodeTexNoise", {"Vector": where, "Scale": 16, "Detail": 5, "Roughness": 0.7}).outputs[0]
        # Small panels on the plates, like the tiles of the Enterprise.
        grid = node("ShaderNodeAttribute", attribute_name="grid").outputs["Vector"]
        plated = node("ShaderNodeSeparateXYZ", {0: grid}).outputs[2]
        flat2 = node("ShaderNodeVectorMath", {0: grid, 1: (1, 1, 0)}, operation="MULTIPLY").outputs[0]

        def bricks(width, height, seam):
            o = node("ShaderNodeTexBrick", {"Vector": flat2, "Color1": (0, 0, 0, 1), "Color2": (1, 1, 1, 1), "Mortar": (0, 0, 0, 1), "Scale": 1, "Mortar Size": seam, "Mortar Smooth": 0.3, "Brick Width": width, "Row Height": height})
            o.offset, o.squash, o.squash_frequency = 0.37, 1.7, 3
            return node("ShaderNodeSeparateColor", {0: o.outputs[0]}).outputs[0], o.outputs[1]

        tile, line = bricks(0.3, 0.17, 0.0045)
        small, _ = bricks(0.1, 0.045, 0.004)
        # A few of them are vents.
        vent = math_("MULTIPLY", math_("GREATER_THAN", tile, 0.9), math_("LESS_THAN", node("ShaderNodeTexWave", {"Vector": flat2, "Scale": 9}, wave_type="BANDS").outputs["Fac"], 0.5))
        mark = math_("MULTIPLY", plated, math_("MAXIMUM", line, vent))
        gap = math_("SUBTRACT", 1.0, mark)
        tile = math_("ADD", math_("MULTIPLY", tile, 0.7), math_("MULTIPLY", small, 0.3))
        # Worn edges, from the difference to a rounded normal.
        soft = node("ShaderNodeBevel", {"Radius": 0.035}, samples=6).outputs[0]
        geo = node("ShaderNodeNewGeometry")
        flat = node("ShaderNodeVectorMath", {0: soft, 1: geo.outputs["Normal"]}, operation="DOT_PRODUCT").outputs["Value"]
        hollow = node("ShaderNodeAmbientOcclusion", {"Distance": 0.28}, samples=8).outputs["AO"]
        edge = math_("MULTIPLY", ramp(math_("SUBTRACT", 1.0, flat), 0.015, 0.16), ramp(math_("ADD", fine, math_("MULTIPLY", coarse, 0.5)), 0.62, 0.86))
        edge = math_("MULTIPLY", edge, ramp(hollow, 0.45, 0.8))
        base = mix(math_("ADD", math_("MULTIPLY", split[0], 0.62), math_("MULTIPLY", tile, 0.38)), (*low, 1), (*high, 1))
        base = mix(math_("MULTIPLY", math_("SUBTRACT", 1.0, gap), 0.62 if finish == kit.ARMOR else 0.3), base, (0.006, 0.007, 0.009, 1))
        # Soot gathers in the corners and trails along the hull.
        trail = node("ShaderNodeTexNoise", {"Vector": node("ShaderNodeMapping", {"Vector": where, "Scale": (5, 5, 0.7)}).outputs[0], "Scale": 1.6, "Detail": 4}).outputs[0]
        grime = math_("MAXIMUM", math_("MULTIPLY", ramp(math_("SUBTRACT", 1.0, hollow), 0.15, 0.85), 0.8), math_("MULTIPLY", ramp(trail, 0.54, 0.78), 0.45))
        grime = math_("MULTIPLY", grime, dirt)
        base = mix(grime, base, (0.012, 0.011, 0.012, 1))
        metal = tuple(min(0.85, 0.2 + 2.0 * v) for v in high)
        base = mix(math_("MULTIPLY", edge, 0.85), base, (*metal, 1))
        out["color"] = base
        r = math_("ADD", rough, math_("MULTIPLY", math_("SUBTRACT", coarse, 0.5), 0.5))
        r = math_("ADD", r, math_("MULTIPLY", math_("SUBTRACT", tile, 0.5), 0.22))
        r = math_("ADD", r, math_("MULTIPLY", grime, 0.3))
        out["rough"] = math_("SUBTRACT", r, math_("MULTIPLY", edge, 0.16), clamp=True)
        out["glow"] = node("ShaderNodeValue").outputs[0]
        out["glow"].default_value = 0
        height = math_("ADD", gap, math_("MULTIPLY", fine, 0.12))
        out["normal"] = node("ShaderNodeBump", {"Height": height, "Strength": 0.5, "Distance": 0.014, "Normal": soft}).outputs[0]
    bsdf = node("ShaderNodeBsdfPrincipled", {"Base Color": out["color"], "Roughness": out["rough"], "Metallic": 0 if glow else 0.7})
    if out["normal"]:
        l.new(out["normal"], bsdf.inputs["Normal"])
    if glow:
        l.new(out["color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = 6
    end = node("ShaderNodeOutputMaterial")
    l.new(bsdf.outputs[0], end.inputs[0])
    emit = node("ShaderNodeEmission")
    ao = node("ShaderNodeAmbientOcclusion", {"Distance": 1.6}, samples=24).outputs["AO"]
    data = node("ShaderNodeCombineColor", {0: ao, 1: out["rough"], 2: out["glow"]}).outputs[0]
    m["kit"] = 1
    return m, dict(tree=t, end=end, bsdf=bsdf, emit=emit, color=out["color"], data=data, node=node)


def assemble(name):
    build, size = ships[name]
    s = build()
    rng = np.random.default_rng(5)
    verts, faces, slots, tone, grid, center, door = [], [], [], [], [], [], []
    base = 0
    for p in s.pieces:
        v = p["v"]
        verts.append(v)
        for f in p["f"]:
            faces.append([base + i for i in f])
            slots.append(p["m"])
        c = np.array([rng.random(), rng.random(), rng.random()])
        tone.append(np.tile(c, (len(v), 1)))
        g = p.get("grid")
        grid.append(np.zeros((len(v), 3)) if g is None else np.column_stack([g + c[:2] * 7, np.ones(len(v))]))
        center.append(np.tile((v.min(0) + v.max(0)) / 2, (len(v), 1)))
        door.append(np.full(len(v), p["door"]))
        base += len(v)
    verts = np.concatenate(verts)
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts.tolist(), [], faces)
    used = sorted(set(slots))
    colors = getattr(s, "colors", {})
    mats = []
    for f in used:
        m, info = material(f, colors, getattr(s, "grime", 1.0))
        me.materials.append(m)
        mats.append(info)
    me.polygons.foreach_set("material_index", [used.index(i) for i in slots])
    a = me.color_attributes.new("tone", "FLOAT_COLOR", "POINT")
    a.data.foreach_set("color", np.column_stack([np.concatenate(tone), np.ones(base)]).ravel())
    a = me.color_attributes.new("grid", "FLOAT_COLOR", "POINT")
    a.data.foreach_set("color", np.column_stack([np.concatenate(grid), np.ones(base)]).ravel())
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    me.update()
    me.set_sharp_from_angle(angle=math.radians(38))
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    return o, mats, size, np.concatenate(center), np.concatenate(door)


def look(o, path):
    """A picture with the light of the game, from the side of the window."""
    sc = bpy.context.scene
    r = max(np.linalg.norm(np.array([v.co for v in o.data.vertices]), axis=1))
    # y is up here, so the camera stands on z and looks back.
    a, b = args.turn, args.tilt
    d = np.array([math.sin(a) * math.cos(b), math.sin(b), math.cos(a) * math.cos(b)])
    from mathutils import Vector

    def aim(ob, p):
        ob.location = Vector(p)
        q = Vector(p).normalized()
        up = Vector((0, 1, 0))
        x = up.cross(q).normalized()
        from mathutils import Matrix

        ob.matrix_world = Matrix.LocRotScale(Vector(p), Matrix((x, q.cross(x), q)).transposed().to_quaternion(), None)

    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.lens = 85
    sc.collection.objects.link(cam)
    aim(cam, d * r * 5.2)
    sc.camera = cam
    for p, e, c, w in (((-4, 5, 5), 1500, (1, 0.94, 0.86), 3), ((6, 1.5, -5), 1800, (0.35, 0.6, 1), 5), ((0, -6, 3), 260, (0.3, 0.55, 1), 8)):
        li = bpy.data.lights.new("l", "AREA")
        li.energy, li.color, li.size = e * (r / 3) ** 2, c, w
        ob = bpy.data.objects.new("l", li)
        sc.collection.objects.link(ob)
        aim(ob, np.array(p) * r / 3)
    w = bpy.data.worlds.new("w")
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (0.012, 0.02, 0.04, 1)
    sc.world = w
    sc.render.resolution_x, sc.render.resolution_y = 900, 640
    sc.cycles.samples = 24
    sc.cycles.use_denoising = True
    sc.render.filepath = path
    sc.render.image_settings.file_format = "PNG"
    bpy.ops.render.render(write_still=True)


def bake(o, mats, size):
    """Three textures: color, then shade, roughness and glow, then normals."""
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.quads_convert_to_tris()
    bpy.ops.uv.smart_project(angle_limit=math.radians(58), island_margin=0.0, area_weight=0.6, scale_to_bounds=False)
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(rotate=True, margin_method="ADD", margin=2.2 / size)
    bpy.ops.object.mode_set(mode="OBJECT")
    sc = bpy.context.scene
    images = {}
    for kind in ("color", "data", "normal"):
        im = bpy.data.images.new(kind, size, size, alpha=False, float_buffer=False)
        im.colorspace_settings.name = "sRGB" if kind == "color" else "Non-Color"
        for m in mats:
            t = m["tree"]
            tex = m.setdefault("tex", m["node"]("ShaderNodeTexImage"))
            tex.image = im
            t.nodes.active = tex
            if kind == "normal":
                t.links.new(m["bsdf"].outputs[0], m["end"].inputs[0])
            else:
                t.links.new(m[kind], m["emit"].inputs[0])
                t.links.new(m["emit"].outputs[0], m["end"].inputs[0])
        sc.cycles.samples = 12 if kind != "normal" else 8
        bpy.ops.object.bake(type="NORMAL" if kind == "normal" else "EMIT", margin=6, use_clear=True)
        images[kind] = im
    return images


def write(name, o, images, center, door, out):
    os.makedirs(out, exist_ok=True)
    sc = bpy.context.scene
    st = sc.render.image_settings
    st.file_format = "WEBP"
    st.color_mode = "RGB"
    for kind, im in images.items():
        st.quality = {"color": 86, "data": 84, "normal": 90}[kind]
        sc.view_settings.view_transform = "Raw" if kind != "color" else "Standard"
        im.file_format = "WEBP"
        im.filepath_raw = os.path.join(out, name + "-" + kind + ".webp")
        im.save(quality=st.quality)
    me = o.data
    me.calc_tangents()
    n = len(me.loops)
    vi = np.zeros(n, int)
    me.loops.foreach_get("vertex_index", vi)
    co = np.zeros(len(me.vertices) * 3)
    me.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3)
    nor, tan, sign = np.zeros(n * 3), np.zeros(n * 3), np.zeros(n)
    me.loops.foreach_get("normal", nor)
    me.loops.foreach_get("tangent", tan)
    me.loops.foreach_get("bitangent_sign", sign)
    uv = np.zeros(n * 2)
    me.uv_layers.active.uv.foreach_get("vector", uv)
    reach = float(np.abs(co).max())

    def pack(x, k):
        return np.clip(np.round(np.asarray(x) * k), -k, k)

    rows = np.column_stack([
        pack(co[vi] / reach, 32767), door[vi],
        pack(nor.reshape(-1, 3), 127), np.zeros(n),
        pack(tan.reshape(-1, 3), 127), pack(sign, 127),
        np.round(np.clip(uv.reshape(-1, 2), 0, 1) * 65535),
        pack(center[vi] / reach, 127), np.zeros(n),
    ]).astype(np.int64)
    rows, index = np.unique(rows, axis=0, return_inverse=True)
    index = index.reshape(-1)
    # Neighbors in the file are neighbors on the ship.
    first = np.full(len(rows), len(index))
    np.minimum.at(first, index, np.arange(len(index)))
    order = np.argsort(first)
    place = np.empty(len(order), int)
    place[order] = np.arange(len(order))
    rows, index = rows[order], place[index]
    k = len(rows)
    with gzip.GzipFile(os.path.join(out, name + ".bin"), "wb", mtime=0) as f:
        f.write(struct.pack("<IIf", k, len(index), reach))
        f.write(rows[:, 0:4].astype("<i2").tobytes())
        f.write(rows[:, 4:8].astype("i1").tobytes())
        f.write(rows[:, 8:12].astype("i1").tobytes())
        f.write(rows[:, 12:14].astype("<u2").tobytes())
        f.write(rows[:, 14:18].astype("i1").tobytes())
        f.write(index.astype("<u4" if k > 65535 else "<u2").tobytes())
    print(name, k, "vertices", len(index) // 3, "triangles", {x: os.path.getsize(os.path.join(out, x)) // 1024 for x in sorted(os.listdir(out)) if x.startswith(name)})


for name in args.names:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    o, mats, size, center, door = assemble(name)
    print(name, len(o.data.vertices), "vertices")
    if args.look:
        look(o, args.look if len(args.names) == 1 else args.look.replace(".png", "-" + name + ".png"))
    else:
        write(name, o, bake(o, mats, size), center, door, args.out)
