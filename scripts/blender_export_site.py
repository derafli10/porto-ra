"""Bakes blender/workspace_wip.blend and exports one of the site's models.

Run through `npm run models`, which starts Blender 5.3 once per model and passes the
settings as JSON. The .blend file is only read, so hand edits in it are exported too.

Colour and contact shadows are baked into one image per group of parts. The light itself
is not: the room keeps the site's three lights, so the S4 alert can still turn it red.
Metal uses the same images with a reflective material.
"""

import math
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.append(str(Path(__file__).resolve().parent / "blender"))
from kit import CONFIG, export, get_material, principled, select  # noqa: E402

SAMPLES = 8 if CONFIG.get("draft") else 128
STATIC, DYNAMIC, SCREENS = "STATIC_BAKED", "DYNAMIC_PBR", "SCREENS"
TOOLS = ("BREADBOARD", "DEV_BOARD", "MULTIMETER", "SOLDER_SPOOL")

# file: images to bake, each with its size in pixels, how far shadows reach in metres, the
# darkest a shadow gets, how much brighter than in Blender the colours are, the roughness of
# its matte parts, and the parts it covers. A part is an object in the .blend with everything
# parented to it. The brightness makes up for the site's dimmer lights.
MODELS = {
    "desk": (
        ("lightmap_room", 1024, 0.45, 0.4, 1.2, 0.92, ("ROOM",)),
        ("lightmap_desk", 2048, 0.14, 0.35, 1.0, 0.62, ("ZONE_NORTH", "ZONE_SOUTH", "HARDWARE_BENCH", "INSTRUMENT_SHELF", *TOOLS)),
    ),
    "rack": (("rack", 1024, 0.16, 0.45, 1.25, 0.6, ("SERVER_RACK",)),),
    "stm32": (("stm32", 1024, 0.04, 0.4, 1.5, 0.5, ("STM32_MONITOR",)),),
    # What blender_set_dressing.py fixed to the room. Its parts are found by their tag.
    "dressing": (("lightmap_dressing", 2048, 0.2, 0.35, 1.2, 0.7, None),),
}
TAG = "set_dressing"
# Dressing becomes one object per cluster, because nothing on the site looks for its parts by
# name. Not one in all: positions are rounded more the further they are from their object's
# centre, and four metres out that eats details under a millimetre.
JOINED = {"room": "ROOM_DRESSING", "bench": "BENCH_TOOLS", "computer": "COMPUTER_SET"}
# These stay separate, because the site looks for them by name.
NAMED = ("MONITOR_SCREEN", "HEALTH_OLED_SCREEN", "BACK_WALL_WINDOW", "SERVER_LED_")

# Triangles at most, for parts that carry more than their size on screen deserves.
LIMITS = {"MONITOR": 9_000, "MOUSE": 4_000, "DESK_LAMP": 2_400, "DESK_LAMP_ARM": 6_000}
# Share of the image, for the same area. The camera sits closest to the desk top. A second
# number is for the sides of a part, after its visible face is split off.
FACES = {"MAIN_DESK": Vector((0, 0, 1)), "HARDWARE_BENCH": Vector((0, 0, 1)), "SERVER_RACK": Vector((1, 0, 0)),
         "SLAT_PANEL": Vector((0, -1, 0))}
