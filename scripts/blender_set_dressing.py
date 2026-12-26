"""Adds the door, wall panel, shelves, cables and small props to blender/workspace_wip.blend.

    python scripts/fetch_polyhaven_assets.py
    blender --background --factory-startup --python scripts/blender_set_dressing.py -- --previews

Blender 5.3. Run it after blender_assemble_scene.py, which builds the file from nothing.
Everything made here carries the `set_dressing` property. A new run replaces only those
objects, so hand edits to the rest of the scene stay. The file is saved only if every check
at the end passes. `--only-previews` renders the saved file as it is.

Positions use the site's axes, with Y up and in metres: the rack is at -X, the desk at -Z.
"""

import hashlib
import json
import math
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parent.parent
sys.path.append(str(ROOT / "scripts"))
import blender_assemble_scene as base  # noqa: E402
from blender_assemble_scene import (  # noqa: E402
    CACHE, DYNAMIC, METALS, OUTPUT, REFERENCE, SCREENS, SLACK, STATIC, bounds, bounds_local, box_uv, colour_image,
    edit_pixels, evaluated_mesh, import_meshes, join, lighten, move_to, paint_all, render_previews, soften, split_metal,
)
from kit import SURFACES, TO_BLENDER, Part, linear, move, principled, skin, turn  # noqa: E402

TAG = "set_dressing"
TEXTURES = ROOT / "blender" / "textures"
TRIANGLES_ADDED = 15_000
TRIANGLES_TOTAL = 100_000

# The room, from src/scene/greybox/room.ts.
WEST, EAST, NORTH, SOUTH, CEILING = -2.0, 2.0, -1.75, 1.9, 2.6
FLOOR = 0.0

DOOR_Z, DOOR_WIDTH, DOOR_HEIGHT, CASING = -1.23, 0.8, 2.05, 0.05
SWITCH_Z = -0.70
# Closer to the rack, the rack hides it from every camera position.
CONDUIT_Z = -0.58
PANEL_WIDTH, PANEL_LOW, PANEL_HIGH = 2.4, 0.75, 2.15
SLATS, SLAT_WIDTH = 60, 0.028
SHELF_Z, SHELF_TOPS = 1.055, (1.38, 1.74)
SHELF_WIDTH, SHELF_DEPTH, SHELF_THICK = 0.75, 0.2, 0.028
OUTLET_X, OUTLET_Y = 0.45, 0.35
STRIP_X, STRIP_Z = 0.35, -1.62
GROMMET = (0.30, -1.44)
HAIR = 0.0003  # metres of air under anything that lies on a surface

SURFACES.update({
    "door_paint": (0x34373B, 0.62, 0.0),
    "steel_black": (0x141517, 0.55, 0.0),
    "plate_black": (0x1B1C1F, 0.5, 0.0),
    "plinth": (0x1D1F22, 0.6, 0.0),
    "felt": (0x0B0B0C, 0.98, 0.0),
    "cable_black": (0x101113, 0.7, 0.0),
    "cable_grey": (0x4A4D52, 0.7, 0.0),
    "planter": (0x26282B, 0.8, 0.0),
    "gunmetal": (0x5A5E64, 0.36, 0.8),
    "galvanised": (0x70747A, 0.45, 0.75),
    "bracket": (0x24262A, 0.42, 0.6),
})
METALS |= {"gunmetal", "galvanised", "bracket"}

# What the visitor scrolls to. Nothing made here may cover it at any scroll position.
HEROES = ("MONITOR", "MONITOR_SCREEN", "SERVER_RACK", "STM32_MONITOR", "STM32_METAL", "HEALTH_OLED_SCREEN", "BACK_WALL_WINDOW")
# The plug and cable stand in front of the unit's own USB-C port. The display stays clear.
ALLOWED = {(cable, unit) for cable in ("USB_C_CABLE", "USB_C_CABLE_METAL") for unit in ("STM32_MONITOR", "STM32_METAL")}
CAMERA_ROOM = 0.25  # metres


def fail(message):
    raise SystemExit(f"[dressing] {message}")


# Placing


class Dressing:
    """What was made, and what each piece should be standing on."""

    def __init__(self):
        self.objects = []
        self.rests = []
        self.lying = []

    def place(self, obj, collection, parent, pivot="base"):
        """Moves the pivot into the object, clears rotation and scale, and sorts it."""
        bpy.context.view_layer.update()
        world = obj.matrix_world.copy()
        obj.parent = None
        obj.matrix_world = Matrix.Identity(4)
        obj.data.transform(world)
        low, high = bounds_local(obj)
        point = (low + high) / 2
        if pivot == "base":
            point.z = low.z
        obj.data.transform(Matrix.Translation(-point))
        move_to(obj, collection)
        above = bpy.data.objects.get(parent) or fail(f"{obj.name} has no parent {parent}")
        obj.parent = above
        obj.matrix_parent_inverse = Matrix.Identity(4)
        obj.location = point - above.matrix_world.translation
        obj[TAG] = True
        obj.data[TAG] = True
        bpy.context.view_layer.update()
        self.objects.append(obj)
        return obj

    def finish(self, part, parent, wood=None, grain="z"):
        """Matte faces are baked, metal stays live as a child of the matte object."""
        obj = part.build()
        bpy.context.view_layer.update()
        if wood:
            material, tile = wood
            for index, current in enumerate(obj.data.materials):
                if current.name == "wood":
                    obj.data.materials[index] = material
            box_uv(obj, tile, grain)
        names = {material.name for material in obj.data.materials}
        if names <= METALS:
            return self.place(obj, DYNAMIC, parent)
        metal = split_metal(obj)
        self.place(obj, STATIC, parent)
        if metal:
            self.place(metal, DYNAMIC, obj.name)
        return obj


def on_west(z):
    """Local axes for something on the west wall: +Z into the room, +X towards the desk."""
    return move(WEST, 0, z) @ turn("y", 90)


def on_east(z):
    return move(EAST, 0, z) @ turn("y", -90)


def on_south(x):
    return move(x, 0, SOUTH) @ turn("y", 180)


def on_north(x):
    return move(x, 0, NORTH)


def lies(x, surface, z):
    """A cable point that rests on `surface`."""
    return (x, surface, z, True)


