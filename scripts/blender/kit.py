"""Shapes, materials and export for the scripts that build and export the room.

Blender 5.3. Used by blender_assemble_scene.py and blender_export_site.py.

Shapes take the site's axes, the ones in src/scene/greybox: X right, Y up, Z towards the
viewer, in metres. `to_blender` is the only place that knows Blender puts Z up.
"""

import json
import math
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

# Only `npm run models` passes settings, as JSON.
_arguments = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
CONFIG = json.loads(_arguments[0]) if _arguments and _arguments[0].startswith("{") else {}

TO_BLENDER = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
AXIS_TURN = {
    "x": Matrix.Rotation(math.pi / 2, 4, "Y"),
    "y": Matrix.Rotation(-math.pi / 2, 4, "X"),
    "z": Matrix.Identity(4),
}
SIDES = {
    "+x": (1, 0, 0), "-x": (-1, 0, 0),
    "+y": (0, 1, 0), "-y": (0, -1, 0),
    "+z": (0, 0, 1), "-z": (0, 0, -1),
}

# name: (colour, roughness, metalness). Painted metal stays low, so it keeps its colour under
# the site's faint reflections.
SURFACES = {
    "wood": (0x8C7A66, 0.75, 0.0),
    "shell": (0xB9B5AC, 0.75, 0.0),
    "graphite": (0x34373C, 0.65, 0.0),
    "black": (0x121316, 0.8, 0.0),
    "frame": (0x4B4F55, 0.55, 0.3),
    "metal": (0x9A9CA0, 0.4, 0.3),
    "pcb": (0x24503C, 0.6, 0.0),
    "gold": (0xB8924E, 0.45, 0.3),
    "amber": (0xC9862E, 0.6, 0.0),
    "fabric": (0x34373C, 0.95, 0.0),
}
# name: (colour, glow, strength), the greybox values. The site finds these by object name.
GLOWS = {
    "screen": (0x0B1016, 0x2B4A68, 0.9),
    "oled": (0x050607, 0xC8D4DC, 0.7),
    "trace": (0x3A2A12, 0xD08A2E, 1.1),
    "led_green": (0x0D2A16, 0x3FBF6A, 1.6),
    "led_blue": (0x0D1C2E, 0x4A8FD0, 1.6),
}


def move(x=0.0, y=0.0, z=0.0):
    return Matrix.Translation((x, y, z))


def turn(axis, degrees):
    return Matrix.Rotation(math.radians(degrees), 4, axis.upper())


def to_blender(matrix):
    return TO_BLENDER @ matrix @ TO_BLENDER.inverted()


def linear(hex_colour):
    channels = [((hex_colour >> shift) & 255) / 255 for shift in (16, 8, 0)]
    return [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in channels] + [1.0]


def principled(material):
    # New materials already have nodes in 5.3, and `use_nodes` goes away in 6.0.
    if material.node_tree is None and hasattr(material, "use_nodes"):
        material.use_nodes = True
    return next(node for node in material.node_tree.nodes if node.type == "BSDF_PRINCIPLED")


def get_material(name):
    material = bpy.data.materials.get(name)
    if material:
        return material
    material = bpy.data.materials.new(name)
    shader = principled(material)
    if name in GLOWS:
        colour, glow, strength = GLOWS[name]
        shader.inputs["Emission Color"].default_value = linear(glow)
        shader.inputs["Emission Strength"].default_value = strength
        roughness, metalness = 0.6, 0.0
    else:
        colour, roughness, metalness = SURFACES[name]
    shader.inputs["Base Color"].default_value = linear(colour)
    shader.inputs["Roughness"].default_value = roughness
    shader.inputs["Metallic"].default_value = metalness
    material.use_backface_culling = True
    return material


