"""Fronts of the units in the server rack, for blender_assemble_scene.py.

Local axes: X to the viewer's right, Y up from the floor, and the front panels at Z = 0.
Openings are flat pieces of "void", a plain black that is not baked, so thin ones stay sharp.
They sit well over a millimetre in front of the panel: the export rounds positions to about
0.4 mm, and anything closer flickers through it.
"""

WIDTH = 0.521
DEPTH = 0.45


def body(part, low, high, material="graphite"):
    height = high - low
    part.box((WIDTH, height - 0.004, DEPTH), (0, (low + high) / 2, -DEPTH / 2), material, bevel=0.0018, hide=("-z",))


def slots(part, count, size, start, step):
    for i in range(count):
        part.quad(size, (start[0] + i * step[0], start[1] + i * step[1], 0.0015), "void")


def screws(part, low, high):
    for x in (-1, 1):
        for y in (low + 0.012, high - 0.012):
            part.cylinder(0.0032, 0.0016, (x * (WIDTH / 2 - 0.0085), y, 0.0004), "metal", axis="z", sides=8, hide=("-z",))


def caddy(part, x, y, width, height):
    """A drive tray with its vent and release."""
    upright = height > width
    # A rounded edge only shows on the large trays.
    part.box((width, height, 0.007), (x, y, 0.0022), "frame", bevel=0 if upright else 0.0012, hide=("-z",))
    if upright:
        for i in (-1, 0, 1):
            part.quad((width * 0.12, height * 0.52), (x + i * width * 0.25, y + height * 0.12, 0.0076), "void")
        part.box((width * 0.62, height * 0.09, 0.003), (x, y - height * 0.34, 0.0072), "metal", hide=("-z",))
    else:
        for i in (-1, 0, 1):
            part.quad((width * 0.55, height * 0.1), (x - width * 0.1, y + i * height * 0.24, 0.0076), "void")
        part.box((width * 0.07, height * 0.55, 0.003), (x + width * 0.36, y, 0.0072), "metal", hide=("-z",))


def server(part, low, high):
    """Eight drives, a grille and a power button. The lights go on the far right."""
    body(part, low, high)
    screws(part, low, high)
    y, height = (low + high) / 2, high - low
    for i in range(8):
        caddy(part, -0.2195 + i * 0.0345, y, 0.0305, height - 0.022)
    for row in (-1, 0, 1):
        slots(part, 13, (0.0036, height * 0.18), (0.0665, y + row * height * 0.25), (0.0098, 0))
    part.ring(0.0072, 0.0054, 0.003, (0.2125, y, 0.001), "metal", sides=18)
    part.cylinder(0.005, 0.002, (0.2125, y, 0.001), "black", axis="z", sides=16, hide=("-z",))


def socket(part, x, y):
    part.frame((0.0165, 0.0145), (0.0125, 0.0105), 0.003, (x, y, 0.001), "metal", hide=("-z",))
    part.quad((0.0125, 0.0105), (x, y, 0.0018), "void")


def network(part, low, high):
    """A patch panel over a switch, joined by short leads. Returns the height of its lights."""
    middle = low + (high - low) * 0.48
    body(part, middle, high, "frame")
    body(part, low, middle)
    screws(part, middle, high)
    screws(part, low, middle)
    top, bottom = (middle + high) / 2, (low + middle) / 2
    for row in (-1, 1):
        for i in range(20):
            socket(part, -0.2185 + i * 0.023, top + row * 0.0125)
        for i in range(12):
            socket(part, -0.2185 + i * 0.0205, bottom + row * 0.0105)
    leads = ((1, 0, "amber"), (3, 1, "shell"), (4, 3, "shell"), (6, 4, "graphite"), (8, 6, "amber"), (9, 8, "shell"),
             (11, 9, "graphite"), (13, 11, "shell"))
    for number, (upper, lower, colour) in enumerate(leads):
        x0, y0 = -0.2185 + upper * 0.023, top - 0.0125
        x1, y1 = -0.2185 + lower * 0.0205, bottom + 0.0105
        out = 0.03 + (number % 3) * 0.006
        for x, y in ((x0, y0), (x1, y1)):
            part.box((0.0108, 0.0088, 0.014), (x, y, 0.0065), colour, hide=("-z",))
        part.tube([(x0, y0, 0.013), (x0, y0 - 0.004, out), ((x0 + x1) / 2, (y0 + y1) / 2 - 0.004, out + 0.007),
                   (x1, y1 + 0.004, out), (x1, y1, 0.013)], 0.0025, colour, sides=6, steps=3)
    return bottom


def storage(part, low, high):
    """Twelve large drives."""
    body(part, low, high)
    screws(part, low, high)
    row_height = (high - low - 0.018) / 3
    for row in range(3):
        for column in range(4):
            caddy(part, -0.177 + column * 0.118, low + 0.009 + row_height * (row + 0.5), 0.112, row_height - 0.005)


def vents(part, low, high):
    """A fan panel between two handles."""
    body(part, low, high, "frame")
    screws(part, low, high)
    y, height = (low + high) / 2, high - low
    for row in range(5):
        slots(part, 11, (0.027, height * 0.075), (-0.165, y + (row - 2) * height * 0.15), (0.033, 0))
    for x in (-1, 1):
        part.tube([(x * 0.215, y - height * 0.3, 0), (x * 0.215, y - height * 0.3, 0.022), (x * 0.215, y, 0.026),
                   (x * 0.215, y + height * 0.3, 0.022), (x * 0.215, y + height * 0.3, 0)], 0.0042, "metal", sides=6, steps=2)


def power(part, low, high):
    """The battery at the bottom."""
    body(part, low, high)
    y, height = (low + high) / 2, high - low
    part.frame((0.1, 0.05), (0.088, 0.038), 0.004, (-0.15, y, 0.001), "frame", bevel=0.001, hide=("-z",))
    part.quad((0.088, 0.038), (-0.15, y, 0.0018), "void")
    part.ring(0.0125, 0.0098, 0.004, (-0.07, y, 0.001), "amber", sides=20)
    slots(part, 12, (0.0055, height * 0.6), (0.02, y), (0.0175, 0))