def cable(dressing, part, points, radius, material, steps=3):
    """A Bezier curve turned into a six-sided tube. Points are (x, y, z) or `lies(...)`."""
    path = []
    for point in points:
        resting = len(point) == 4
        x, y, z = point[:3]
        path.append(Vector((x, y + radius + HAIR if resting else y, z)))
        if resting:
            dressing.lying.append((part.name, TO_BLENDER @ path[-1], radius))
    data = bpy.data.curves.new("cable", "CURVE")
    data.dimensions = "3D"
    data.resolution_u = steps
    data.bevel_depth = radius
    data.bevel_resolution = 1
    data.use_fill_caps = True
    spline = data.splines.new("BEZIER")
    spline.bezier_points.add(len(path) - 1)
    for knot, point in zip(spline.bezier_points, path):
        knot.co = point
        knot.handle_left_type = knot.handle_right_type = "AUTO"
    obj = bpy.data.objects.new("cable", data)
    bpy.context.scene.collection.objects.link(obj)
    bpy.context.view_layer.update()
    # Automatic handles dip below a low point. Level ones keep the cable on its surface.
    knots = list(spline.bezier_points)
    handles = [(knot.handle_left.copy(), knot.handle_right.copy()) for knot in knots]
    for index, knot in enumerate(knots):
        left, right = handles[index]
        near = [path[i].y for i in (index - 1, index + 1) if 0 <= i < len(path)]
        if all(y >= path[index].y - 1e-6 for y in near):
            left.y = right.y = path[index].y
        knot.handle_left_type = knot.handle_right_type = "FREE"
        knot.handle_left, knot.handle_right = left, right
    bpy.context.view_layer.update()
    mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    shape = bmesh.new()
    shape.from_mesh(mesh)
    bmesh.ops.remove_doubles(shape, verts=shape.verts, dist=1e-6)
    bpy.data.objects.remove(obj)
    bpy.data.curves.remove(data)
    bpy.data.meshes.remove(mesh)
    part.add(shape, material)


# Materials and pictures


def dark_walnut(shade):
    """The desk's walnut, stained darker."""
    source = bpy.data.materials.get("walnut") or fail("The scene has no walnut material")
    material = source.copy()
    material.name = "walnut_dark"
    material[TAG] = True
    mix = next(node for node in material.node_tree.nodes if node.type == "MIX")
    next(s for s in mix.inputs if s.identifier == "B_Color").default_value = linear(shade)
    manifest = json.loads((CACHE / "manifest.json").read_text(encoding="utf-8"))
    return material, manifest["assets"]["wood"]["dimensions_mm"][0] / 1000


LETTERS = {
    "A": "01110100011000111111100011000110001", "C": "01110100011000010000100001000101110",
    "E": "11111100001000011110100001000011111", "F": "11111100001000011110100001000010000",
    "I": "01110001000010000100001000010001110", "K": "10001100101010011000101001001010001",
    "L": "10000100001000010000100001000011111", "N": "10001110011010110011100011000110001",
    "O": "01110100011000110001100011000101110", "P": "11110100011000111110100001000010000",
    "Q": "01110100011000110001101011001001101", "R": "11110100011000111110101001001010001",
    "T": "11111001000010000100001000010000100", "U": "10001100011000110001100011000101110",
    "V": "10001100011000110001100010101000100", "4": "00010001100101010010111110001000010",
    "8": "01110100011000101110100011000101110", " ": "0" * 35,
}


