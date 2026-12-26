"""Builds blender/workspace_wip.blend from the greybox guide, raw_assets and Poly Haven.

    python scripts/fetch_polyhaven_assets.py
    blender --background --factory-startup --python scripts/blender_assemble_scene.py -- --previews

Blender 5.3. Starts from nothing every time, so never edit the result by hand and rerun
this: save hand edits under another name. `--previews` also renders blender/previews.
`--only-previews` renders the saved file as it is. Then run scripts/blender_audit_prep.py.

Positions and sizes are read from the guide. Blender puts Z up; `kit.py` shapes take the
site's axes, with Y up, and `site()` converts.
"""

import json
import math
import sys
from collections import defaultdict
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parent.parent
sys.path.append(str(ROOT / "scripts" / "blender"))
import kit  # noqa: E402
import rack_units  # noqa: E402
from kit import Part, get_material, linear, move, principled, turn  # noqa: E402
from props import bench, bench_tools, chair, keyboard, mug  # noqa: E402

BLENDER = ROOT / "blender"
RAW = BLENDER / "raw_assets"
CACHE = BLENDER / "polyhaven_cache"
OUTPUT = BLENDER / "workspace_wip.blend"
PREVIEWS = BLENDER / "previews"
SITE_ENVIRONMENT = ROOT / "public" / "env" / "workspace.hdr"
# Pixels along a side of the sharpest and the blurriest level. three.js expects 8 for the last.
ENVIRONMENT_SIZE, ENVIRONMENT_SMALLEST = 32, 8

REFERENCE, STATIC, DYNAMIC, SCREENS = "REFERENCE", "STATIC_BAKED", "DYNAMIC_PBR", "SCREENS"
ZONES = ("ROOM", "ZONE_NORTH", "ZONE_WEST", "ZONE_SOUTH", "ZONE_EAST")
METALS = {"frame", "metal", "gold", "copper", "anodised_trim"}

HEAVY = 20_000  # triangles, above which an imported prop gets a Decimate modifier
SLACK = 0.002  # metres a part may float or sink
MOUSE_LENGTH = 0.1
# The lamp clamps to the back edge of the desk, left of the monitor, so the opening shot
# shows it. The arm turns towards the desk. src/scene/lighting.ts has the light under its shade.
LAMP_SCALE = 0.75
LAMP_X = -0.66
LAMP_TURN = 22  # degrees
# Measured on the pinned model: underside of the clamp's top plate, the back and floor of its
# jaw, and the pin the arm turns on.
LAMP_PLATE = 0.0005
LAMP_JAW = -0.0187
LAMP_JAW_FLOOR = -0.0465
LAMP_PIN = -0.0315

kit.SURFACES.update({
    # The graphite and frame greys of the live models, a little darker for this scene.
    "bezel": (0x17181A, 0.45, 0.1),
    "stand": (0x2E3135, 0.38, 0.6),
    "anodised": (0x2A2D32, 0.42, 0.35),
    "anodised_deck": (0x3E4146, 0.42, 0.35),
    "anodised_trim": (0x8C9096, 0.3, 0.8),
    "pcb_black": (0x15171A, 0.6, 0.0),
    "chip": (0x1A1B1D, 0.5, 0.0),
    "copper": (0xB87A4B, 0.35, 0.8),
    "rubber": (0x0C0D0E, 0.95, 0.0),
    "void": (0x060708, 0.95, 0.0),
})
kit.GLOWS.update({
    # Placeholders: the site draws its own picture on both screens.
    "screen": (0x07090C, 0x1C3040, 0.5),
    "oled": (0x050607, 0x2E6F68, 0.35),
    "bulb": (0x2A2118, 0xFFD9A0, 2.0),
    "strip": (0x3A2A12, 0xD08A2E, 1.1),
})


# Small helpers


def fail(message):
    raise SystemExit(f"[assemble] {message}")


def site(vector):
    """Blender axes to the site's."""
    return Vector((vector[0], vector[2], -vector[1]))


def ref(name):
    return bpy.data.objects.get(f"REF_{name}") or fail(f"The guide has no {name}")


def bounds(obj):
    points = np.empty(len(obj.data.vertices) * 3)
    obj.data.vertices.foreach_get("co", points)
    matrix = np.array(obj.matrix_world)
    points = points.reshape(-1, 3) @ matrix[:3, :3].T + matrix[:3, 3]
    return Vector(points.min(axis=0)), Vector(points.max(axis=0))


def ref_box(name):
    """Centre and size of a guide mesh in the site's axes, ready for Part.box."""
    low, high = bounds(ref(name))
    size = high - low
    return site((low + high) / 2), Vector((size.x, size.z, size.y))


class Scene:
    """Collects finished objects with the collection, parent and pivot each one gets."""

    def __init__(self):
        self.entries = []
        self.rests = []

    def add(self, obj, collection, parent, pivot="base"):
        self.entries.append((obj, collection, parent, pivot))
        return obj

    def build(self, part, collection, parent, pivot="base"):
        return self.add(part.build(), collection, parent, pivot)

    def rest(self, obj, height, on, *attached):
        """Sets `obj` down on `height`, with whatever is `attached`, if it is a hair off."""
        gap = bounds(obj)[0].z - height
        if 1e-4 < abs(gap) <= SLACK:
            for part in (obj, *attached):
                part.matrix_world = Matrix.Translation((0, 0, -gap)) @ part.matrix_world
            bpy.context.view_layer.update()
        self.rests.append((obj, height, on))


# 2A. The guide


def start_clean():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for name in (REFERENCE, STATIC, DYNAMIC, SCREENS):
        collection = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(collection)
    bpy.context.scene.unit_settings.system = "METRIC"


def import_gltf(path):
    if not path.exists():
        fail(f"{path.relative_to(ROOT).as_posix()} is missing")
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(path))
    bpy.context.view_layer.update()
    return [obj for obj in bpy.data.objects if obj not in before]


def move_to(obj, collection):
    for current in list(obj.users_collection):
        current.objects.unlink(obj)
    bpy.data.collections[collection].objects.link(obj)


def set_up_reference():
    for obj in import_gltf(BLENDER / "greybox-guide.glb"):
        move_to(obj, REFERENCE)
        obj.name = f"REF_{obj.name}"
        if obj.data:
            obj.data.name = obj.name
        obj.display_type = "WIRE"
        obj.hide_render = True
    for material in bpy.data.materials:
        material.name = f"REF_{material.name}"


# Imported meshes


def import_meshes(path):
    """World-space meshes by name. Sketchfab's nested empties are dropped."""
    objects = import_gltf(path)
    meshes = {}
    for obj in objects:
        if obj.type != "MESH":
            continue
        world = obj.matrix_world.copy()
        obj.data = obj.data.copy()
        obj.parent = None
        obj.matrix_world = Matrix.Identity(4)
        obj.data.transform(world)
        if world.determinant() < 0:
            obj.data.flip_normals()
        weld(obj)
        meshes[obj.name] = obj
    for obj in objects:
        if obj.type != "MESH":
            bpy.data.objects.remove(obj)
    return meshes


def weld(obj):
    """glTF splits a mesh along every seam, and Decimate would tear it open there."""
    low, high = bounds(obj)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=max(high - low) * 1e-5)
    bm.to_mesh(obj.data)
    bm.free()
    normals = obj.data.attributes.get("custom_normal")
    if normals:
        obj.data.attributes.remove(normals)


def pieces(bm):
    """Connected parts of a mesh, each with its corners."""
    waiting = set(bm.faces)
    while waiting:
        stack = [waiting.pop()]
        faces = []
        while stack:
            face = stack.pop()
            faces.append(face)
            for edge in face.edges:
                for other in edge.link_faces:
                    if other in waiting:
                        waiting.remove(other)
                        stack.append(other)
        points = [v.co for face in faces for v in face.verts]
        low = Vector([min(p[i] for p in points) for i in range(3)])
        high = Vector([max(p[i] for p in points) for i in range(3)])
        yield faces, low, high