DENSITY = {
    "MAIN_DESK": (2.0, 1.5), "HARDWARE_BENCH": (0.9, 0.4), "SERVER_RACK": (1.0, 0.2), "MAIN_DESK_METAL": 0.4,
    "HARDWARE_BENCH_METAL": 0.35, "INSTRUMENT_SHELF": 1.1, "KEYBOARD": 2.2, "MUG": 2.0, "MOUSE": 2.0,
    "DESK_MAT": 1.7, "MONITOR": 0.8, "DESK_LAMP": 0.9, "DESK_LAMP_ARM": 0.6, "CHAIR": 0.5, "CHAIR_METAL": 0.4,
    "ROOM_WALL_NORTH": 1.3, "ROOM_CEILING": 0.45, "ROOM_FLOOR": 0.7,
    "WINDOW_FRAME": 0.4, "TROPHY_SHELF": 0.7,
    # 1.0 is about 600 pixels per metre here.
    "SLAT_PANEL": (1.0, 0.3), "FRAME_MCU_ART": 1.35, "FRAME_RACK_ART": 1.35, "SHELF_BOOKS": 0.85, "DOOR": 0.55,
    "DOOR_METAL": 0.9, "WALL_SHELVES": 0.6, "WALL_SHELVES_METAL": 0.4, "SKIRTING": 0.2, "PARTS_BOX": 0.7,
    "PLANT_LEAVES": 0.8, "PLANT_SOIL": 0.6, "PLANT_POT": 0.6, "CONDUIT": 0.4, "CONDUIT_METAL": 0.5,
    "RACK_CABLES": 0.3, "POWER_STRIP": 0.4,
    # The STM32 close-up sees these two from 40 cm, the other tools only from across the bench.
    "FLUSH_CUTTER": 2.2, "FLUSH_CUTTER_METAL": 2.2, "SOLDER_REEL": 2.0, "SOLDER_REEL_METAL": 2.0,
    "ESD_MAT": 0.6, "LOGIC_ANALYZER": 1.2, "SCREWDRIVER": 1.2, "TWEEZERS": 3.5, "SOLDERING_STATION": 0.8, "SOLDERING_STAND": 0.7,
    "COMPUTER": 0.3, "COMPUTER_METAL": 0.25, "COMPUTER_CABLES": 0.3,
}
# The same for a material wherever it is used: the felt shows only between the slats.
MATERIAL_DENSITY = {"felt": 0.12}
# Sheet metal without thickness, which the site draws from one side only: the rack's walls.
# They get a dark lining, because the camera sees them from the inside.
LINED = {"SERVER_RACK": "Cube1_auv"}


def fail(message):
    raise SystemExit(f"[models] {message}")


def collection_of(obj):
    return next((c.name for c in obj.users_collection if c.name in (STATIC, DYNAMIC, SCREENS)), None)


def is_named(name):
    return any(name.startswith(prefix) if prefix.endswith("_") else name == prefix for prefix in NAMED)


def stands_alone(material):
    """Lights, and the plain black of thin openings, keep their own material and need no image."""
    if material.name == "void":
        return True
    shader = principled(material)
    colour = shader.inputs["Emission Color"].default_value
    return shader.inputs["Emission Strength"].default_value > 0 and max(colour[:3]) > 0


def triangles(mesh):
    return sum(len(p.vertices) - 2 for p in mesh.polygons)


# Collecting


def find_part(name):
    obj = bpy.data.objects.get(name)
    if obj is None or collection_of(obj) is None:
        fail(f"{name} is not in the export collections of {Path(bpy.data.filepath).name}")
    return obj


def members(root, others):
    """The part and everything under it, stopping at parts that are exported on their own."""
    found = [root]
    for child in root.children:
        if child.name not in others:
            found += members(child, others)
    return found


def dressing_parts():
    return tuple(sorted(o.name for o in bpy.data.objects if TAG in o and o.parent and o.parent.name == "ROOM"))


def check_nothing_left(everywhere):
    """An object in no model would silently be missing from the site."""
    reached = {obj for name in everywhere for obj in members(find_part(name), everywhere - {name})}
    missing = sorted(o.name for o in bpy.data.objects if o.type == "MESH" and collection_of(o) and o not in reached)
    if missing:
        fail(f"In no model: {', '.join(missing)}. Parent them to a part that is exported")


def lighten(obj):
    limit = LIMITS.get(obj.name)
    modifier = next((m for m in obj.modifiers if m.type == "DECIMATE"), None)
    if limit is None:
        return
    count = triangles(obj.data)
    if count > limit:
        modifier = modifier or obj.modifiers.new("Decimate", "DECIMATE")
        modifier.ratio = min(modifier.ratio, limit / count)