class Part:
    """One object. Everything added to it is merged, with one draw call per material."""

    def __init__(self, name, place=None, parent=None):
        self.name = name
        self.place = place or Matrix.Identity(4)
        self.parent = parent
        self.mesh = bmesh.new()
        self.materials = []
        self.object = None

    def slot(self, name):
        if name not in self.materials:
            self.materials.append(name)
        return self.materials.index(name)

    def add(self, shape, material, bevel=0.0, segments=1, hide=()):
        """Colours, rounds and trims `shape`, then merges it in. `hide` drops sides nobody sees."""
        bmesh.ops.recalc_face_normals(shape, faces=shape.faces)
        index = self.slot(material)
        for face in shape.faces:
            face.material_index = index
        if bevel > 0:
            corners = [e for e in shape.edges if e.is_manifold and e.calc_face_angle(0) > math.radians(50)]
            bmesh.ops.bevel(
                shape, geom=corners, offset=bevel, segments=segments, profile=0.5,
                affect="EDGES", clamp_overlap=True, material=-1,
            )
        shape.normal_update()
        for side in hide:
            unseen = [face for face in shape.faces if face.normal.dot(Vector(SIDES[side])) > 0.999]
            bmesh.ops.delete(shape, geom=unseen, context="FACES")
        data = bpy.data.meshes.new("shape")
        shape.to_mesh(data)
        shape.free()
        self.mesh.from_mesh(data)
        bpy.data.meshes.remove(data)

    def box(self, size, center, material, bevel=0.0, segments=1, hide=(), rotate=None):
        shape = bmesh.new()
        matrix = move(*center) @ (rotate or Matrix.Identity(4)) @ Matrix.Diagonal((*size, 1))
        bmesh.ops.create_cube(shape, size=1, matrix=matrix)
        self.add(shape, material, bevel, segments, hide)

    def cylinder(self, radius, length, center, material, axis="y", sides=20, bevel=0.0, top=None,
                 hide=(), rotate=None):
        """`top` is the radius at the positive end, when it differs."""
        shape = bmesh.new()
        bmesh.ops.create_cone(
            shape, cap_ends=True, segments=sides, depth=length, radius1=radius,
            radius2=radius if top is None else top,
            matrix=move(*center) @ (rotate or Matrix.Identity(4)) @ AXIS_TURN[axis],
        )
        self.add(shape, material, bevel, 1, hide)

    def ring(self, outer, inner, depth, center, material, axis="z", sides=20, bevel=0.0, rotate=None):
        """A round tube with walls, such as a mug or a bushing. Open at both ends."""
        matrix = move(*center) @ (rotate or Matrix.Identity(4)) @ AXIS_TURN[axis]
        angles = [2 * math.pi * i / sides for i in range(sides)]
        loops = [
            [matrix @ Vector((radius * math.cos(a), radius * math.sin(a), z)) for a in angles]
            for radius, z in ((outer, -depth / 2), (outer, depth / 2), (inner, depth / 2), (inner, -depth / 2))
        ]
        self.add(skin(loops + loops[:1]), material, bevel)

    def frame(self, size, hole, depth, center, material, bevel=0.0, segments=1, hole_center=(0, 0), hide=()):
        """A slab facing Z with a rectangular hole."""
        center = Vector(center)
        def corners(width, height, x, y, z):
            return [
                center + Vector((x + sx * width / 2, y + sy * height / 2, z))
                for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))
            ]
        back, front = -depth / 2, depth / 2
        loops = [corners(*size, 0, 0, back), corners(*size, 0, 0, front),
                 corners(*hole, *hole_center, front), corners(*hole, *hole_center, back)]
        self.add(skin(loops + loops[:1]), material, bevel, segments, hide)

    def prism(self, outline, width, material, x=0.0, bevel=0.0, segments=1, hide=()):
        """A side view, as (z, y) points in order, given a width along X."""
        loops = [[Vector((x + side * width / 2, y, z)) for z, y in outline] for side in (-1, 1)]
        self.add(skin(loops, capped=True), material, bevel, segments, hide)

    def lathe(self, profile, center, material, sides=24):
        """A turned shape from (radius, height) points, bottom to top."""
        center = Vector(center)
        angles = [2 * math.pi * i / sides for i in range(sides)]
        loops = [[center + Vector((r * math.cos(a), y, r * math.sin(a))) for a in angles] for r, y in profile]
        self.add(skin(loops, capped=True), material)

    def tube(self, points, radius, material, sides=8, steps=6):
        """A cable through `points`, smoothed."""
        path = smooth([Vector(p) for p in points], steps)
        angles = [2 * math.pi * k / sides for k in range(sides)]
        loops = []
        side = None
        for i, point in enumerate(path):
            ahead = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
            side = side or ahead.orthogonal()
            side = (side - ahead * side.dot(ahead)).normalized()
            other = ahead.cross(side)
            loops.append([point + radius * (math.cos(a) * side + math.sin(a) * other) for a in angles])
        self.add(skin(loops, capped=True), material)

    def quad(self, size, center, material):
        """A flat rectangle facing Z, for screens and drilled holes."""
        center = Vector(center)
        w, h = size[0] / 2, size[1] / 2
        corners = [center + Vector((sx * w, sy * h, 0)) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        self.mesh.faces.new([self.mesh.verts.new(c) for c in corners]).material_index = self.slot(material)

    def build(self):
        self.mesh.transform(TO_BLENDER)
        self.mesh.normal_update()
        data = bpy.data.meshes.new(self.name)
        self.mesh.to_mesh(data)
        self.mesh.free()
        for name in self.materials:
            data.materials.append(get_material(name))
        data.shade_smooth()
        data.set_sharp_from_angle(angle=math.radians(50))
        self.object = bpy.data.objects.new(self.name, data)
        bpy.context.scene.collection.objects.link(self.object)
        if self.parent:
            self.object.parent = self.parent.object
        self.object.matrix_local = to_blender(self.place)
        # Keeps flat faces flat next to a rounded edge.
        weighted = self.object.modifiers.new("Flat faces", "WEIGHTED_NORMAL")
        weighted.weight = 100
        weighted.keep_sharp = True
        return self.object


def skin(loops, capped=False):
    """Joins neighbouring loops of points with faces. A loop given twice closes the shape."""
    shape = bmesh.new()
    made = {}
    for loop in loops:
        if id(loop) not in made:
            made[id(loop)] = [shape.verts.new(point) for point in loop]
    rings = [made[id(loop)] for loop in loops]
    for one, two in zip(rings, rings[1:]):
        for i in range(len(one)):
            j = (i + 1) % len(one)
            shape.faces.new((one[i], one[j], two[j], two[i]))
    if capped:
        shape.faces.new(rings[0])
        shape.faces.new(rings[-1])
    return shape


def smooth(points, steps):
    """Catmull-Rom through every point."""
    if len(points) < 3:
        return points
    padded = [points[0] * 2 - points[1], *points, points[-1] * 2 - points[-2]]
    path = []
    for a, b, c, d in zip(padded, padded[1:], padded[2:], padded[3:]):
        for i in range(steps):
            t = i / steps
            path.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t
                               + (3 * b - a - 3 * c + d) * t ** 3))
    path.append(points[-1])
    return path


def select(objects):
    for obj in bpy.context.view_layer.objects:
        obj.select_set(obj in objects)
    bpy.context.view_layer.objects.active = objects[0]


def export(path, quality=65):
    """Everything in the scene, as compressed glTF Binary."""
    options = {
        "filepath": path,
        "export_format": "GLB",
        "export_yup": True,
        "export_apply": True,
        "export_cameras": False,
        "export_lights": False,
        "export_animations": False,
        "export_morph": False,
        "export_skins": False,
        "export_tangents": False,
        "export_vertex_color": "NONE",
        "export_image_format": "WEBP",
        "export_image_quality": quality,
        "export_meshopt_compression_enable": True,
        "export_meshopt_extension": "EXT_meshopt_compression",
    }
    known = set(bpy.ops.export_scene.gltf.get_rna_type().properties.keys())
    dropped = sorted(set(options) - known)
    if dropped:
        print(f"[models] This Blender has no export option {', '.join(dropped)}, so it was left out")
    result = bpy.ops.export_scene.gltf(**{key: value for key, value in options.items() if key in known})
    if "FINISHED" not in result:
        raise SystemExit("Export failed")
