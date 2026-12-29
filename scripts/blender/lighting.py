"""The room's light, for baking and previews. Blender 5.3, positions in Blender's axes.

There are three sources, baked apart so the site can still colour each one: the warm lights
(desk lamp and the strip on the wall), the room itself and the monitor. All of them are
white here. src/scene/bakedLight.ts gives them their colours, also for the red alert.
"""

import math
import tempfile
from contextlib import contextmanager
from pathlib import Path

import bpy
import numpy as np

SOURCES = ("lamp", "room", "monitor")
# The brightest light each channel of the image can hold, in the site's units. The same
# numbers are in src/scene/bakedLight.ts.
RANGES = (10.0, 1.2, 1.6)

# Just under the bulb, so the shade cuts the light to a cone.
LAMP = (-0.502, 1.497, 1.430)
# Watts for a point light that gives an irradiance of 1 at one metre.
UNIT_LAMP = 4 * math.pi
# The colours and strengths of src/scene/lighting.ts, for previews and the picture that metal
# reflects.
COLOURS = {"lamp": (1.65, 0.96, 0.46), "room": (3.16, 3.33, 3.57), "monitor": (0.87, 1.02, 1.22)}
# Materials that also give light. The strip has the lamp's colour, so it belongs to that source.
GLOWING = {"lamp": {"strip": 6.0}, "room": {}, "monitor": {}}


def use_graphics_card():
    """Cycles on the graphics card if there is one, otherwise on the processor."""
    bpy.context.scene.cycles.device = "CPU"
    addon = bpy.context.preferences.addons.get("cycles")
    if addon is None:
        return "the processor"
    for kind in ("OPTIX", "CUDA", "HIP", "ONEAPI", "METAL"):
        try:
            addon.preferences.compute_device_type = kind
        except TypeError:
            continue
        addon.preferences.get_devices()
        found = [device for device in addon.preferences.devices if device.type == kind]
        if not found:
            continue
        for device in addon.preferences.devices:
            device.use = device.type == kind
        bpy.context.scene.cycles.device = "GPU"
        return found[0].name
    return "the processor"


def add_lights():
    """Every light, by source. All are off until `only` is called."""
    lights = {source: [] for source in SOURCES}

    def light(source, kind, spot, energy, size, turned=(0, 0, 0)):
        data = bpy.data.lights.new(f"light_{source}", kind)
        data.energy = energy
        if kind == "AREA":
            data.shape = "RECTANGLE"
            data.size, data.size_y = size
        else:
            data.shadow_soft_size = size
        obj = bpy.data.objects.new(data.name, data)
        obj.location, obj.rotation_euler = spot, turned
        obj.hide_render = True
        bpy.context.scene.collection.objects.link(obj)
        lights[source].append(obj)

    light("lamp", "POINT", LAMP, UNIT_LAMP, 0.022)
    # The whole ceiling glows a little, so the walls get their share and corners stay soft.
    light("room", "AREA", (0, -0.075, 2.57), 6.0, (3.9, 3.5))
    # A large soft ball a little towards the rack, for the fronts of the rack, door and shelves.
    light("room", "POINT", (-0.35, -0.35, 1.9), 22.0, 0.45)
    # The night outside.
    light("room", "AREA", (0, -1.79, 1.4), 2.2, (1.25, 0.85), (math.radians(90), 0, 0))
    light("monitor", "AREA", (0, 1.197, 1.25), 0.6 * 0.34 * math.pi, (0.6, 0.34), (math.radians(-90), 0, 0))
    return lights


def principled_of(material):
    return next((n for n in material.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None) if material.node_tree else None


@contextmanager
def only(lights, sources, colours=None):
    """Only `sources` give light inside the block. Afterwards the materials glow as before."""
    for source, objects in lights.items():
        for obj in objects:
            obj.hide_render = source not in sources
            if colours:
                obj.data.color = colours[source]
    glowing = {name: (strength, source) for source in sources for name, strength in GLOWING[source].items()}
    changed = []
    for material in bpy.data.materials:
        shader = principled_of(material)
        if not shader or shader.inputs["Emission Color"].is_linked:
            continue
        colour, strength = shader.inputs["Emission Color"], shader.inputs["Emission Strength"]
        changed.append((colour, strength, tuple(colour.default_value), strength.default_value))
        amount, source = glowing.get(material.name.split(".")[0], (0.0, None))
        strength.default_value = amount
        if source:
            colour.default_value = (*(colours[source] if colours else (1, 1, 1)), 1)
    try:
        yield
    finally:
        for colour, strength, old_colour, old_strength in changed:
            colour.default_value, strength.default_value = old_colour, old_strength


def panorama(width=512):
    """The room as seen from the chair, all the way round, as rows of pixels from the bottom up."""
    scene = bpy.context.scene
    data = bpy.data.cameras.new("panorama")
    data.type = "PANO"
    data.panorama_type = "EQUIRECTANGULAR"
    data.clip_start = 0.01
    camera = bpy.data.objects.new("panorama", data)
    # The middle of the picture looks along +X, as blender_assemble_scene.py expects.
    camera.location = (0, 0.15, 1.3)
    camera.rotation_euler = (math.radians(90), 0, math.radians(-90))
    scene.collection.objects.link(camera)
    scene.camera = camera
    scene.render.engine = "CYCLES"
    use_graphics_card()
    scene.cycles.samples = 512
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = width, width // 2
    scene.render.resolution_percentage = 100
    path = str(Path(tempfile.mkdtemp()) / "panorama.exr")
    scene.render.image_settings.file_format = "OPEN_EXR"
    scene.render.image_settings.color_depth = "32"
    scene.render.filepath = path
    lights = add_lights()
    with only(lights, SOURCES, COLOURS):
        bpy.ops.render.render(write_still=True)
    image = bpy.data.images.load(path)
    pixels = np.empty(width * (width // 2) * 4, dtype=np.float32)
    image.pixels.foreach_get(pixels)
    bpy.data.images.remove(image)
    for obj in (camera, *(o for objects in lights.values() for o in objects)):
        bpy.data.objects.remove(obj)
    return pixels.reshape(width // 2, width, 4)[..., :3]