def final_mesh(obj, depsgraph):
    """A copy with modifiers applied, in world space."""
    data = bpy.data.meshes.new_from_object(
        obj.evaluated_get(depsgraph), preserve_all_data_layers=True, depsgraph=depsgraph)
    data.transform(obj.matrix_world)
    copy = bpy.data.objects.new(f"out_{obj.name}", data)
    bpy.context.scene.collection.objects.link(copy)
    return copy


def split_faces(obj, wanted):
    """Moves the faces that pass `wanted` into a new object."""
    chosen = {p.index for p in obj.data.polygons if wanted(p)}
    if not chosen or len(chosen) == len(obj.data.polygons):
        return None
    other = obj.copy()
    other.data = obj.data.copy()
    bpy.context.scene.collection.objects.link(other)
    for target, keep in ((other, True), (obj, False)):
        bm = bmesh.new()
        bm.from_mesh(target.data)
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if (f.index in chosen) != keep], context="FACES")
        bm.to_mesh(target.data)
        bm.free()
    return other


def drop_undersides(obj):
    """The camera never goes below the desk tops."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z < -0.99], context="FACES")
    bm.to_mesh(obj.data)
    bm.free()


def line_walls(obj, material):
    """Adds an inward-facing copy of the faces that wear `material`, a millimetre in."""
    index = next(i for i, slot in enumerate(obj.material_slots) if slot.material.name == material)
    obj.data.materials.append(get_material("black"))
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    walls = [f for f in bm.faces if f.material_index == index and f.calc_area() > 0.0005]
    copies = [item for item in bmesh.ops.duplicate(bm, geom=walls)["geom"] if isinstance(item, bmesh.types.BMFace)]
    bmesh.ops.reverse_faces(bm, faces=copies)
    bm.normal_update()
    for vertex in {v for face in copies for v in face.verts}:
        vertex.co += sum((f.normal for f in vertex.link_faces), Vector()).normalized() * 0.001
    for face in copies:
        face.material_index = len(obj.data.materials) - 1
    bm.to_mesh(obj.data)
    bm.free()


def join(objects, name):
    if len(objects) > 1:
        with bpy.context.temp_override(object=objects[0], active_object=objects[0], selected_objects=objects,
                                       selected_editable_objects=objects):
            bpy.ops.object.join()
    objects[0].name = objects[0].data.name = name
    return objects[0]


# Baking


def lay_out(pieces, size):
    """One shared UV map for `pieces`, a list of (object, density)."""
    objects = [obj for obj, _ in pieces]
    # Blender stretches the map to suit a material's picture, so the materials step aside.
    worn = {obj: list(obj.data.materials) for obj in objects}
    for obj in objects:
        for index in range(len(obj.data.materials)):
            obj.data.materials[index] = None
    for obj in objects:
        layers = obj.data.uv_layers
        if not layers:
            layers.new(name="UVMap")
        source = next((layer for layer in layers if layer.active_render), layers[0])
        source.name = "source"
        source.active_render = True
        layers.active = layers.new(name="atlas", do_init=False)
        next(layer for layer in layers if layer.name == "source").active_render = True
    select(objects)
    override = {"object": objects[0], "active_object": objects[0],
                "selected_objects": objects, "selected_editable_objects": objects}
    with bpy.context.temp_override(**override):
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.0, scale_to_bounds=False)
        bpy.ops.uv.select_all(action="SELECT")
        bpy.ops.uv.average_islands_scale()
        bpy.ops.object.mode_set(mode="OBJECT")
    for obj, density in pieces:
        layer = obj.data.uv_layers["atlas"]
        uv = np.empty(len(obj.data.loops) * 2, dtype=np.float32)
        layer.uv.foreach_get("vector", uv)
        layer.uv.foreach_set("vector", uv * density)
    with bpy.context.temp_override(**override):
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.uv.select_all(action="SELECT")
        bpy.ops.uv.pack_islands(rotate=True, scale=True, shape_method="AABB", margin_method="FRACTION", margin=6 / size)
        bpy.ops.object.mode_set(mode="OBJECT")
    for obj, materials in worn.items():
        for index, material in enumerate(materials):
            obj.data.materials[index] = material


def bake(pieces, name, size, distance, floor, gain):
    """Colour times contact shadow. Everything else in the room still casts its shadow."""
    objects = [obj for obj, _ in pieces]
    lay_out(pieces, size)
    materials = {slot.material for obj in objects for slot in obj.material_slots}
    looks = {}
    for material in materials:
        shader = principled(material)
        tree = material.node_tree
        metal = shader.inputs["Metallic"]
        looks[material.name] = (metal.default_value, shader.inputs["Roughness"].default_value)
        # Metal has no diffuse colour of its own, so it would bake black.
        for link in list(metal.links):
            tree.links.remove(link)
        metal.default_value = 0

    nodes = []
    for material in materials:
        node = material.node_tree.nodes.new("ShaderNodeTexImage")
        material.node_tree.nodes.active = node
        nodes.append(node)

    copies = []
    for obj in objects:
        copy = obj.copy()
        copy.data = obj.data.copy()
        bpy.context.scene.collection.objects.link(copy)
        copies.append(copy)
        obj.hide_render = True
    target = join(copies, f"bake_{name}")
    target.data.uv_layers.active = target.data.uv_layers["atlas"]
    target.data.uv_layers["source"].active_render = True
    select([target])

    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.world.light_settings.distance = distance

    def pass_of(kind, samples, side, **options):
        scene.cycles.samples = samples
        image = bpy.data.images.new("pass", side, side, float_buffer=True, is_data=True)
        for node in nodes:
            node.image = image
        with bpy.context.temp_override(object=target, active_object=target, selected_objects=[target],
                                       selected_editable_objects=[target]):
            bpy.ops.object.bake(type=kind, margin=3, margin_type="EXTEND", use_clear=True, **options)
        pixels = np.empty(side * side * 4, dtype=np.float32)
        image.pixels.foreach_get(pixels)
        bpy.data.images.remove(image)
        return pixels.reshape(side, side, 4)[..., :3]

    colour = pass_of("DIFFUSE", 4, size, pass_filter={"COLOR"}).reshape(-1, 3)
    # Shadows are soft, so half the size with more samples is cleaner and four times faster.
    shadow = enlarge(pass_of("AO", SAMPLES, size // 2)[..., 0]).reshape(-1, 1)
    bpy.data.meshes.remove(target.data)

    linear = colour * gain * (floor + (1 - floor) * shadow)
    # WebP turns dark areas blocky. A dark image is stored brighter, and the material darkens
    # it again by the same amount.
    lift = float(np.clip(0.95 / max(linear.max(), 1e-3), 1, 8))
    linear = np.clip(linear * lift, 0, 1)
    encoded = np.where(linear <= 0.0031308, linear * 12.92, 1.055 * np.power(linear, 1 / 2.4, where=linear > 0, out=np.zeros_like(linear)) - 0.055)
    image = bpy.data.images.new(name, size, size)
    pixels = np.ones((size * size, 4), dtype=np.float32)
    pixels[:, :3] = encoded
    image.pixels.foreach_set(pixels.ravel())
    image.pack()
    return image, looks, 1 / lift


def enlarge(grey):
    """Twice the size, blending between neighbours."""
    side = grey.shape[0]
    at = (np.arange(side * 2) + 0.5) / 2 - 0.5
    low = np.clip(np.floor(at).astype(int), 0, side - 1)
    high = np.minimum(low + 1, side - 1)
    share = np.clip(at - low, 0, 1).astype(np.float32)
    rows = grey[low] * (1 - share[:, None]) + grey[high] * share[:, None]
    return rows[:, low] * (1 - share) + rows[:, high] * share


def baked_material(name, image, tint, roughness, metalness):
    material = bpy.data.materials.new(name)
    shader = principled(material)
    texture = material.node_tree.nodes.new("ShaderNodeTexImage")
    texture.image = image
    tree = material.node_tree
    if tint == 1:
        tree.links.new(texture.outputs["Color"], shader.inputs["Base Color"])
    else:
        # Image times colour, wired the way the glTF exporter recognises.
        mix = tree.nodes.new("ShaderNodeMix")
        mix.data_type, mix.blend_type = "RGBA", "MULTIPLY"
        sockets = {socket.identifier: socket for socket in mix.inputs}
        sockets["Factor_Float"].default_value = 1
        sockets["B_Color"].default_value = (tint, tint, tint, 1)
        tree.links.new(texture.outputs["Color"], sockets["A_Color"])
        tree.links.new(next(s for s in mix.outputs if s.identifier == "Result_Color"), shader.inputs["Base Color"])
    shader.inputs["Roughness"].default_value = roughness
    shader.inputs["Metallic"].default_value = metalness
    material.use_backface_culling = True
    return material


def finish_material(image, tint, look, matte, dynamic, cache):
    """Matte parts share one material. Metal falls into a satin and a bright one."""
    metalness, roughness = look
    if not dynamic and metalness < 0.5:
        key = ("matte", matte, 0.0)
    elif metalness >= 0.5:
        key = ("bright", 0.34, 0.75)
    else:
        key = ("satin", 0.48, 0.35)
    if key not in cache:
        cache[key] = baked_material(f"{image.name}_{key[0]}", image, tint, key[1], key[2])
    return cache[key]


# Building the output


def build_group(settings, parts_elsewhere):
    image_name, size, distance, floor, gain, matte, names = settings
    depsgraph = bpy.context.evaluated_depsgraph_get()
    pieces, by_part, separate = [], {}, []
    for name in names:
        root = find_part(name)
        for obj in members(root, parts_elsewhere - {name}):
            if obj.type != "MESH":
                continue
            copy = final_mesh(obj, depsgraph)
            if is_named(obj.name):
                separate.append((copy, obj, name))
                obj.hide_render = True
                continue
            obj.hide_render = True
            if obj.name in LINED:
                line_walls(copy, LINED[obj.name])
            density = DENSITY.get(obj.name, 1.0)
            dynamic = collection_of(obj) == DYNAMIC and name not in TOOLS
            if obj.name in ("MAIN_DESK", "HARDWARE_BENCH", "DESK_MAT"):
                drop_undersides(copy)
            chunks = [(copy, density if isinstance(density, float) else density[1])]
            for material, share in MATERIAL_DENSITY.items():
                inside = [i for i, slot in enumerate(copy.material_slots) if slot.material.name == material]
                apart = split_faces(copy, lambda p: p.material_index in inside) if inside else None
                if apart:
                    chunks.append((apart, share))
            if obj.name in FACES:
                front = split_faces(copy, lambda p: p.normal.dot(FACES[obj.name]) > 0.5)
                if front:
                    chunks.append((front, density[0]))
            for chunk, share in chunks:
                plain = [i for i, slot in enumerate(chunk.material_slots) if stands_alone(slot.material)]
                alone = split_faces(chunk, lambda p: p.material_index in plain) if plain else None
                if alone:
                    by_part.setdefault(name, []).append((alone, dynamic, True))
                elif len(plain) == len(chunk.material_slots) and plain:
                    by_part.setdefault(name, []).append((chunk, dynamic, True))
                    continue
                pieces.append((chunk, share))
                by_part.setdefault(name, []).append((chunk, dynamic, False))

    image, looks, tint = bake(pieces, image_name, size, distance, floor, gain)
    cache = {}
    outputs = []
    for name, chunks in by_part.items():
        for obj, dynamic, glow in chunks:
            if not glow:
                for index, slot in enumerate(obj.data.materials):
                    obj.data.materials[index] = finish_material(image, tint, looks[slot.name], matte, dynamic, cache)
                merge_materials(obj)
            keep_uv(obj, None if glow else "atlas")
        source = find_part(name)
        joined = join([obj for obj, *_ in chunks], f"out_part_{name}")
        merge_materials(joined)
        outputs.append((joined, name, source.matrix_world.translation.copy()))
    return outputs, separate


def merge_materials(obj):
    """Drops unused and repeated slots, so each material is drawn once."""
    materials = list(obj.data.materials)
    used = [materials[p.material_index] for p in obj.data.polygons]
    order = list(dict.fromkeys(used))
    obj.data.materials.clear()
    for material in order:
        obj.data.materials.append(material)
    obj.data.polygons.foreach_set("material_index", [order.index(material) for material in used])


def keep_uv(obj, name):
    for layer in [layer.name for layer in obj.data.uv_layers if layer.name != name]:
        obj.data.uv_layers.remove(obj.data.uv_layers[layer])
    if name:
        obj.data.uv_layers[name].name = "UVMap"
        obj.data.uv_layers["UVMap"].active_render = True


def main():
    model = CONFIG.get("model")
    if model not in MODELS or not CONFIG.get("out"):
        fail("Run this through `npm run models`")
    if bpy.context.scene.world is None:
        bpy.context.scene.world = bpy.data.worlds.new("World")
    models = {name: tuple((*rest, names or dressing_parts()) for *rest, names in groups) for name, groups in MODELS.items()}
    groups = models[model]
    everywhere = {name for groups_ in models.values() for *_, names in groups_ for name in names}
    check_nothing_left(everywhere)
    if not groups[0][-1]:
        fail("The scene has no set dressing. Run scripts/blender_set_dressing.py first")
    for obj in bpy.data.objects:
        if obj.type == "MESH" and collection_of(obj):
            lighten(obj)
    bpy.context.view_layer.update()

    outputs, separate = [], []
    for settings in groups:
        made, named = build_group(settings, everywhere)
        outputs += made
        separate += named

    if model == "dressing":
        clusters = {}
        for obj, name, _ in outputs:
            clusters.setdefault(JOINED[find_part(name)[TAG]], []).append(obj)
        outputs = []
        for name, parts in clusters.items():
            whole = join(parts, f"out_{name}")
            merge_materials(whole)
            points = [v.co for v in whole.data.vertices]
            center = Vector([(min(p[i] for p in points) + max(p[i] for p in points)) / 2 for i in range(3)])
            outputs.append((whole, name, center))

    results = {}
    keep = set()
    for obj, name, pivot in outputs:
        results[name] = (obj, pivot)
        keep.add(obj)
    for obj, source, part in separate:
        # The window shows a picture. The other screens and lights need no map.
        pictured = any(node.type == "TEX_IMAGE" for slot in obj.data.materials for node in slot.node_tree.nodes)
        keep_uv(obj, "UVMap" if pictured else None)
        keep.add(obj)
    names = {obj: name for name, (obj, _) in results.items()} | {obj: source.name for obj, source, _ in separate}
    for obj in list(bpy.data.objects):
        if obj not in keep:
            bpy.data.objects.remove(obj)

    for name, (obj, pivot) in results.items():
        obj.data.transform(Matrix.Translation(-pivot))
        obj.matrix_world = Matrix.Translation(pivot)
    for obj, source_name, part in [(o, names[o], p) for o, _, p in separate]:
        parent, base = results[part]
        points = [v.co for v in obj.data.vertices]
        center = Vector([(min(p[i] for p in points) + max(p[i] for p in points)) / 2 for i in range(3)])
        obj.data.transform(Matrix.Translation(-center))
        obj.parent = parent
        obj.matrix_parent_inverse = Matrix.Identity(4)
        obj.matrix_basis = Matrix.Translation(center - base)
    for obj, name in names.items():
        obj.name = obj.data.name = name
    bpy.ops.outliner.orphans_purge(do_recursive=True)
    export(CONFIG["out"], CONFIG.get("quality", 90))


main()