def delete_pieces(obj, unwanted):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    faces = [f for part, low, high in pieces(bm) if unwanted(low, high, len(part)) for f in part]
    bmesh.ops.delete(bm, geom=faces, context="FACES")
    bm.to_mesh(obj.data)
    bm.free()
    return len(faces)


def delete_faces(obj, unwanted):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if unwanted(f)], context="FACES")
    bm.to_mesh(obj.data)
    bm.free()


def split_off(obj, name, wanted):
    """Moves the faces `wanted` picks into a new object. None if there are none."""
    chosen = {p.index for p in obj.data.polygons if wanted(p)}
    if not chosen:
        return None
    other = obj.copy()
    other.data = obj.data.copy()
    other.name = other.data.name = name
    bpy.context.scene.collection.objects.link(other)
    for target, keep in ((other, True), (obj, False)):
        bm = bmesh.new()
        bm.from_mesh(target.data)
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if (f.index in chosen) != keep], context="FACES")
        bm.to_mesh(target.data)
        bm.free()
        drop_unused_materials(target)
    return other


def split_metal(obj):
    """Metal goes to DYNAMIC_PBR, everything matte is baked."""
    names = [slot.material.name for slot in obj.material_slots]
    return split_off(obj, f"{obj.name}_METAL", lambda p: names[p.material_index] in METALS)


def drop_unused_materials(obj):
    used = sorted({p.material_index for p in obj.data.polygons})
    materials = [obj.data.materials[i] for i in used]
    index = {old: new for new, old in enumerate(used)}
    new = [index[p.material_index] for p in obj.data.polygons]
    obj.data.materials.clear()
    for material in materials:
        obj.data.materials.append(material)
    obj.data.polygons.foreach_set("material_index", new)


def join(objects, name):
    with bpy.context.temp_override(
        object=objects[0], active_object=objects[0], selected_objects=objects, selected_editable_objects=objects,
    ):
        bpy.ops.object.join()
    objects[0].name = objects[0].data.name = name
    return objects[0]


def paint_all(obj, material):
    obj.data.materials.clear()
    obj.data.materials.append(get_material(material))
    obj.data.polygons.foreach_set("material_index", [0] * len(obj.data.polygons))


def soften(obj, angle=40):
    obj.data.shade_smooth()
    obj.data.set_sharp_from_angle(angle=math.radians(angle))


def lighten(obj, target):
    """A live Decimate modifier, so the full mesh stays available."""
    count = sum(len(p.vertices) - 2 for p in obj.data.polygons)
    if count > target:
        modifier = obj.modifiers.new("Decimate", "DECIMATE")
        modifier.ratio = target / count
        modifier.use_collapse_triangulate = True
    weighted = obj.modifiers.new("Flat faces", "WEIGHTED_NORMAL")
    weighted.weight = 100
    weighted.keep_sharp = True


# Materials


def load_image(path, colour):
    image = bpy.data.images.load(str(path), check_existing=True)
    image.colorspace_settings.name = "sRGB" if colour else "Non-Color"
    return image


def edit_pixels(image, change):
    """`change` gets rows from the top, as an image editor shows them. The source file is not touched."""
    width, height = image.size
    pixels = np.empty(width * height * 4, dtype=np.float32)
    image.pixels.foreach_get(pixels)
    pixels = pixels.reshape(height, width, 4)[::-1].copy()
    change(pixels)
    image.pixels.foreach_set(np.clip(pixels, 0, 1)[::-1].ravel())
    image.update()
    image.pack()


def colour_image(material):
    for node in material.node_tree.nodes:
        if node.type == "TEX_IMAGE" and any(link.to_socket.name == "Base Color" for link in node.outputs[0].links):
            return node.image
    fail(f"{material.name} has no colour texture")


def colour_image_of_mix(material):
    """The colour texture of a material made by `pbr_material`."""
    return next(node.image for node in material.node_tree.nodes
                if node.type == "TEX_IMAGE" and node.image.colorspace_settings.name == "sRGB")


def pbr_material(name, role, tint, bump=1.0):
    """A Poly Haven texture set. Its UVs are in tiles, see `box_uv`."""
    manifest = json.loads((CACHE / "manifest.json").read_text(encoding="utf-8"))["assets"][role]
    files = {key: next(CACHE / f for f in manifest["files"] if f"_{key}_" in f) for key in ("diffuse", "roughness", "normal")}
    material = bpy.data.materials.new(name)
    shader = principled(material)
    tree = material.node_tree

    def texture(key):
        node = tree.nodes.new("ShaderNodeTexImage")
        node.image = load_image(files[key], key == "diffuse")
        return node.outputs["Color"]

    mix = tree.nodes.new("ShaderNodeMix")
    mix.data_type, mix.blend_type = "RGBA", "MULTIPLY"
    sockets = {socket.identifier: socket for socket in mix.inputs}
    sockets["Factor_Float"].default_value = 1
    sockets["B_Color"].default_value = linear(tint)
    tree.links.new(texture("diffuse"), sockets["A_Color"])
    tree.links.new(next(s for s in mix.outputs if s.identifier == "Result_Color"), shader.inputs["Base Color"])
    tree.links.new(texture("roughness"), shader.inputs["Roughness"])
    normal = tree.nodes.new("ShaderNodeNormalMap")
    normal.inputs["Strength"].default_value = bump
    tree.links.new(texture("normal"), normal.inputs["Color"])
    tree.links.new(normal.outputs["Normal"], shader.inputs["Normal"])
    material.use_backface_culling = True
    return material, manifest["dimensions_mm"][0] / 1000