class Sheet:
    """A dark blueprint, drawn at three times its size and averaged down."""

    PAPER, FAINT, LINE, BRIGHT = (0.050, 0.095, 0.155), (0.085, 0.145, 0.215), (0.58, 0.74, 0.84), (0.94, 0.97, 0.98)
    ACCENT = (0.95, 0.62, 0.24)

    def __init__(self, width, height):
        self.width, self.height = width, height
        self.pixels = np.empty((height * 3, width * 3, 3), dtype=np.float32)
        self.pixels[:] = self.PAPER
        for x in range(16, width, 16):
            self.fill(x, 0, 0.7, height, self.FAINT)
        for y in range(16, height, 16):
            self.fill(0, y, width, 0.7, self.FAINT)
        self.outline(12, 12, width - 24, height - 24, self.LINE)

    def fill(self, x, y, width, height, colour):
        left, top = round(x * 3), round(y * 3)
        self.pixels[top:top + max(1, round(height * 3)), left:left + max(1, round(width * 3))] = colour

    def outline(self, x, y, width, height, colour, line=1.4):
        self.fill(x, y, width, line, colour)
        self.fill(x, y + height - line, width, line, colour)
        self.fill(x, y, line, height, colour)
        self.fill(x + width - line, y, line, height, colour)

    def dot(self, x, y, radius, colour):
        rows, columns = np.ogrid[:self.height * 3, :self.width * 3]
        self.pixels[(rows - y * 3) ** 2 + (columns - x * 3) ** 2 <= (radius * 3) ** 2] = colour

    def text(self, x, y, words, size, colour):
        for index, letter in enumerate(words):
            for cell, on in enumerate(LETTERS[letter]):
                if on == "1":
                    self.fill(x + (index * 6 + cell % 5) * size, y + cell // 5 * size, size, size, colour)

    def save(self, name):
        small = self.pixels.reshape(self.height, 3, self.width, 3, 3).mean(axis=(1, 3))
        image = bpy.data.images.new(name, self.width, self.height)
        rgba = np.ones((self.height, self.width, 4), dtype=np.float32)
        rgba[..., :3] = small[::-1]
        image.pixels.foreach_set(rgba.ravel())
        TEXTURES.mkdir(exist_ok=True)
        path = TEXTURES / f"{name}.png"
        image.filepath_raw, image.file_format = str(path), "PNG"
        image.save()
        bpy.data.images.remove(image)
        image = bpy.data.images.load(str(path), check_existing=False)
        image.name = name
        image.pack()
        image[TAG] = True
        return image


def pinout_sheet():
    """A 48-pin package with its pins fanned out to labels. No particular part."""
    sheet = Sheet(512, 368)
    cx, cy, half = 256, 178, 62
    sheet.outline(cx - half, cy - half, half * 2, half * 2, sheet.BRIGHT, 2.4)
    sheet.outline(cx - half + 9, cy - half + 9, half * 2 - 18, half * 2 - 18, sheet.LINE, 1)
    sheet.dot(cx - half + 19, cy - half + 19, 4, sheet.BRIGHT)
    lengths = (34, 26, 40, 30, 22, 36, 28, 40, 24, 32, 38, 26)
    for i in range(12):
        at = -half + 11 + i * 9.1
        accent = i in (0, 11)
        for side in (-1, 1):
            colour = sheet.ACCENT if accent else sheet.LINE
            pin_x = cx + side * (half + 5) - 5
            sheet.fill(pin_x, cy + at - 2, 10, 4, sheet.BRIGHT)
            start = cx + half + 12 if side > 0 else cx - half - 12 - 48
            sheet.fill(start, cy + at - 0.6, 48, 1.4, colour)
            box = cx + half + 62 if side > 0 else cx - half - 62 - lengths[i]
            sheet.fill(box, cy + at - 2.4, lengths[i], 4.8, colour)
            pin_y = cy + side * (half + 5) - 5
            sheet.fill(cx + at - 2, pin_y, 4, 10, sheet.BRIGHT)
            reach = 16 + lengths[(i * 5) % 12] * 0.6
            sheet.fill(cx + at - 0.6, cy + half + 12 if side > 0 else cy - half - 12 - reach, 1.4, reach, colour)
            sheet.dot(cx + at, cy + side * (half + 14 + reach), 2.6, colour)
    sheet.text(cx - 34, cy - 8, "LQFP48", 2, sheet.BRIGHT)
    sheet.text(30, 324, "PINOUT", 3, sheet.BRIGHT)
    sheet.outline(352, 314, 130, 34, sheet.LINE)
    for i in range(3):
        sheet.fill(362, 322 + i * 8, (96, 70, 84)[i], 2, sheet.LINE)
    return sheet.save("blueprint_mcu")


def rack_sheet():
    """A rack seen from the front, with links to its patch panel. No real host or address."""
    sheet = Sheet(368, 512)
    left, top, width, unit = 96, 54, 150, 15
    sheet.outline(left - 10, top - 8, width + 20, unit * 24 + 16, sheet.BRIGHT, 2.4)
    slots = ((0, 1, "ports"), (1, 1, "ports"), (3, 2, "bays"), (5, 2, "bays"), (7, 2, "bays"), (10, 4, "disks"),
             (15, 1, "ports"), (17, 2, "bays"), (20, 3, "power"))
    for i in range(25):
        sheet.fill(left - 22, top + i * unit, 8 if i % 5 else 12, 1, sheet.LINE)
    for start, units, kind in slots:
        y, height = top + start * unit + 1, units * unit - 2
        sheet.outline(left, y, width, height, sheet.LINE)
        if kind == "ports":
            for i in range(16):
                sheet.outline(left + 8 + i * 8.4, y + 4, 6, 5.5, sheet.LINE, 1)
        elif kind == "bays":
            for i in range(8):
                sheet.outline(left + 6 + i * 11, y + 5, 9, height - 10, sheet.LINE, 1)
            sheet.dot(left + width - 12, y + height / 2, 3, sheet.BRIGHT)
        elif kind == "disks":
            for row in range(3):
                for column in range(4):
                    sheet.outline(left + 6 + column * 35, y + 5 + row * 16.5, 32, 14, sheet.LINE, 1)
        else:
            sheet.outline(left + 10, y + 8, 40, height - 16, sheet.LINE, 1)
            sheet.fill(left + 70, y + height / 2, 60, 2, sheet.LINE)
    right = left + width + 10
    for i, (start, units, _) in enumerate(slots[1:]):
        y = top + (start + units / 2) * unit
        lane = right + 14 + i * 7
        colour = sheet.ACCENT if i == 0 else sheet.LINE
        sheet.fill(right, y, lane - right, 1.4, colour)
        sheet.fill(lane, top + unit / 2, 1.4, y - top - unit / 2 + 1.4, colour)
        sheet.dot(right + 4, y + 0.7, 2.4, colour)
    sheet.fill(right, top + unit / 2, 64, 1.4, sheet.BRIGHT)
    sheet.text(30, 462, "RACK ELEVATION", 2.6, sheet.BRIGHT)
    return sheet.save("blueprint_rack")


def picture_material(image):
    material = bpy.data.materials.new(image.name)
    material[TAG] = True
    shader = principled(material)
    texture = material.node_tree.nodes.new("ShaderNodeTexImage")
    texture.image = image
    material.node_tree.links.new(texture.outputs["Color"], shader.inputs["Base Color"])
    shader.inputs["Roughness"].default_value = 0.6
    material.use_backface_culling = True
    return material


# The architecture


def outlet(part, z, y, depth):
    """A double wall socket. Local axes, +Z into the room."""
    part.box((0.085, 0.155, depth), (z, y, depth / 2), "plate_black", bevel=0.003, hide=("-z",))
    for side in (-1, 1):
        at = (z, y + side * 0.036)
        part.ring(0.0225, 0.0195, 0.002, (*at, depth + 0.0008), "steel_black", sides=16)
        part.cylinder(0.0195, 0.0006, (*at, depth + 0.0003), "void", axis="z", sides=16, hide=("-z",))


def build_door(dressing):
    door = Part("DOOR", on_west(DOOR_Z))
    half, outer = DOOR_WIDTH / 2, DOOR_WIDTH / 2 + CASING
    depth = 0.06
    for side in (-1, 1):
        door.box((CASING, DOOR_HEIGHT + CASING, depth), (side * (half + CASING / 2), (DOOR_HEIGHT + CASING) / 2, depth / 2),
                 "steel_black", bevel=0.003, hide=("-z", "-y"))
        # The stop the leaf closes against.
        door.box((0.012, DOOR_HEIGHT, 0.014), (side * (half - 0.006), DOOR_HEIGHT / 2, 0.007), "void", hide=("-z", "-y"))
    door.box((DOOR_WIDTH, CASING, depth), (0, DOOR_HEIGHT + CASING / 2, depth / 2), "steel_black", bevel=0.003, hide=("-z",))
    face = 0.036
    door.box((DOOR_WIDTH - 0.008, DOOR_HEIGHT - 0.014, face - 0.015), (0, (DOOR_HEIGHT + 0.006) / 2, (face + 0.015) / 2),
             "door_paint", bevel=0.002, segments=2, hide=("-z",))
    # Two pressed lines, so the flat leaf still catches some light.
    for y in (0.62, 1.44):
        door.box((DOOR_WIDTH - 0.03, 0.005, 0.0006), (0, y, face + 0.0002), "steel_black", hide=("-z",))
    door.box((DOOR_WIDTH - 0.002, 0.007, 0.09), (0, 0.0035 + HAIR, 0.045), "galvanised", bevel=0.002, hide=("-y", "-z"))

    # Hinges on the corner side, handle on the rack side.
    for y in (0.24, 1.04, 1.82):
        door.box((0.034, 0.1, 0.002), (half - 0.021, y, face + 0.001), "gunmetal", hide=("-z",))
        for i in (-1, 0, 1):
            door.cylinder(0.0075, 0.032, (half - 0.002, y + i * 0.0335, face + 0.0085), "gunmetal", sides=12, bevel=0.001)
    x, y = -half + 0.062, 1.02
    door.box((0.046, 0.19, 0.006), (x, y - 0.03, face + 0.003), "gunmetal", bevel=0.002, segments=2, hide=("-z",))
    door.cylinder(0.0105, 0.044, (x, y, face + 0.028), "gunmetal", axis="z", sides=16, hide=("-z",))
    door.box((0.132, 0.019, 0.012), (x + 0.055, y, face + 0.052), "gunmetal", bevel=0.004, segments=2)
    door.cylinder(0.0105, 0.005, (x, y - 0.078, face + 0.0085), "gunmetal", axis="z", sides=18, bevel=0.001, hide=("-z",))
    door.box((0.0022, 0.009, 0.0006), (x, y - 0.078, face + 0.0112), "void")
    obj = dressing.finish(door, "ROOM")
    dressing.rests.append((obj, FLOOR, "the floor"))

    switch = Part("LIGHT_SWITCH", on_west(SWITCH_Z))
    switch.box((0.082, 0.082, 0.009), (0, 1.1, 0.0045), "plate_black", bevel=0.0025, segments=2, hide=("-z",))
    switch.box((0.044, 0.056, 0.004), (0, 1.1, 0.0105), "steel_black", bevel=0.0012, hide=("-z",), rotate=turn("x", 3))
    dressing.finish(switch, "ROOM")


def build_skirting(dressing):
    board = Part("SKIRTING")
    height, thick = 0.1, 0.015
    y = height / 2 + HAIR / 2
    door_near, door_far = DOOR_Z + DOOR_WIDTH / 2 + CASING, DOOR_Z - DOOR_WIDTH / 2 - CASING
    width, depth = EAST - WEST, SOUTH - NORTH
    board.box((width, height - HAIR, thick), (0, y, NORTH + thick / 2), "plinth", bevel=0.003, hide=("-z", "-y"))
    board.box((width, height - HAIR, thick), (0, y, SOUTH - thick / 2), "plinth", bevel=0.003, hide=("+z", "-y"))
    board.box((thick, height - HAIR, depth), (EAST - thick / 2, y, (NORTH + SOUTH) / 2), "plinth", bevel=0.003, hide=("+x", "-y"))
    for start, end in ((door_near + HAIR, SOUTH), (NORTH, door_far - HAIR)):
        board.box((thick, height - HAIR, end - start), (WEST + thick / 2, y, (start + end) / 2), "plinth", bevel=0.003,
                  hide=("-x", "-y"))
    dressing.rests.append((dressing.finish(board, "ROOM"), FLOOR, "the floor"))


def build_conduit(dressing):
    pipe = Part("CONDUIT", on_west(CONDUIT_Z))
    radius, off = 0.0125, 0.0225
    box_y, box_half = 1.55, 0.055
    outlet_top = OUTLET_Y + 0.0775
    for low, high in ((box_y + box_half, CEILING - 0.001), (outlet_top, box_y - box_half)):
        pipe.cylinder(radius, high - low, (0, (low + high) / 2, off), "steel_black", sides=14, hide=("+y", "-y"))
        for end in ((low, high) if high < CEILING - 0.01 else (low,)):
            up = 0.011 if end == low else -0.011
            pipe.cylinder(0.0165, 0.022, (0, end + up, off), "galvanised", sides=14)
    pipe.cylinder(0.024, 0.006, (0, CEILING - 0.004, 0.0245), "galvanised", sides=14)
    pipe.box((0.11, 0.11, 0.046), (0, box_y, 0.023), "plate_black", bevel=0.004, segments=2, hide=("-z",))
    pipe.box((0.098, 0.098, 0.003), (0, box_y, 0.047), "steel_black", bevel=0.001, hide=("-z",))
    for x in (-1, 1):
        for y in (-1, 1):
            pipe.cylinder(0.0035, 0.002, (x * 0.041, box_y + y * 0.041, 0.0492), "galvanised", axis="z", sides=8, hide=("-z",))
    for y in (2.3, 1.85, 1.15, 0.7):
        pipe.box((0.058, 0.02, 0.0025), (0, y, 0.00125), "galvanised", hide=("-z",))
        pipe.ring(0.0152, radius, 0.02, (0, y, off), "galvanised", axis="y", sides=14)
        pipe.box((0.0304, 0.02, off - 0.004), (0, y, (off - 0.004) / 2 + 0.001), "galvanised", hide=("-z", "+z"))
        for x in (-1, 1):
            pipe.cylinder(0.004, 0.003, (x * 0.022, y, 0.004), "galvanised", axis="z", sides=8, hide=("-z",))
    outlet(pipe, 0, OUTLET_Y, 0.04)
    dressing.finish(pipe, "ROOM")

    second = Part("DESK_OUTLET", on_north(OUTLET_X))
    outlet(second, 0, OUTLET_Y, 0.014)
    dressing.finish(second, "ROOM")


def build_panel(dressing, wood):
    panel = Part("SLAT_PANEL", on_north(0))
    backing, front, bevel = 0.009, 0.021, 0.003
    height, middle = PANEL_HIGH - PANEL_LOW, (PANEL_HIGH + PANEL_LOW) / 2
    panel.box((PANEL_WIDTH, height, backing), (0, middle, backing / 2), "felt", hide=("-z",))
    pitch = PANEL_WIDTH / SLATS
    for i in range(SLATS):
        x, half = -PANEL_WIDTH / 2 + (i + 0.5) * pitch, SLAT_WIDTH / 2
        outline = ((-half, backing), (half, backing), (half, front - bevel), (half - bevel, front), (bevel - half, front),
                   (-half, front - bevel))
        loops = [[Vector((x + dx, y, z)) for dx, z in outline] for y in (PANEL_LOW, PANEL_HIGH)]
        panel.add(skin(loops, capped=True), "wood", hide=("-z", "-y"))
    dressing.finish(panel, "ROOM", wood, "z")


# Shelves and pictures


def build_shelves(dressing, wood):
    shelves = Part("WALL_SHELVES", on_west(SHELF_Z))
    for top in SHELF_TOPS:
        shelves.box((SHELF_WIDTH, SHELF_THICK, SHELF_DEPTH), (0, top - SHELF_THICK / 2, SHELF_DEPTH / 2 + 0.0005), "wood",
                    bevel=0.003, segments=2)
        under = top - SHELF_THICK
        for x in (-0.26, 0.26):
            shelves.box((0.032, 0.006, SHELF_DEPTH - 0.03), (x, under - 0.003, (SHELF_DEPTH - 0.03) / 2), "bracket",
                        bevel=0.001, hide=("-z",))
            shelves.box((0.032, 0.14, 0.006), (x, under - 0.07, 0.003), "bracket", bevel=0.001, hide=("-z",))
            # The brace, a thin web between both legs.
            outline = [(0.006, under - 0.006), (0.15, under - 0.006), (0.15, under - 0.014), (0.014, under - 0.12), (0.006, under - 0.12)]
            shelves.prism(outline, 0.005, "bracket", x=x)
            for y in (0.055, 0.115):
                shelves.cylinder(0.0045, 0.003, (x + 0.0095, under - y, 0.0072), "bracket", axis="z", sides=8, hide=("-z",))
    dressing.finish(shelves, "ROOM", wood, "y")


def adopt(obj, name):
    obj.name = obj.data.name = name
    for slot in obj.material_slots:
        slot.material[TAG] = True
        for node in slot.material.node_tree.nodes:
            if node.type == "TEX_IMAGE":
                node.image[TAG] = True
    return obj


def stand(dressing, obj, x, height, z, *more):
    """Centres `obj` over a point and sets its lowest vertex on `height`."""
    low, high = bounds(obj)
    spot = TO_BLENDER @ Vector((x, 0, z))
    shift = Matrix.Translation((spot.x - (low.x + high.x) / 2, spot.y - (low.y + high.y) / 2, height + HAIR - low.z))
    for item in (obj, *more):
        item.data.transform(shift)


def muted(pixels):
    """Leather and gilt turned to charcoal and old brass."""
    colour = pixels[..., :3]
    grey = colour @ np.array([0.3, 0.59, 0.11], dtype=np.float32)
    colour[:] = (colour * 0.28 + grey[..., None] * 0.72) * np.array([0.62, 0.60, 0.58], dtype=np.float32)


def build_shelf_props(dressing, wood):
    low_shelf, high_shelf = SHELF_TOPS
    middle = WEST + SHELF_DEPTH / 2 + 0.004

    meshes = import_meshes(CACHE / "book_encyclopedia_set_01" / "book_encyclopedia_set_01_1k.gltf")
    chosen = [meshes[f"book_encyclopedia_set_01_book{n}"] for n in ("01", "13", "15", "14")]
    for obj in meshes.values():
        if obj not in chosen:
            bpy.data.objects.remove(obj)
    cover = next(m for m in chosen[0].data.materials if "cover" in colour_image(m).name)
    edit_pixels(colour_image(cover), muted)
    height = low_shelf
    # Lying flat with the spines towards the room, each turned a little differently.
    for obj, yaw in zip(chosen, (1.5, -3, 2.5, -6)):
        lay = Matrix.Rotation(math.radians(90 + yaw), 4, "Z") @ Matrix.Rotation(math.radians(-90), 4, "Y")
        obj.data.transform(lay)
        stand(dressing, obj, middle, height, 1.27)
        height = bounds(obj)[1].z
    books = adopt(join(chosen, "SHELF_BOOKS"), "SHELF_BOOKS")
    soften(books, 50)
    lighten(books, 1_600)
    dressing.place(books, STATIC, "WALL_SHELVES")
    dressing.rests.append((books, low_shelf, "the lower shelf"))

    # The original carries a printed brand, so the box takes the scene's own wood.
    meshes = import_meshes(CACHE / "CheeseBox_01" / "CheeseBox_01_1k.gltf")
    box = join(list(meshes.values()), "PARTS_BOX")
    box.data.materials.clear()
    box.data.materials.append(bpy.data.materials["walnut"])
    box.data.polygons.foreach_set("material_index", [0] * len(box.data.polygons))
    box.data.transform(Matrix.Rotation(math.radians(94), 4, "Z"))
    stand(dressing, box, middle, low_shelf, 0.86)
    box_uv(box, wood[1], "y")
    soften(box)
    lighten(box, 620)
    dressing.place(box, STATIC, "WALL_SHELVES")
    dressing.rests.append((box, low_shelf, "the lower shelf"))

    meshes = import_meshes(CACHE / "potted_plant_04" / "potted_plant_04_1k.gltf")
    pot, leaves = meshes["potted_plant_04_pot"], meshes["potted_plant_04_plant"]
    soil = join([meshes["potted_plant_04_ground"], meshes["potted_plant_04_dirt"]], "PLANT_SOIL")
    stand(dressing, pot, middle, high_shelf, 0.92, leaves, soil)
    adopt(leaves, "PLANT_LEAVES")
    adopt(soil, "PLANT_SOIL")
    pot.name = pot.data.name = "PLANT_POT"
    paint_all(pot, "planter")
    for obj, limit in ((pot, 520), (leaves, 1_400), (soil, 300)):
        soften(obj, 60)
        lighten(obj, limit)
        dressing.place(obj, STATIC, "WALL_SHELVES")
    dressing.rests.append((pot, high_shelf, "the upper shelf"))


def build_pictures(dressing):
    for name, place, size, sheet in (
        ("FRAME_MCU", on_south(1.22), (0.5, 0.36), pinout_sheet()),
        ("FRAME_RACK", on_east(-1.22), (0.34, 0.48), rack_sheet()),
    ):
        y = 1.5 if name == "FRAME_MCU" else 1.55
        rim, depth = 0.012, 0.022
        inside = (size[0] - 2 * rim, size[1] - 2 * rim)
        frame = Part(name, place)
        frame.frame(size, inside, depth, (0, y, depth / 2), "steel_black", bevel=0.0015, hide=("-z",))
        dressing.finish(frame, "ROOM")
        art = Part(f"{name}_ART", place)
        art.quad(inside, (0, y, 0.012), "void")
        obj = art.build()
        obj.data.materials[0] = picture_material(sheet)
        layer = obj.data.uv_layers.new(name="UVMap")
        for loop, uv in zip(obj.data.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
            layer.uv[loop.index].vector = uv
        dressing.place(obj, STATIC, name)


# Cables


def build_keyboard_cable(dressing):
    desk, mat = (bounds(bpy.data.objects[name])[1].z for name in ("MAIN_DESK", "DESK_MAT"))
    under = bounds(bpy.data.objects["MAIN_DESK"])[0].z
    x, z = GROMMET
    ring = Part("DESK_GROMMET")
    ring.ring(0.032, 0.025, 0.003, (x, desk + 0.0015 + HAIR, z), "rubber", axis="y", sides=18, bevel=0.0008)
    ring.cylinder(0.0255, 0.0004, (x, desk + HAIR + 0.0002, z), "void", sides=20, hide=("-y",))
    ring.ring(0.03, 0.025, 0.004, (x, under - 0.002 - HAIR, z), "rubber", axis="y", sides=16)
    ring.cylinder(0.0255, 0.0004, (x, under - HAIR - 0.0002, z), "void", sides=16, hide=("+y",))
    dressing.rests.append((dressing.finish(ring, "MAIN_DESK"), None, None))

    lead = Part("KEYBOARD_CABLE")
    r = 0.0021
    back = -bounds(bpy.data.objects["KEYBOARD"])[1].y
    start = 0.13
    lead.box((0.013, 0.0075, 0.016), (start, mat + 0.0072, back - 0.0085), "rubber", bevel=0.0015)
    lip = desk + 0.003 + HAIR
    cable(dressing, lead, [
        (start, mat + 0.0072, back - 0.016), lies(start + 0.003, mat, back - 0.034), lies(start + 0.014, mat, back - 0.058),
        lies(start + 0.022, mat, -1.137), lies(start + 0.045, desk, -1.172), lies(0.235, desk, -1.215),
        lies(0.282, desk, -1.275), lies(x, desk, -1.345), lies(x, desk, z + 0.05), lies(x, lip, z + 0.0305),
        lies(x, lip, z + 0.0265), (x, desk + 0.0032, z + 0.004),
    ], r, "cable_black")
    # Out below, then into a clip screwed to the underside.
    clip = (0.42, under - 0.0055 - HAIR, z)
    cable(dressing, lead, [
        (x, under - 0.004, z), (x + 0.008, under - 0.03, z), (x + 0.05, under - 0.035, z), (clip[0] - 0.02, under - 0.012, z),
        (clip[0], under - 0.0055, z), (clip[0] + 0.012, under - 0.0055, z),
    ], r, "cable_black")
    lead.box((0.014, 0.011, 0.02), clip, "rubber", bevel=0.0015)
    dressing.finish(lead, "MAIN_DESK")


def build_usb_cable(dressing):
    """From the port in the unit's front lip, along the shelf, and down behind the bench."""
    shelf_box = bounds(bpy.data.objects["INSTRUMENT_SHELF"])
    shelf_back = shelf_box[1].x
    shelf = bounds(bpy.data.objects["REF_SHELF_BOARD"])[1].z
    low, high = bounds(bpy.data.objects["REF_HARDWARE_BENCH_TOP"])
    bench, bench_back, under = high.z, high.x, low.z
    port = Vector((1.432, shelf + 0.0095, 0))
    lead = Part("USB_C_CABLE")
    r = 0.0017
    lead.box((0.0035, 0.0026, 0.0084), (port.x - 0.0021, port.y, 0), "gunmetal", bevel=0.0006)
    lead.box((0.0095, 0.0065, 0.026), (port.x - 0.0085, port.y, 0.0075), "rubber", bevel=0.0018, segments=2)
    x = port.x - 0.0085
    way = 0.155
    behind = bench_back + 0.0062
    cable(dressing, lead, [
        (x, port.y, 0.02), (x, port.y - 0.0015, 0.031), lies(x, shelf, 0.056), lies(x + 0.002, shelf, 0.105),
        lies(x + 0.034, shelf, way - 0.004), lies(1.53, shelf, way + 0.004), lies(shelf_back - 0.004, shelf, way),
    ], r, "cable_black", steps=6)
    # Out of sight from here on, so with fewer sides to each bend.
    cable(dressing, lead, [
        lies(shelf_back - 0.004, shelf, way), (shelf_back + 0.0035, shelf + 0.0005, way), (shelf_back + 0.0065, shelf - 0.008, way), (shelf_back + 0.012, shelf - 0.06, way), (shelf_back + 0.013, bench + 0.045, way),
        lies(shelf_back + 0.032, bench, way), lies(shelf_back + 0.075, bench, way), lies(bench_back - 0.005, bench, way),
        (bench_back + 0.0035, bench + 0.0005, way), (behind, bench - 0.008, way), (behind + 0.002, bench - 0.03, way), (behind + 0.001, under - 0.014, way), (bench_back + 0.0005, under - 0.024, way),
    ], r, "cable_black", steps=2)
    # A small charger on the back of the bench's rail.
    rail = 1.8175
    charger = bench_back - 0.006
    lead.box((charger - rail - HAIR, 0.034, 0.06), ((charger + rail + HAIR) / 2, under - 0.024, way), "plate_black", bevel=0.003)
    lead.box((0.008, 0.0065, 0.011), (charger + 0.0042, under - 0.024, way), "rubber", bevel=0.0015)
    dressing.finish(lead, "INSTRUMENT_SHELF")


def build_rack_cables(dressing):
    """Power twice and one network lead, tied together, from behind the rack to the conduit."""
    back = bounds(bpy.data.objects["SERVER_RACK"])[0].x
    bundle = Part("RACK_CABLES")
    face = WEST + 0.04
    r = 0.0036
    lane = (back + WEST + 0.015) / 2
    for i, (material, y) in enumerate((("cable_black", OUTLET_Y - 0.036), ("cable_black", OUTLET_Y + 0.036), ("cable_grey", None))):
        side = (i - 1) * (2 * r + 0.0006)
        start = -0.17 - i * 0.03
        # A plug flush against the back of the cabinet.
        bundle.box((0.012, 0.022, 0.018), (back - 0.0063, 0.13, start), "rubber", bevel=0.002)
        bundle.box((0.0018, 0.026, 0.022), (back - 0.0012, 0.13, start), "galvanised", hide=("+x",))
        path = [
            (back - 0.0075, 0.12, start), (back - 0.0085, 0.07, start - 0.004), lies(lane + side, FLOOR, start - 0.05),
            lies(lane + side, FLOOR, -0.30 - i * 0.004), lies(lane + side + 0.002, FLOOR, -0.40),
        ]
        if y:
            out = face + 0.029
            path += [lies(lane + side + 0.012, FLOOR, -0.475 + side), (lane + side + 0.022, 0.03, -0.515 + side * 0.6),
                     (out + (i * 0.012), 0.12, CONDUIT_Z + 0.036 + side * 0.4), (out + i * 0.010, y - 0.075, CONDUIT_Z + 0.030 * i),
                     (out, y - 0.018, CONDUIT_Z)]
            bundle.cylinder(0.0188, 0.034, (face + 0.0195, y, CONDUIT_Z), "rubber", axis="x", sides=14, bevel=0.003)
        else:
            bottom = OUTLET_Y - 0.0775
            path += [lies(lane + side + 0.004, FLOOR, -0.50), (lane + side - 0.004, 0.03, -0.545),
                     (WEST + 0.0205, 0.13, CONDUIT_Z + 0.012), (WEST + 0.0205, bottom - 0.012, CONDUIT_Z), (WEST + 0.0205, bottom - 0.004, CONDUIT_Z)]
            bundle.cylinder(0.008, 0.012, (WEST + 0.0205, bottom - 0.0065, CONDUIT_Z), "galvanised", sides=12)
        cable(dressing, bundle, path, r, material, steps=2)
    for z in (-0.345, -0.43):
        wide = 6 * r + 0.004
        shift = 0.0005 if z > -0.4 else 0.006
        bundle.frame((wide + 0.003, 2 * r + 0.0036), (wide, 2 * r + 0.0012), 0.005, (lane + shift, r + 0.0022, z), "steel_black")
    dressing.finish(bundle, "ROOM")


def build_power_strip(dressing):
    strip = Part("POWER_STRIP")
    length, height, depth = 0.4, 0.038, 0.056
    y = height / 2 + 0.003
    strip.box((length, height, depth), (STRIP_X, y, STRIP_Z), "plate_black", bevel=0.005, segments=2)
    for side in (-1, 1):
        strip.box((0.02, 0.004, depth - 0.01), (STRIP_X + side * 0.16, 0.002 + HAIR, STRIP_Z), "rubber")
        strip.box((0.012, 0.03, depth - 0.004), (STRIP_X + side * (length / 2 + 0.001), y, STRIP_Z), "gunmetal", bevel=0.003)
    top = y + height / 2
    for i in range(5):
        at = (STRIP_X - 0.14 + i * 0.054, top, STRIP_Z)
        strip.ring(0.022, 0.0195, 0.0016, (at[0], top + 0.0006, at[2]), "steel_black", axis="y", sides=10)
        strip.cylinder(0.0195, 0.0005, (at[0], top + 0.0002, at[2]), "void", sides=10, hide=("-y",))
    strip.box((0.018, 0.005, 0.026), (STRIP_X + 0.15, top + 0.001, STRIP_Z), "amber", bevel=0.001, hide=("-y",))

    r = 0.0036
    socket = (OUTLET_X, OUTLET_Y - 0.036)
    face = NORTH + 0.014
    strip.cylinder(0.0188, 0.034, (*socket, face + 0.0195), "rubber", axis="z", sides=14, bevel=0.003)
    end = STRIP_X + length / 2 + 0.006
    cable(dressing, strip, [
        (socket[0], socket[1] - 0.016, face + 0.026), (socket[0] + 0.004, 0.2, face + 0.032), (socket[0] + 0.05, 0.06, face + 0.042),
        lies(socket[0] + 0.12, FLOOR, face + 0.062), lies(socket[0] + 0.175, FLOOR, face + 0.082), lies(socket[0] + 0.185, FLOOR, face + 0.108),
        (end + 0.035, 0.012, STRIP_Z), (end - 0.002, y, STRIP_Z),
    ], r, "cable_black")
    dressing.rests.append((dressing.finish(strip, "ROOM"), FLOOR, "the floor"))


# The camera path, a copy of src/scene/cameraKeyframes.ts


HALF_TURN = math.pi
# progress, hold until, yaw, dolly, field of view, height, subject (distance, width, height aimed at)
KEYFRAMES = (
    (0.00, None, 0, -0.2, 42, 1.3, (1.2, 0.67, 1.13)),
    (0.15, None, 0, 0.25, 50, 1.3, (1.2, 0.67, 1.13)),
    (0.25, None, HALF_TURN / 2, 0.2, 48, 1.25, (1.25, 0.64, None)),
    (0.36, None, HALF_TURN / 2, -0.35, 42, 1.25, (1.25, 0.64, None)),
    (0.48, None, HALF_TURN, 0.25, 50, 1.25, None),
    (0.58, None, HALF_TURN * 1.5, 0.2, 48, 1.25, None),
    (0.66, 0.71, HALF_TURN * 1.5, -1.05, 40, 1.25, (1.46, 0.24, None)),
    (0.78, None, HALF_TURN * 2, 0.15, 46, 1.3, (1.2, 0.67, 1.13)),
    (0.92, None, HALF_TURN * 2, "cover", 40, 1.25, None),
)
YAW_SPEED = {4: 3 * (HALF_TURN / 2) / (0.48 - 0.36)}
SCREEN = (0.6, 0.34, 1.2)  # width, height, distance
ASPECTS = (0.46, 1.6, 2.33)


def pose_at(index, aspect):
    _, _, yaw, dolly, fov, height, subject = KEYFRAMES[index]
    spread = 2 * math.tan(math.radians(fov) / 2)
    pitch = 0.0
    if dolly == "cover":
        dolly = min(SCREEN[1] / spread, SCREEN[0] / (aspect * spread)) / 1.01 - SCREEN[2]
    elif subject:
        distance, width, aim = subject
        dolly = min(max(dolly, width / (aspect * spread) - distance), 1.4)
        if aim is not None:
            pitch = math.atan2(aim - height, distance + dolly)
    return yaw, dolly, height, pitch, fov


def sample_pose(progress, aspect):
    """Yaw, dolly, height, pitch and field of view at a scroll position."""
    following = next((i for i, k in enumerate(KEYFRAMES) if k[0] > progress), None)
    if following is None:
        return pose_at(len(KEYFRAMES) - 1, aspect)
    before = following - 1
    leaves = KEYFRAMES[before][1] or KEYFRAMES[before][0]
    start, end = pose_at(before, aspect), pose_at(following, aspect)
    if progress <= leaves:
        return start
    span = KEYFRAMES[following][0] - leaves
    t = (progress - leaves) / span
    eased = 4 * t ** 3 if t < 0.5 else 1 - (2 - 2 * t) ** 3 / 2
    pose = [a + (b - a) * eased for a, b in zip(start, end)]
    if before in YAW_SPEED or following in YAW_SPEED:
        t2, t3 = t * t, t ** 3
        pose[0] = ((2 * t3 - 3 * t2 + 1) * start[0] + (t3 - 2 * t2 + t) * span * YAW_SPEED.get(before, 0)
                   + (3 * t2 - 2 * t3) * end[0] + (t3 - t2) * span * YAW_SPEED.get(following, 0))
    return tuple(pose)


def camera_rays(progress, aspect, columns=48, rows=30):
    """Where the camera stands and the direction of a grid of rays, in Blender's axes."""
    yaw, dolly, height, pitch, fov = sample_pose(progress, aspect)
    rotation = (Matrix.Rotation(yaw, 3, "Y") @ Matrix.Rotation(pitch, 3, "X"))
    spot = Vector((dolly * math.sin(yaw), height, dolly * math.cos(yaw)))
    tall = math.tan(math.radians(fov) / 2)
    to_blender = TO_BLENDER.to_3x3()
    rays = [
        (to_blender @ (rotation @ Vector((((i + 0.5) / columns * 2 - 1) * tall * aspect, ((j + 0.5) / rows * 2 - 1) * tall, -1)))).normalized()
        for i in range(columns) for j in range(rows)
    ]
    return to_blender @ spot, rays


# Checks


def fingerprint(obj):
    """Everything about an object this script must leave alone."""
    digest = hashlib.sha256()
    parts = [obj.name, obj.type, obj.parent.name if obj.parent else "", sorted(c.name for c in obj.users_collection),
             [round(v, 7) for row in obj.matrix_world for v in row], [m.name + m.type for m in obj.modifiers],
             [slot.material.name if slot.material else "" for slot in obj.material_slots], obj.hide_render, obj.hide_viewport]
    digest.update(repr(parts).encode())
    if obj.type == "MESH":
        points = np.empty(len(obj.data.vertices) * 3, dtype=np.float32)
        obj.data.vertices.foreach_get("co", points)
        corners = np.empty(len(obj.data.loops), dtype=np.int32)
        obj.data.loops.foreach_get("vertex_index", corners)
        digest.update(points.tobytes() + corners.tobytes())
        for layer in obj.data.uv_layers:
            uv = np.empty(len(obj.data.loops) * 2, dtype=np.float32)
            layer.uv.foreach_get("vector", uv)
            digest.update(uv.tobytes())
    return digest.hexdigest()


class Solid:
    """Several objects in one search tree that remembers which face belongs to which."""

    def __init__(self, shapes):
        points, faces, self.owner = [], [], []
        for name, (own_points, own_faces, _) in shapes.items():
            offset = len(points)
            points += [Vector(p) for p in own_points]
            faces += [tuple(i + offset for i in face) for face in own_faces]
            self.owner += [name] * len(own_faces)
        self.tree = BVHTree.FromPolygons(points, faces)

    def hit(self, spot, direction, reach=20.0):
        _, _, index, distance = self.tree.ray_cast(spot, direction, reach)
        return (self.owner[index], distance) if index is not None else (None, math.inf)


def check(dressing, before):
    """Every reason not to save."""
    problems = []
    now = {obj.name: fingerprint(obj) for obj in bpy.data.objects if TAG not in obj}
    changed = sorted(set(before) ^ set(now)) + sorted(n for n in before if n in now and before[n] != now[n])
    if changed:
        problems.append(f"Changed something that was already there: {', '.join(changed[:6])}")

    depsgraph = bpy.context.evaluated_depsgraph_get()
    exported = [o for name in (STATIC, DYNAMIC, SCREENS) for o in bpy.data.collections[name].all_objects if o.type == "MESH"]
    new = {o.name: evaluated_mesh(o, depsgraph) for o in dressing.objects}
    old = {o.name: evaluated_mesh(o, depsgraph) for o in exported if TAG not in o}

    for obj, height, on in dressing.rests:
        if height is None:
            continue
        gap = new[obj.name][0][:, 2].min() - height
        if abs(gap) > SLACK:
            problems.append(f"{obj.name} {'floats above' if gap > 0 else 'sinks into'} {on} by {abs(gap) * 1000:.1f} mm")
    everything = {**old, **new}
    below = {}
    for name, spot, radius in dressing.lying:
        if name not in below:
            below[name] = Solid({n: s for n, s in everything.items() if n != name})
        surface, distance = below[name].hit(spot, Vector((0, 0, -1)))
        if not -SLACK <= distance - radius <= SLACK:
            problems.append(f"{name} hangs {(distance - radius) * 1000:.1f} mm above {surface} near {tuple(round(v, 3) for v in spot)}")

    # Walls are flat planes that things are fixed to, so they are checked by position instead.
    walls = {n for n in old if n.startswith("ROOM_")}
    trees = {n: BVHTree.FromPolygons([Vector(p) for p in s[0]], s[1]) for n, s in everything.items()}
    names = list(new)
    for i, one in enumerate(names):
        others = [n for n in old if n not in walls] + names[i + 1:]
        for two in others:
            family = {one.removesuffix("_METAL").removesuffix("_ART"), two.removesuffix("_METAL").removesuffix("_ART")}
            if len(family) == 1 or family <= {"PLANT_POT", "PLANT_LEAVES", "PLANT_SOIL"}:
                continue
            if trees[one].overlap(trees[two]):
                problems.append(f"{one} cuts into {two}")
        points = new[one][0]
        low, high = points.min(axis=0), points.max(axis=0)
        if low[0] < WEST - 1e-4 or high[0] > EAST + 1e-4 or low[1] < -SOUTH - 1e-4 or high[1] > -NORTH + 1e-4 or low[2] < -1e-4 or high[2] > CEILING:
            problems.append(f"{one} reaches outside the room")

    # The same rays with and without the dressing, all along the scroll.
    room, added = Solid(old), Solid(new)
    covered, closest = {}, (math.inf, "")
    steps = [i / 50 for i in range(47)]
    for aspect in ASPECTS:
        for progress in steps:
            spot, rays = camera_rays(progress, aspect)
            _, _, index, distance = added.tree.find_nearest(spot)
            closest = min(closest, (distance, f"{added.owner[index]} at scroll {progress:.2f}"))
            for ray in rays:
                blocker, near = added.hit(spot, ray)
                if blocker is None:
                    continue
                target, far = room.hit(spot, ray)
                if target and near < far - 1e-5 and (target in HEROES or target.startswith("SERVER_LED_")) and (blocker, target) not in ALLOWED:
                    covered.setdefault((blocker, target), []).append(progress)
    for (blocker, target), when in covered.items():
        problems.append(f"{blocker} covers {target} between scroll {min(when):.2f} and {max(when):.2f}")
    print(f"[dressing] Closest to the camera: {closest[0]:.2f} m, {closest[1]}")
    if closest[0] < CAMERA_ROOM:
        problems.append(f"{closest[1]} is {closest[0]:.2f} m from the camera")

    for obj in dressing.objects:
        collection = STATIC if obj.name in {o.name for o in bpy.data.collections[STATIC].objects} else DYNAMIC
        metal = {slot.material.name for slot in obj.material_slots} & METALS
        if (collection == DYNAMIC) != bool(metal):
            problems.append(f"{obj.name} is in the wrong collection")
    rack = bounds(bpy.data.objects["SERVER_RACK"])
    door = bounds(bpy.data.objects["DOOR"])
    print(f"[dressing] Door to rack: {(door[0].y - rack[1].y) * 100:.0f} cm")

    counts = {name: shape[2] for name, shape in new.items()}
    extra, total = sum(counts.values()), sum(shape[2] for shape in everything.values())
    for name, count in sorted(counts.items(), key=lambda item: -item[1]):
        print(f"[dressing] {name:<22} {count:>6,}")
    print(f"[dressing] Added {extra:,} of {TRIANGLES_ADDED:,} triangles, the scene has {total:,} of {TRIANGLES_TOTAL:,}")
    if extra >= TRIANGLES_ADDED:
        problems.append(f"The dressing has {extra:,} triangles, the limit is {TRIANGLES_ADDED:,}")
    if total >= TRIANGLES_TOTAL:
        problems.append(f"The scene has {total:,} triangles, the limit is {TRIANGLES_TOTAL:,}")
    return problems


SHOTS = {
    **base.SHOTS,
    "left_door_rack_view": ((0.95, -0.35, 1.45), (-1.9, 0.62, 1.12), 58),
    "wide_room_overview": ((1.8, -1.5, 2.3), (-0.75, 0.7, 0.85), 76),
}


def clear_old():
    for group in (bpy.data.objects, bpy.data.meshes, bpy.data.materials, bpy.data.images):
        for item in [item for item in group if TAG in item]:
            group.remove(item)


def main():
    if not OUTPUT.exists():
        fail("Run scripts/blender_assemble_scene.py first")
    bpy.ops.wm.open_mainfile(filepath=str(OUTPUT))
    if "--only-previews" in sys.argv:
        render_previews(SHOTS)
        return
    for name in (REFERENCE, STATIC, DYNAMIC, SCREENS):
        if name not in bpy.data.collections:
            fail(f"The file has no {name} collection")
    clear_old()
    bpy.context.view_layer.update()
    before = {obj.name: fingerprint(obj) for obj in bpy.data.objects}

    dressing = Dressing()
    wood = dark_walnut(0x4C4643)
    build_door(dressing)
    build_skirting(dressing)
    build_conduit(dressing)
    build_panel(dressing, wood)
    build_shelves(dressing, wood)
    build_shelf_props(dressing, wood)
    build_pictures(dressing)
    build_keyboard_cable(dressing)
    build_usb_cable(dressing)
    build_rack_cables(dressing)
    build_power_strip(dressing)

    problems = check(dressing, before)
    if problems:
        fail("Not saved:\n  " + "\n  ".join(problems))
    bpy.ops.outliner.orphans_purge(do_recursive=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(OUTPUT), compress=True, relative_remap=True)
    print(f"[dressing] Saved {OUTPUT.relative_to(ROOT).as_posix()}")
    if "--previews" in sys.argv:
        render_previews(SHOTS)


if __name__ == "__main__":
    main()