def clean_plaster(pixels):
    """Fills the drill holes and stains, which read as dirt behind the monitor."""
    grey = pixels[..., :3].mean(axis=2)
    reach = 61

    def blur(values):
        for axis in (0, 1):
            padded = np.concatenate([np.take(values, range(-reach, 0), axis), values, np.take(values, range(reach), axis)], axis)
            total = np.cumsum(padded, axis=axis, dtype=np.float64)
            size = values.shape[axis]
            upper = np.take(total, range(reach + reach // 2, reach + reach // 2 + size), axis)
            lower = np.take(total, range(reach + reach // 2 - reach, reach + reach // 2 - reach + size), axis)
            values = ((upper - lower) / reach).astype(np.float32)
        return values

    smooth = np.stack([blur(pixels[..., i]) for i in range(3)], axis=2)
    mark = (np.abs(grey - smooth.mean(axis=2)) > 0.035).astype(np.float32)
    for _ in range(4):
        mark = np.maximum.reduce([mark, *(np.roll(mark, step, axis) for step in (-1, 1) for axis in (0, 1))])
    share = np.clip(mark, 0, 1)[..., None]
    pixels[..., :3] = pixels[..., :3] * (1 - share) + smooth * share


def box_uv(obj, tile, along="x"):
    """Real-size UVs, projected from the nearest axis. `along` is where the grain runs."""
    layer = obj.data.uv_layers.get("UVMap") or obj.data.uv_layers.new(name="UVMap")
    world = obj.matrix_world
    turned = world.to_3x3()
    grain = "xyz".index(along)
    for polygon in obj.data.polygons:
        normal = turned @ polygon.normal
        facing = max(range(3), key=lambda i: abs(normal[i]))
        across = [i for i in range(3) if i != facing]
        if grain in across:
            across.sort(key=lambda i: i != grain)
        for loop in polygon.loop_indices:
            point = world @ obj.data.vertices[obj.data.loops[loop].vertex_index].co
            layer.uv[loop].vector = (point[across[0]] / tile, point[across[1]] / tile)


# 2B. The parts


def build_room(scene, plaster):
    material, tile = plaster
    for name in ("FLOOR", "CEILING", "WALL_NORTH", "WALL_SOUTH", "WALL_WEST", "WALL_EAST"):
        source = ref(f"ROOM_{name}")
        data = source.data.copy()
        data.transform(source.matrix_world)
        obj = bpy.data.objects.new(f"ROOM_{name}", data)
        data.name = obj.name
        bpy.context.scene.collection.objects.link(obj)
        data.materials.clear()
        data.materials.append(material)
        box_uv(obj, tile)
        scene.add(obj, STATIC, "ROOM", "centre")

    build_window(scene)


def night_view(width=768, height=532):
    """Low city blocks under a dark sky, drawn here so it needs no licence."""
    random = np.random.default_rng(7)
    down = np.linspace(0, 1, height, dtype=np.float32)[:, None, None]
    glow = np.exp(-((down - 0.66) / 0.2) ** 2)
    picture = np.array([[[9, 13, 24]]], dtype=np.float32) + down * np.array([12, 14, 18]) + glow * np.array([44, 31, 22])
    picture = np.repeat(picture, width, axis=1)
    layers = (  # wall colour, roof height range, block widths, window size, share lit, brightness
        ((30, 33, 44), (0.47, 0.62), (26, 60), (2, 3), 0.16, 0.45),
        ((19, 22, 31), (0.56, 0.76), (48, 100), (4, 5), 0.2, 0.75),
        ((9, 11, 16), (0.74, 0.9), (90, 170), (8, 10), 0.14, 1.0),
    )
    for wall, roofs, widths, (w, h), lit, bright in layers:
        x = -int(random.integers(0, 30))
        while x < width:
            block = int(random.integers(*widths))
            roof = int(random.uniform(*roofs) * height)
            left, right = max(x, 0), min(x + block, width)
            picture[roof:, left:right] = wall
            for top in range(roof + h * 2, height - h, h * 3):
                for start in range(x + w * 2, x + block - w * 2, w * 3):
                    if 0 <= start < width - w and random.random() < lit:
                        warm = (236, 178, 104) if random.random() < 0.8 else (168, 188, 208)
                        picture[top:top + h, start:start + w] = np.array(warm) * bright * random.uniform(0.35, 0.9)
            x += block + int(random.integers(0, 8))
    # Slightly out of focus, like anything behind glass at night.
    for axis in (0, 1):
        picture = sum(np.roll(picture, step, axis) * share for step, share in ((-2, 0.12), (-1, 0.23), (0, 0.3), (1, 0.23), (2, 0.12)))
    image = bpy.data.images.new("night_view", width, height)
    pixels = np.ones((height, width, 4), dtype=np.float32)
    pixels[..., :3] = np.clip(picture / 255, 0, 1)
    image.pixels.foreach_set(pixels[::-1].ravel())
    image.pack()
    return image


def build_window(scene):
    window = Part("WINDOW_FRAME")
    boxes = {side: ref_box(f"WINDOW_FRAME_{side}") for side in ("TOP", "BOTTOM", "LEFT", "RIGHT")}
    for center, size in boxes.values():
        window.box(size, center, "frame", bevel=0.004)
    center, size = ref_box("WINDOW_MULLION")
    window.box(size, center, "frame", bevel=0.003)
    # The room lies towards -Z here.
    window.box((0.012, 0.075, 0.012), (center.x + 0.004, center.y - 0.02, center.z - 0.03), "metal", bevel=0.002)
    window.box((0.018, 0.018, 0.02), (center.x + 0.004, center.y + 0.018, center.z - 0.022), "metal", bevel=0.002)
    low, wide = boxes["BOTTOM"]
    window.box((wide.x + 0.1, 0.026, 0.17), (low.x, low.y - wide.y / 2 - 0.013, low.z - 0.015), "shell", bevel=0.005, segments=2)
    scene.build(window, STATIC, "ZONE_SOUTH", "centre")

    glass = screen_quad("BACK_WALL_WINDOW")
    material = bpy.data.materials.new("window")
    shader = principled(material)
    texture = material.node_tree.nodes.new("ShaderNodeTexImage")
    texture.image = night_view()
    material.node_tree.links.new(texture.outputs["Color"], shader.inputs["Emission Color"])
    shader.inputs["Emission Strength"].default_value = 1
    shader.inputs["Base Color"].default_value = linear(0x05070A)
    shader.inputs["Roughness"].default_value = 0.6
    material.use_backface_culling = True
    glass.data.materials.clear()
    glass.data.materials.append(material)
    scene.add(glass, STATIC, "ZONE_SOUTH", "centre")

    strip = Part("BACK_WALL_ACCENT")
    center, size = ref_box("BACK_WALL_ACCENT")
    strip.box(size, center, "strip")
    scene.build(strip, STATIC, "ZONE_SOUTH", "centre")

    shelf = Part("TROPHY_SHELF")
    center, size = ref_box("TROPHY_SHELF")
    shelf.box(size, center, "graphite", bevel=0.003)
    top = center.y + size.y / 2
    cup, plaque, column = (ref_box(f"TROPHY_{index}")[0] for index in (1, 2, 3))
    at = (cup.x, top, cup.z)
    shelf.box((0.062, 0.024, 0.062), (cup.x, top + 0.012, cup.z), "graphite", bevel=0.003)
    shelf.lathe([(0.022, 0.024), (0.02, 0.03), (0.007, 0.04), (0.006, 0.058), (0.013, 0.066), (0.031, 0.088),
                 (0.0375, 0.12), (0.0385, 0.152), (0.0355, 0.152), (0.034, 0.12), (0.024, 0.09), (0.004, 0.078)], at, "gold")
    for side in (-1, 1):
        shelf.tube([(cup.x + side * 0.036, top + 0.143, cup.z), (cup.x + side * 0.06, top + 0.14, cup.z),
                    (cup.x + side * 0.057, top + 0.108, cup.z), (cup.x + side * 0.03, top + 0.092, cup.z)], 0.0032, "gold", sides=8)
    lean = turn("x", -12)
    shelf.box((0.1, 0.125, 0.012), (plaque.x, top + 0.062, plaque.z), "wood", bevel=0.003, rotate=lean)
    face = Vector((plaque.x, top + 0.062, plaque.z)) + lean.to_3x3() @ Vector((0, 0.004, -0.0068))
    shelf.box((0.078, 0.084, 0.002), face, "gold", bevel=0.0006, rotate=lean)
    shelf.box((0.05, 0.004, 0.05), (plaque.x, top + 0.002, plaque.z + 0.012), "graphite")
    shelf.box((0.052, 0.018, 0.052), (column.x, top + 0.009, column.z), "graphite", bevel=0.002)
    shelf.lathe([(0.0215, 0.018), (0.0215, 0.07), (0.0165, 0.1), (0.001, 0.118)], (column.x, top, column.z), "shell", sides=6)
    shelf.lathe([(0.0232, 0.03), (0.0232, 0.036)], (column.x, top, column.z), "gold", sides=6)
    scene.build(shelf, STATIC, "ZONE_SOUTH")


def build_desk(scene, wood, fabric):
    top = Part("MAIN_DESK")
    center, size = ref_box("MAIN_DESK_TOP")
    top.box(size, center, "wood", bevel=0.004, segments=2)
    surface = center.y + size.y / 2
    desk = scene.build(top, STATIC, "ZONE_NORTH")
    desk.data.materials[0] = wood[0]
    box_uv(desk, wood[1])

    legs = Part("MAIN_DESK_METAL")
    corners = []
    for index in range(1, 5):
        leg, leg_size = ref_box(f"MAIN_DESK_LEG_{index}")
        corners.append(leg)
        foot = 0.012
        legs.box((leg_size.x, leg_size.y - foot, leg_size.z), (leg.x, leg.y + foot / 2, leg.z), "frame", bevel=0.003)
        legs.cylinder(0.02, foot, (leg.x, foot / 2, leg.z), "rubber", sides=16)
    # Rails tucked under the top, so the frame looks like it could stand.
    left, right = min(c.x for c in corners), max(c.x for c in corners)
    back, front = min(c.z for c in corners), max(c.z for c in corners)
    rail = center.y - size.y / 2 - leg_size.x / 2
    for z in (back, front):
        legs.box((right - left - leg_size.x, leg_size.x, 0.03), (0, rail, z), "frame", bevel=0.002)
    for x in (left, right):
        legs.box((0.03, leg_size.x, front - back - leg_size.x), (x, rail, (back + front) / 2), "frame", bevel=0.002)
    scene.rest(scene.build(legs, DYNAMIC, "MAIN_DESK"), 0, "the floor")

    mat = Part("DESK_MAT")
    center, size = ref_box("DESK_MAT")
    mat.box(size, center, "fabric", bevel=0.0012, segments=2)
    mat_top = center.y + size.y / 2
    obj = scene.build(mat, STATIC, "ZONE_NORTH")
    obj.data.materials[0] = fabric[0]
    box_uv(obj, fabric[1])
    scene.rest(obj, surface, "the desk")

    keys = Part("KEYBOARD")
    center, _ = ref_box("KEYBOARD")
    keyboard(keys, mat_top, center.z)
    scene.rest(scene.build(keys, STATIC, "ZONE_NORTH"), mat_top, "the desk mat")

    cup = Part("MUG")
    center, _ = ref_box("MUG")
    mug(cup, center.x, surface, center.z)
    scene.rest(scene.build(cup, STATIC, "ZONE_NORTH"), surface, "the desk")
    return surface, mat_top


def screen_quad(name):
    """The guide's own rectangle, with a clean UV map, facing the same way."""
    source = ref(name)
    low, high = bounds(source)
    turned = source.matrix_world.to_3x3()
    normal = (turned @ source.data.polygons[0].normal).normalized()
    up = Vector((0, 0, 1))
    right = up.cross(normal)
    size = high - low
    width, height = math.hypot(size.x, size.y), size.z
    center = (low + high) / 2
    data = bpy.data.meshes.new(name)
    data.from_pydata(
        [center + right * (sx * width / 2) + up * (sy * height / 2) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))],
        [], [(0, 1, 2, 3)],
    )
    layer = data.uv_layers.new(name="UVMap")
    for loop, uv in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
        layer.uv[loop].vector = uv
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    data.materials.append(get_material("screen" if name == "MONITOR_SCREEN" else "oled"))
    return obj


def build_monitor(scene, surface):
    meshes = import_meshes(RAW / "monitor.glb")
    panel = next(o for n, o in meshes.items() if "Screen" in n)
    panel_low, panel_high = bounds(panel)
    body = [o for n, o in meshes.items() if "Body" in n]
    # Its screenshot, the glowing ring behind and the badge at the back all go.
    for name, obj in meshes.items():
        if obj not in body:
            bpy.data.objects.remove(obj)
    for obj in body:
        delete_pieces(obj, lambda low, high, _: low.y > 1.0 and max(-low.x, high.x) < 1.2)
    obj = join(body, "MONITOR")

    low, high = bounds(ref("MONITOR_SCREEN"))
    center, size = (low + high) / 2, high - low
    # An ultrawide panel around a 16:9 screen, so height stretches more than width.
    scale = Vector((size.x / (panel_high.x - panel_low.x), 0, size.z / (panel_high.z - panel_low.z)))
    scale.y = scale.x
    panel_center = (panel_low + panel_high) / 2
    fit = Matrix.Translation(center) @ Matrix.Diagonal((*scale, 1)) @ Matrix.Translation(-panel_center)
    obj.data.transform(fit)

    # Below the panel only the foot is left. Stretch that part until it stands on the desk.
    foot, _ = bounds(obj)
    chin = center.z - size.z / 2 - 0.014
    for vertex in obj.data.vertices:
        if vertex.co.z < chin:
            vertex.co.z = chin + (vertex.co.z - chin) * (surface - chin) / (foot.z - chin)
    paint_all(obj, "bezel")
    obj.data.materials.append(get_material("stand"))
    for polygon in obj.data.polygons:
        if polygon.center.z < chin or polygon.center.y > center.y + 0.045:
            polygon.material_index = 1
    soften(obj)
    lighten(obj, 16_000)
    scene.rest(scene.add(obj, DYNAMIC, "ZONE_NORTH"), surface, "the desk")
    scene.add(screen_quad("MONITOR_SCREEN"), SCREENS, "MONITOR", "centre")


def build_mouse(scene, mat_top):
    looks = {
        "Material_001": "graphite", "Material_002": "rubber", "Material_005": "rubber",
        "Material_008": "bezel", "Material-": "bezel",
    }
    meshes = import_meshes(RAW / "mouse.glb")
    for name, obj in meshes.items():
        if name.startswith("Material_002"):
            # The maker's logo lies on the back of the shell.
            delete_pieces(obj, lambda low, high, _: high.y < -1.5)
        paint_all(obj, next(look for key, look in looks.items() if name.startswith(key)))
    kept = [obj for obj in meshes.values() if len(obj.data.polygons)]
    for obj in meshes.values():
        if obj not in kept:
            bpy.data.objects.remove(obj)
    obj = join(kept, "MOUSE")
    # Its wheel already points along +Y, away from the chair.
    low, high = bounds(obj)
    scale = MOUSE_LENGTH / (high.y - low.y)
    guide_low, guide_high = bounds(ref("MOUSE"))
    spot = (guide_low + guide_high) / 2
    base = Vector(((low.x + high.x) / 2, (low.y + high.y) / 2, low.z))
    obj.data.transform(Matrix.Translation((spot.x, spot.y, mat_top)) @ Matrix.Scale(scale, 4) @ Matrix.Translation(-base))
    soften(obj, 50)
    lighten(obj, 8_000)
    scene.rest(scene.add(obj, STATIC, "ZONE_NORTH"), mat_top, "the desk mat")


def build_lamp(scene, surface):
    meshes = import_meshes(CACHE / "desk_lamp_arm_01" / "desk_lamp_arm_01_1k.gltf")
    lamp = next(iter(meshes.values()))

    def blacken(pixels):
        colour = pixels[..., :3]
        orange = (colour[..., 0] > colour[..., 2] * 1.35) & (colour[..., 0] > 0.12)
        shade = colour @ np.array([0.3, 0.59, 0.11], dtype=np.float32)
        colour[orange] = (0.07 + shade[orange] * 0.16)[:, None]

    material = next(m for m in lamp.data.materials if not m.name.endswith("_light"))
    edit_pixels(colour_image(material), blacken)
    for index, slot in enumerate(lamp.data.materials):
        if slot.name.endswith("_light"):
            lamp.data.materials[index] = get_material("bulb")

    desk_low, desk_high = bounds(bpy.data.objects["MAIN_DESK"])
    thickness = (desk_high.z - desk_low.z) / LAMP_SCALE
    bm = bmesh.new()
    bm.from_mesh(lamp.data)
    parts = list(pieces(bm))
    clamp = {v for faces, _, high in parts if high.z < 0.014 for face in faces for v in face.verts}
    # The clamp's screw and its handle are separate pieces, so they can be wound to the desk.
    screw = [(faces, high) for faces, _, high in parts if high.z < -0.015]
    if not screw or len(clamp) == len(bm.verts):
        fail("The lamp's clamp was not found")
    turning = {v for faces, _ in screw for face in faces for v in face.verts}
    # A hair of air on both sides of the desk top, so nothing cuts into it.
    hair = 0.0003 / LAMP_SCALE
    drop = LAMP_PLATE - thickness - 2 * hair - max(high.z for _, high in screw)
    # At this size the jaw is a little too shallow, so its lower half moves down.
    deeper = min(0.0, LAMP_PLATE - thickness - 0.004 - LAMP_JAW_FLOOR)
    pin = Vector((0, LAMP_PIN, 0))
    swing = Matrix.Translation(pin) @ Matrix.Rotation(math.radians(90 - LAMP_TURN), 4, "Z") @ Matrix.Translation(-pin)
    for vertex in bm.verts:
        if vertex in turning:
            vertex.co.z += drop
        elif vertex not in clamp:
            vertex.co = swing @ vertex.co
        elif vertex.co.z < -0.03:
            vertex.co.z += deeper
    bm.to_mesh(lamp.data)
    bm.free()
    spot = Vector((LAMP_X, desk_high.y + LAMP_JAW * LAMP_SCALE + 0.0005, surface + 0.0003 - LAMP_PLATE * LAMP_SCALE))
    # The jaw opens along +Y in the model and has to face the desk, which lies towards -Y.
    lamp.data.transform(Matrix.Translation(spot) @ Matrix.Rotation(math.pi, 4, "Z") @ Matrix.Scale(LAMP_SCALE, 4))
    lamp.name = lamp.data.name = "DESK_LAMP_ARM"

    # The shade is matte and baked. Arms, springs and joints stay reflective.
    bm = bmesh.new()
    bm.from_mesh(lamp.data)
    size = 0.13 * LAMP_SCALE
    wide = {f.index for faces, low, high in pieces(bm)
            if min(high.x - low.x, high.y - low.y, high.z - low.z) > size and high.z - low.z < 2.2 * size for f in faces}
    bm.free()
    shade = split_off(lamp, "DESK_LAMP", lambda p: p.index in wide) or fail("The lamp shade was not found")
    for obj, target in ((shade, 5_000), (lamp, 9_000)):
        soften(obj)
        lighten(obj, target)
    scene.add(shade, STATIC, "ZONE_NORTH", "centre")
    scene.add(lamp, DYNAMIC, "DESK_LAMP")


def build_rack(scene):
    meshes = import_meshes(RAW / "server_rack.glb")
    console, units, cabinet = (meshes[f"Object_{i}"] for i in (2, 3, 4))
    bpy.data.objects.remove(console)
    # The console's tray is part of the cabinet mesh, in front of everything else.
    delete_faces(cabinet, lambda face: any(v.co.x > 1.01 for v in face.verts))

    def cover_logo(pixels):
        for top in (588, 893):
            # Shade across from the clean steel on either side, so no patch shows.
            across = np.linspace(0, 1, 88, dtype=np.float32)[None, :, None]
            left = pixels[top:top + 74, 424:432].mean(axis=1, keepdims=True)
            right = pixels[top:top + 74, 520:528].mean(axis=1, keepdims=True)
            pixels[top:top + 74, 432:520] = left * (1 - across) + right * across
        # Painted steel, darkened to suit the room.
        grey = pixels[..., :3].mean(axis=2, keepdims=True)
        pixels[..., :3] = (pixels[..., :3] * 0.3 + grey * 0.7) * 0.8

    edit_pixels(colour_image(cabinet.data.materials[0]), cover_logo)
    shader = principled(cabinet.data.materials[0])
    shader.inputs["Roughness"].default_value = 0.5
    shader.inputs["Metallic"].default_value = 0.4

    low, high = bounds(cabinet)
    guide = [bounds(o) for o in ref("SERVER_RACK").children_recursive if o.type == "MESH"]
    guide_top = max(high.z for _, high in guide)
    scale = guide_top / (high.z - low.z)
    # Its front already faces +X, towards the chair. Backed up to the wall.
    wall = ref("ROOM_WALL_WEST").matrix_world.translation.x
    place = Vector((wall + 0.06 - low.x * scale, -(low.y + high.y) / 2 * scale, -low.z * scale))
    fit = Matrix.Translation(place) @ Matrix.Scale(scale, 4)
    slots = []
    bm = bmesh.new()
    bm.from_mesh(units.data)
    for _, unit_low, unit_high in pieces(bm):
        slots.append((fit @ unit_low, fit @ unit_high))
    bm.free()
    bpy.data.objects.remove(units)
    cabinet.data.transform(fit)

    # The model's fronts are one small photo, so new ones are built in the same thirteen bays.
    slots.sort(key=lambda slot: -slot[0].z)
    bays = [(low.z, high.z) for low, high in slots]
    front = slots[0][1].x
    side = (slots[0][0].y + slots[0][1].y) / 2
    face = move(front, 0, -side) @ turn("y", 90)
    fronts = Part("SERVER_FRONTS", face)
    rack_units.vents(fronts, *bays[0])
    switch = rack_units.network(fronts, *bays[1])
    for bay in (*bays[2:7], *bays[8:12]):
        rack_units.server(fronts, *bay)
    rack_units.storage(fronts, *bays[7])
    rack_units.power(fronts, *bays[12])
    built = fronts.build()
    bpy.context.view_layer.update()
    built.data.transform(built.matrix_world)
    built.matrix_world = Matrix.Identity(4)
    built.modifiers.clear()
    rack = join([cabinet, built], "SERVER_RACK")
    soften(rack, 30)
    scene.rest(scene.add(rack, DYNAMIC, "ZONE_WEST"), 0, "the floor")

    # Six lights on the switch, then two on each of the five servers below it.
    lights = [(0.226 - i * 0.021, switch) for i in range(6)]
    lights += [(0.24, low + (high - low) * at) for low, high in bays[2:7] for at in (0.66, 0.34)]
    for number, (x, y) in enumerate(lights, 1):
        led = Part(f"SERVER_LED_{number:02}", face)
        led.box((0.009, 0.005, 0.0025), (x, y, 0.0012), "led_blue" if number % 3 == 0 else "led_green")
        scene.build(led, SCREENS, "SERVER_RACK", "centre")


def build_bench(scene, wood):
    """The hardware bench with its shelf, instruments and tools, and the chair."""
    bench_top = bounds(ref("HARDWARE_BENCH_TOP"))[1].z
    shelf_top = bounds(ref("SHELF_BOARD"))[1].z
    place = kit.TO_BLENDER.inverted() @ ref("ZONE_EAST").matrix_world @ kit.TO_BLENDER
    parts = {}

    def make(name):
        parts[name] = Part(name, place)
        return parts[name]

    bench(make, bench_top, shelf_top)
    bench_tools(make, bench_top)
    parts["CHAIR"] = Part("CHAIR")
    chair(parts["CHAIR"])

    on_mat = bench_top + 0.003
    supports = {
        "HARDWARE_BENCH": (0, "the floor"), "CHAIR": (0, "the floor"),
        "INSTRUMENT_SHELF": (bench_top, "the bench"), "MULTIMETER": (bench_top, "the bench"),
        "SOLDER_SPOOL": (bench_top, "the bench"), "BREADBOARD": (on_mat, "the bench mat"),
        "DEV_BOARD": (bench_top, "the bench"),
    }
    for name, part in parts.items():
        obj = part.build()
        for index, material in enumerate(obj.data.materials):
            if material.name == "wood":
                obj.data.materials[index] = wood[0]
        bpy.context.view_layer.update()
        box_uv(obj, wood[1], "y")
        parent = "ROOM" if name == "CHAIR" else "ZONE_EAST"
        metal = split_metal(obj)
        scene.add(obj, STATIC, parent)
        if metal:
            scene.add(metal, DYNAMIC, name)
        lowest, *others = sorted((o for o in (obj, metal) if o), key=lambda o: bounds(o)[0].z)
        scene.rest(lowest, *supports[name], *others)


def build_stm32(scene):
    """
    A wedge: the top edge and the control deck slope, the display between them stands
    upright because the camera looks at it straight on. Local axes face +Z.
    """
    world = ref("STM32_MONITOR").matrix_world
    place = kit.TO_BLENDER.inverted() @ world @ kit.TO_BLENDER
    case = Part("STM32_MONITOR", place)
    metal = Part("STM32_METAL", place)
    w, bottom, top = 0.22, -0.08, 0.08
    front, deck_edge = 0.04, -0.014

    # Body, sloped hood and sloped deck, meeting in fine panel lines.
    case.prism([(-0.04, bottom + 0.003), (-0.04, 0.066), (-0.026, top), (0.022, top), (0.022, bottom + 0.003)],
               w, "anodised", bevel=0.0018)
    case.prism([(0.022, 0.0665), (0.022, top), (front - 0.012, top), (front, 0.0665)], w, "anodised", bevel=0.0014)
    deck = [(0.022, deck_edge), (front, deck_edge), (0.066, -0.062), (0.066, bottom + 0.003), (0.022, bottom + 0.003)]
    case.prism(deck, w, "anodised_deck", bevel=0.0018)

    # The upright face, with a window onto the board.
    face_y = (0.0665 + deck_edge) / 2
    face_h = 0.0665 - deck_edge
    window, window_at = (0.06, 0.06), (0.06, 0.0)
    case.frame((w, face_h), window, front - 0.022, (0, face_y, (front + 0.022) / 2), "anodised", bevel=0.0012,
               hole_center=window_at, hide=("-z",))
    metal.frame((window[0] + 0.004, window[1] + 0.004), window, 0.0016,
                (window_at[0], face_y + window_at[1], front + 0.0004), "anodised_trim", bevel=0.0005, hide=("-z",))
    for x in (-1, 1):
        for z in (-0.028, 0.05):
            case.cylinder(0.009, 0.006, (x * 0.092, bottom + 0.003, z), "rubber", sides=14)

    # Recessed display. The quad sits exactly where the guide has it.
    screen = kit.TO_BLENDER.inverted() @ (world.inverted() @ ref("HEALTH_OLED_SCREEN").matrix_world.translation)
    case.frame((0.093, 0.062), (0.0806, 0.0506), 0.01, (screen.x, screen.y, screen.z - 0.0025), "rubber", bevel=0.0014,
               hide=("-z",))
    case.box((0.082, 0.052, 0.002), (screen.x, screen.y, screen.z - 0.003), "rubber", hide=("-z",))

    board(case, metal, window_at[0], face_y + window_at[1])
    controls(case, metal, front, deck_edge)

    for x in (-1, 1):
        for y in (0.0585, -0.006):
            metal.cylinder(0.0028, 0.0014, (x * 0.103, y, front + 0.0005), "anodised_trim", axis="z", sides=12, bevel=0.0004)
    unit = scene.build(case, STATIC, "ZONE_EAST")
    scene.rest(unit, bounds(ref("SHELF_BOARD"))[1].z, "the shelf")
    scene.build(metal, DYNAMIC, "STM32_MONITOR")
    scene.add(screen_quad("HEALTH_OLED_SCREEN"), SCREENS, "STM32_MONITOR", "centre")


def board(case, metal, x, y):
    z = 0.0292
    face = z + 0.0008
    case.box((0.066, 0.066, 0.0016), (x, y, z), "pcb_black", hide=("-z",))

    chip = (x - 0.005, y + 0.005)
    case.box((0.0155, 0.0155, 0.0022), (*chip, face + 0.0014), "chip", bevel=0.0004)
    metal.cylinder(0.0008, 0.0002, (chip[0] - 0.0055, chip[1] + 0.0055, face + 0.0026), "anodised_trim", axis="z", sides=10)
    for i in range(12):
        along = (i - 5.5) * 0.0011
        for side in (-1, 1):
            hide = ("-z",)
            metal.box((0.0005, 0.0026, 0.0006), (chip[0] + along, chip[1] + side * 0.0088, face + 0.0003), "anodised_trim", hide=hide)
            metal.box((0.0026, 0.0005, 0.0006), (chip[0] + side * 0.0088, chip[1] + along, face + 0.0003), "anodised_trim", hide=hide)

    # Copper: runs that fan out from the chip with 45 degree corners, then pads.
    def run(x0, y0, x1, y1, width=0.0005):
        length = math.hypot(x1 - x0, y1 - y0)
        angle = math.degrees(math.atan2(y1 - y0, x1 - x0))
        metal.box((length, width, 0.0002), ((x0 + x1) / 2, (y0 + y1) / 2, face + 0.0001), "copper",
                  rotate=turn("z", angle), hide=("-z",))

    for i in range(5):
        start = chip[1] - 0.0044 + i * 0.0022
        bend = chip[0] + 0.0125 + (4 - i) * 0.0009
        end = start + 0.006 - i * 0.001
        run(chip[0] + 0.0098, start, bend, start)
        run(bend, start, bend + (end - start), end)
        run(bend + (end - start), end, x + 0.0265, end)
        metal.cylinder(0.0009, 0.0002, (x + 0.0265, end, face + 0.0001), "copper", axis="z", sides=10, hide=("-z",))
    for i in range(6):
        pin = chip[0] - 0.0055 + i * 0.0022
        target = x - 0.0089 + i * 0.00254
        run(pin, chip[1] - 0.0098, pin, y - 0.0125)
        run(pin, y - 0.0125, target, y - 0.0168)
        run(target, y - 0.0168, target, y - 0.0215)
    for i in range(3):
        run(chip[0] - 0.0098, chip[1] + 0.003 - i * 0.003, x - 0.026, chip[1] + 0.003 - i * 0.003)

    # One row of 2.54 mm header pins.
    case.box((0.00254 * 8, 0.0025, 0.0025), (x, y - 0.0232, face + 0.00125), "chip", hide=("-z",))
    for i in range(8):
        metal.box((0.00064, 0.00064, 0.0075), (x + (i - 3.5) * 0.00254, y - 0.0232, face + 0.0046), "gold", hide=("-z",))

    metal.box((0.0035, 0.008, 0.0024), (x + 0.0115, y + 0.0195, face + 0.0012), "anodised_trim", bevel=0.0008, hide=("-z",))
    # Reset and boot.
    for offset in (-0.0215, -0.0135):
        metal.box((0.0052, 0.0052, 0.0018), (x + offset, y + 0.0225, face + 0.0009), "anodised_trim", bevel=0.0003, hide=("-z",))
        case.cylinder(0.0014, 0.0014, (x + offset, y + 0.0225, face + 0.0025), "rubber", axis="z", sides=12, hide=("-z",))
    for i, (px, py) in enumerate(((-0.0245, 0.0125), (-0.0245, -0.0085), (-0.0245, -0.0125), (0.0185, 0.0235),
                                  (0.0225, 0.0235), (0.0185, -0.0125), (0.0225, -0.0125), (0.0005, 0.0225))):
        case.box((0.0016, 0.0009, 0.0009), (x + px, y + py, face + 0.0005), "shell" if i % 2 else "chip", hide=("-z",))
        for side in (-1, 1):
            metal.box((0.0005, 0.001, 0.001), (x + px + side * 0.001, y + py, face + 0.0005), "anodised_trim", hide=("-z",))


def controls(case, metal, front, deck_edge):
    """Buttons and the pulse sensor on the sloped deck, USB-C in the lip below."""
    rise, run = deck_edge + 0.062, 0.066 - front
    slope = math.degrees(math.atan2(run, rise))
    tilt = turn("x", -slope)
    middle = Vector((0, (deck_edge - 0.062) / 2, (front + 0.066) / 2))

    def on_deck(x, out, up=0.0):
        return middle + tilt.to_3x3() @ Vector((x, up, out))

    for i, x in enumerate((-0.075, -0.049, -0.023)):
        metal.ring(0.0088, 0.0076, 0.0022, on_deck(x, 0.0005), "anodised_trim", sides=20, bevel=0.0005, rotate=tilt)
        case.cylinder(0.0073, 0.0045, on_deck(x, 0.0014), "amber" if i == 2 else "shell", axis="z", sides=18, bevel=0.001, rotate=tilt)
    for i in range(6):
        case.box((0.0026, 0.026, 0.0012), on_deck(0.0045 + i * 0.0054, 0.0001), "rubber", rotate=tilt)
    metal.ring(0.0135, 0.0102, 0.005, on_deck(0.066, 0.0014), "anodised_trim", sides=24, bevel=0.0012, rotate=tilt)
    case.cylinder(0.0104, 0.002, on_deck(0.066, 0.0002), "rubber", axis="z", sides=24, rotate=tilt)
    metal.box((0.0032, 0.0032, 0.0008), on_deck(0.0688, 0.0014), "gold", rotate=tilt)
    metal.cylinder(0.0017, 0.0008, on_deck(0.0632, 0.0014), "copper", axis="z", sides=12, rotate=tilt)

    lip = (-0.0705, 0.066)
    metal.frame((0.0102, 0.0044), (0.0086, 0.0028), 0.003, (0, lip[0], lip[1] + 0.0006), "anodised_trim", bevel=0.0007, hide=("-z",))
    case.quad((0.0086, 0.0028), (0, lip[0], lip[1] + 0.0003), "rubber")
    metal.box((0.006, 0.0007, 0.0012), (0, lip[0], lip[1] + 0.0009), "gold", hide=("-z",))


# 2C. Sorting, pivots and checks


def organise(scene):
    """Collections, parents and pivots. Every mesh ends with no rotation and a scale of one."""
    empties = {}
    for name in ZONES:
        empty = bpy.data.objects.new(name, None)
        empty.empty_display_size = 0.1
        bpy.data.collections[STATIC].objects.link(empty)
        empties[name] = empty
    bpy.context.view_layer.update()
    pivots = {}
    for obj, _, _, pivot in scene.entries:
        world = obj.matrix_world.copy()
        obj.parent = None
        obj.matrix_world = Matrix.Identity(4)
        obj.data.transform(world)
        low, high = bounds_local(obj)
        point = (low + high) / 2
        if pivot == "base":
            point.z = low.z
        obj.data.transform(Matrix.Translation(-point))
        pivots[obj.name] = point
    for obj, collection, parent, _ in scene.entries:
        move_to(obj, collection)
        above = empties.get(parent) or bpy.data.objects.get(parent) or fail(f"{obj.name} has no parent {parent}")
        obj.parent = above
        obj.matrix_parent_inverse = Matrix.Identity(4)
        obj.location = pivots[obj.name] - pivots.get(parent, Vector())
    bpy.context.view_layer.update()


def bounds_local(obj):
    points = np.empty(len(obj.data.vertices) * 3)
    obj.data.vertices.foreach_get("co", points)
    points = points.reshape(-1, 3)
    return Vector(points.min(axis=0)), Vector(points.max(axis=0))


def evaluated_mesh(obj, depsgraph):
    evaluated = obj.evaluated_get(depsgraph)
    mesh = evaluated.to_mesh()
    points = np.empty(len(mesh.vertices) * 3)
    mesh.vertices.foreach_get("co", points)
    matrix = np.array(evaluated.matrix_world)
    points = points.reshape(-1, 3) @ matrix[:3, :3].T + matrix[:3, 3]
    faces = [tuple(p.vertices) for p in mesh.polygons]
    triangles = sum(len(f) - 2 for f in faces)
    evaluated.to_mesh_clear()
    return points, faces, triangles


def check_scene(scene):
    """Stops the build when something floats, sinks, collides or is too heavy."""
    depsgraph = bpy.context.evaluated_depsgraph_get()
    shapes = {obj.name: evaluated_mesh(obj, depsgraph) for obj, *_ in scene.entries}
    problems = []
    for obj, height, on in scene.rests:
        gap = shapes[obj.name][0][:, 2].min() - height
        print(f"[assemble] {obj.name:<22} {gap * 1000:+6.2f} mm from {on}")
        if abs(gap) > SLACK:
            problems.append(f"{obj.name} {'floats above' if gap > 0 else 'sinks into'} {on} by {abs(gap) * 1000:.1f} mm")

    trees = {}
    def tree(name):
        if name not in trees:
            points, faces, _ = shapes[name]
            trees[name] = BVHTree.FromPolygons([Vector(p) for p in points], faces)
        return trees[name]

    on_desk = ("MONITOR", "KEYBOARD", "MOUSE", "MUG", "DESK_LAMP", "DESK_LAMP_ARM")
    pairs = [(a, b) for i, a in enumerate(on_desk) for b in on_desk[i + 1:] if {a, b} != {"DESK_LAMP", "DESK_LAMP_ARM"}]
    pairs += [("DESK_LAMP_ARM", "MAIN_DESK"), ("DESK_LAMP_ARM", "ROOM_WALL_NORTH"), ("DESK_LAMP", "ROOM_WALL_NORTH")]
    pairs += [("SERVER_RACK", "ROOM_WALL_WEST"), ("MAIN_DESK", "ROOM_WALL_NORTH"), ("STM32_MONITOR", "INSTRUMENT_SHELF_METAL")]
    for one, two in pairs:
        if tree(one).overlap(tree(two)):
            problems.append(f"{one} cuts into {two}")

    for name in ("MONITOR_SCREEN", "HEALTH_OLED_SCREEN"):
        low, high = bounds(bpy.data.objects[name])
        guide_low, guide_high = bounds(ref(name))
        drift = ((low + high) / 2 - (guide_low + guide_high) / 2).length
        if drift > 0.01 or max(abs(a - b) for a, b in zip(high - low, guide_high - guide_low)) > 0.001:
            problems.append(f"{name} does not match the guide")

    unit = sum(shapes[name][2] for name in ("STM32_MONITOR", "STM32_METAL", "HEALTH_OLED_SCREEN"))
    total = sum(shape[2] for shape in shapes.values())
    print(f"[assemble] STM32 unit {unit:,} triangles, everything {total:,}")
    if unit >= 5_000:
        problems.append(f"The STM32 unit has {unit:,} triangles, the limit is 5,000")
    if total >= 100_000:
        problems.append(f"The scene has {total:,} triangles, the limit is 100,000")
    return problems


def set_world():
    scene = bpy.context.scene
    world = scene.world or bpy.data.worlds.new("World")
    scene.world = world
    if world.node_tree is None and hasattr(world, "use_nodes"):
        world.use_nodes = True
    tree = world.node_tree
    background = next((n for n in tree.nodes if n.type == "BACKGROUND"), None) or tree.nodes.new("ShaderNodeBackground")
    output = next((n for n in tree.nodes if n.type == "OUTPUT_WORLD"), None) or tree.nodes.new("ShaderNodeOutputWorld")
    environment = tree.nodes.new("ShaderNodeTexEnvironment")
    environment.image = load_image(next((CACHE / "monochrome_studio_02").glob("*.hdr")), False)
    environment.image.colorspace_settings.name = "Linear Rec.709"
    tree.links.new(environment.outputs["Color"], background.inputs["Color"])
    tree.links.new(background.outputs["Background"], output.inputs["Surface"])
    background.inputs["Strength"].default_value = 0.35


def write_site_environment():
    """
    What metal reflects on the site: a small cube of the HDRI, blurred once per level of
    roughness. three.js can do this in the browser, but there it freezes the page.

    The image holds six sides next to each other, and each level below the last at half the
    size. src/scene/AssetLoader.ts reads it back. The maths follows three.js PMREMGenerator.
    """
    source = load_image(next((CACHE / "monochrome_studio_02").glob("*.hdr")), False)
    width, height = source.size
    pixels = np.empty(width * height * 4, dtype=np.float32)
    source.pixels.foreach_get(pixels)
    light = pixels.reshape(height // 4, 4, width // 4, 4, 4).mean(axis=(1, 3))[..., :3]
    rows, columns = light.shape[:2]

    # Direction and solid angle of every pixel, on the site's axes, bottom row first.
    up = ((np.arange(rows) + 0.5) / rows - 0.5) * np.pi
    around = ((np.arange(columns) + 0.5) / columns - 0.5) * 2 * np.pi
    up, around = np.meshgrid(up, around, indexing="ij")
    towards = np.stack([np.cos(up) * np.cos(around), np.sin(up), np.cos(up) * np.sin(around)], axis=-1).reshape(-1, 3).astype(np.float32)
    weight = np.cos(up).reshape(-1).astype(np.float32)
    light = light.reshape(-1, 3)

    levels = int(math.log2(ENVIRONMENT_SIZE / ENVIRONMENT_SMALLEST))
    picture = np.zeros((2 * ENVIRONMENT_SIZE - ENVIRONMENT_SMALLEST, 6 * ENVIRONMENT_SIZE, 4), dtype=np.float32)
    picture[..., 3] = 1
    top = 0
    for level in range(levels + 1):
        side = ENVIRONMENT_SIZE >> level
        # The sharpest level gets just enough blur to cover the gaps between pixels.
        roughness = max(1 - math.sqrt(1 - level / levels), 0.12)
        spread = roughness ** 4
        t, s = np.meshgrid(*[(np.arange(side) + 0.5) / side * 2 - 1] * 2, indexing="ij")
        one = np.ones_like(s)
        faces = ((one, -t, -s), (-one, -t, s), (s, one, t), (s, -one, -t), (s, -t, one), (-s, -t, -one))
        for face, axes in enumerate(faces):
            normal = np.stack(axes, axis=-1).reshape(-1, 3).astype(np.float32)
            normal /= np.linalg.norm(normal, axis=1, keepdims=True)
            # three.js mirrors X when it reads a cube that it did not draw itself.
            normal[:, 0] *= -1
            blurred = np.empty((len(normal), 3), dtype=np.float32)
            for start in range(0, len(normal), 128):
                facing = np.clip(normal[start:start + 128] @ towards.T, 0, 1)
                share = weight * facing / (1 + spread + (spread - 1) * facing) ** 2
                blurred[start:start + 128] = (share @ light) / share.sum(axis=1, keepdims=True)
            picture[top:top + side, face * side:(face + 1) * side, :3] = blurred.reshape(side, side, 3)
        top += side

    image = bpy.data.images.new("environment", picture.shape[1], picture.shape[0], float_buffer=True, is_data=True)
    image.pixels.foreach_set(picture[::-1].ravel())
    image.file_format = "HDR"
    image.filepath_raw = str(SITE_ENVIRONMENT)
    SITE_ENVIRONMENT.parent.mkdir(parents=True, exist_ok=True)
    image.save()
    bpy.data.images.remove(image)


# Previews


# name: where the camera stands, what it looks at, in Blender's axes, and its field of view.
SHOTS = {
    "k0_hero": ((0, 0.2, 1.3), (0, 1.2, 1.13), 42),
    # K1. The lamp stands just outside the K0 frame.
    "k1_desk": ((0, -0.25, 1.3), (0, 1.2, 1.13), 50),
    "desk_stm32_closeup": ((1.05, 0, 1.25), (1.5, 0, 1.25), 40),
    "server_rack_view": ((-0.2, 0, 1.25), (-1.5, 0, 1.05), 50),
}


def render_previews(shots=SHOTS):
    """From the site's own cameras, see src/scene/cameraKeyframes.ts. Nothing here is saved."""
    scene = bpy.context.scene
    PREVIEWS.mkdir(exist_ok=True)

    def light(name, kind, spot, energy, colour, size):
        data = bpy.data.lights.new(name, kind)
        data.energy, data.color = energy, colour
        if kind == "AREA":
            data.size = size
        else:
            data.shadow_soft_size = size
        obj = bpy.data.objects.new(name, data)
        obj.location = spot
        scene.collection.objects.link(obj)

    # The room is closed, so the HDRI cannot reach in. These stand in for the site's lights.
    light("lamp", "POINT", (-0.5, 1.47, 1.37), 9, (1, 0.79, 0.56), 0.04)
    for spot in ((0, 0.1, 2.5), (0.6, 0.6, 2.5), (-0.7, -0.4, 2.5)):
        light("fill", "AREA", spot, 18, (0.9, 0.93, 1), 1.2)
    scene.render.engine = "BLENDER_EEVEE"
    if hasattr(scene.eevee, "use_raytracing"):
        scene.eevee.use_raytracing = True
    scene.eevee.taa_render_samples = 64
    scene.render.resolution_x, scene.render.resolution_y = 1440, 900
    scene.render.image_settings.file_format = "PNG"

    data = bpy.data.cameras.new("preview")
    data.sensor_fit = "VERTICAL"
    data.clip_start = 0.01
    camera = bpy.data.objects.new("preview", data)
    scene.collection.objects.link(camera)
    scene.camera = camera
    for name, (spot, target, fov) in shots.items():
        camera.location = spot
        camera.rotation_euler = (Vector(target) - Vector(spot)).to_track_quat("-Z", "Y").to_euler()
        data.angle = math.radians(fov)
        scene.render.filepath = str(PREVIEWS / f"{name}.png")
        bpy.ops.render.render(write_still=True)
        print(f"[assemble] Rendered {name}.png")


def main():
    if "--only-previews" in sys.argv:
        bpy.ops.wm.open_mainfile(filepath=str(OUTPUT))
        render_previews()
        return
    if not (CACHE / "manifest.json").exists():
        fail("Run scripts/fetch_polyhaven_assets.py first")
    start_clean()
    set_up_reference()
    scene = Scene()
    wood = pbr_material("walnut", "wood", 0xA89A90)
    plaster = pbr_material("plaster", "plaster", 0x8E9196, 0.8)
    edit_pixels(colour_image_of_mix(plaster[0]), clean_plaster)
    fabric = pbr_material("wool", "fabric", 0x5C5F64)

    build_room(scene, plaster)
    surface, mat_top = build_desk(scene, wood, fabric)
    build_monitor(scene, surface)
    build_mouse(scene, mat_top)
    build_lamp(scene, surface)
    build_rack(scene)
    build_bench(scene, wood)
    build_stm32(scene)
    organise(scene)
    set_world()
    write_site_environment()
    bpy.ops.outliner.orphans_purge(do_recursive=True)

    problems = check_scene(scene)
    counts = defaultdict(int)
    for _, collection, *_ in scene.entries:
        counts[collection] += 1
    print("[assemble] " + ", ".join(f"{name} {count}" for name, count in sorted(counts.items())))
    if problems:
        fail("Not saved:\n  " + "\n  ".join(problems))
    bpy.ops.wm.save_as_mainfile(filepath=str(OUTPUT), compress=True, relative_remap=True)
    print(f"[assemble] Saved {OUTPUT.relative_to(ROOT).as_posix()}")
    if "--previews" in sys.argv:
        render_previews()


if __name__ == "__main__":
    main()
