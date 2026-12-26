"""The monitor desk, the chair, and the hardware bench with its instruments.

Each top-level part takes the place of the greybox part with the same name. Local axes are
the greybox zones': fronts face +Z, heights are above the floor.
"""

import math
import os
import sys

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from kit import LAYOUT, Model, move, turn  # noqa: E402

TOP = LAYOUT["DESK_TOP_Y"]
SCREEN_Y = LAYOUT["MONITOR_CENTER_Y"]
SCREEN_SIZE = (0.6, 0.34)
SHELF_TOP = LAYOUT["STM32_CENTER_Y"] - 0.08
NORTH = move(0, 0, -1.2)
EAST = move(1.5, 0, 0) @ turn("y", -90)

model = Model()


def table(part):
    width, depth, thick, leg = 1.6, 0.7, 0.04, 0.05
    part.box((width, thick, depth), (0, TOP - thick / 2, 0), "wood", bevel=0.004, segments=2, hide=("-y",))
    x, z = width / 2 - leg, depth / 2 - leg
    height = TOP - thick
    for sx in (-1, 1):
        for sz in (-1, 1):
            part.box((leg, height - 0.012, leg), (sx * x, height / 2 + 0.006, sz * z), "frame", bevel=0.003, hide=("+y",))
            part.cylinder(0.02, 0.012, (sx * x, 0.006, sz * z), "black", sides=14)
        part.box((leg * 0.7, leg, z * 2 - leg), (sx * x, height - leg / 2, 0), "frame", hide=("+y",))
    part.box((x * 2 - leg, leg, leg * 0.7), (0, height - leg / 2, -z), "frame", hide=("+y",))


def monitor(desk):
    screen = model.part("MONITOR_SCREEN", parent=desk)
    screen.quad(SCREEN_SIZE, (0, SCREEN_Y, 0), "screen")
    desk.frame((0.626, 0.366), SCREEN_SIZE, 0.016, (0, SCREEN_Y, -0.0055), "black", bevel=0.002, hide=("-z",))
    desk.box((0.622, 0.362, 0.014), (0, SCREEN_Y, -0.02), "graphite", bevel=0.004, segments=2, hide=("+z",))
    desk.box((0.34, 0.2, 0.02), (0, SCREEN_Y - 0.02, -0.035), "graphite", bevel=0.006, segments=2)
    foot = TOP + 0.012
    column = SCREEN_Y - 0.04 - foot
    desk.box((0.052, column, 0.016), (0, foot + column / 2, -0.057), "metal", bevel=0.003, segments=2)
    desk.cylinder(0.014, 0.07, (0, SCREEN_Y - 0.05, -0.05), "frame", axis="x", sides=18, bevel=0.002)
    desk.box((0.26, 0.012, 0.18), (0, TOP + 0.006, -0.05), "metal", bevel=0.004, segments=2, hide=("-y",))
    desk.tube([(0.06, SCREEN_Y - 0.1, -0.046), (0.07, SCREEN_Y - 0.17, -0.08), (0.1, TOP + 0.03, -0.17),
               (0.17, TOP + 0.004, -0.26), (0.2, TOP + 0.004, -0.33)], 0.0035, "black")


# Widths in key units, `None` for a gap of the size that follows. Main block, arrows, number pad.
KEY_ROWS = (
    ([1, None, 1, 1, 1, 1, 1, None, 0.5, 1, 1, 1, 1, None, 0.5, 1, 1, 1, 1], [1, 1, 1], []),
    ([1] * 13 + [2], [1, 1, 1], [1, 1, 1, 1]),
    ([1.5] + [1] * 12 + [1.5], [1, 1, 1], [1, 1, 1]),
    ([1.75] + [1] * 11 + [2.25], [], [1, 1, 1]),
    ([2.25] + [1] * 10 + [2.75], [None, 1, 1], [1, 1, 1]),
    ([1.25, 1.25, 1.25, 6.25, 1.25, 1.25, 1.25, 1.25], [1, 1, 1], [2, 1]),
)


def keyboard(desk):
    base = TOP + 0.003
    center_z = 0.2
    unit = 0.0189
    desk.box((0.44, 0.013, 0.14), (0, base + 0.0065, center_z), "graphite", bevel=0.003, segments=2, hide=("-y",))
    deck = base + 0.013

    def key(x, z, width, material, length=1.0):
        desk.box((width * unit - 0.0024, 0.0085, length * unit - 0.0024), (x, deck + 0.0045, z), material,
                 bevel=0.0016, hide=("-y",))

    left = -11.25 * unit
    for row, blocks in enumerate(KEY_ROWS):
        z = center_z + (row - 2.6 + (0.1 if row else 0)) * unit
        for block, (start, widths) in enumerate(zip((0, 15.25, 18.5), blocks)):
            at = start
            gap = False
            for i, width in enumerate(widths):
                if width is None:
                    gap = True
                    continue
                if gap:
                    at += width
                    gap = False
                    continue
                plain = width == 1 and row > 0 and block != 1 and not (block == 0 and row == 5)
                accent = (row, block, i) in ((0, 0, 0), (3, 0, 12))
                key(left + (at + width / 2) * unit, z, width, "amber" if accent else "shell" if plain else "frame")
                at += width
    for row in (2.5, 4.5):
        key(left + 22 * unit, center_z + (row - 2.5) * unit, 1, "frame", 2)


def desk_tools(desk):
    mat = TOP + 0.003
    desk.box((0.8, 0.003, 0.26), (0, TOP + 0.0015, 0.19), "fabric", bevel=0.001, hide=("-y",))
    desk.box((0.06, 0.034, 0.102), (0.32, mat + 0.013, 0.2), "graphite", bevel=0.0145, segments=4)
    desk.cylinder(0.0085, 0.0065, (0.32, mat + 0.0248, 0.17), "metal", axis="x", sides=18, bevel=0.001)
    desk.box((0.0012, 0.0008, 0.034), (0.32, mat + 0.0301, 0.182), "black")

    x, z = 0.52, 0.05
    desk.ring(0.04, 0.0365, 0.093, (x, TOP + 0.0485, z), "shell", axis="y", sides=32, bevel=0.0012)
    desk.cylinder(0.0385, 0.004, (x, TOP + 0.003, z), "shell", sides=32, hide=("-y",))
    desk.cylinder(0.0367, 0.001, (x, TOP + 0.078, z), "black", sides=32, hide=("-y",))
    desk.tube([(x + 0.038, TOP + 0.077, z), (x + 0.059, TOP + 0.074, z), (x + 0.0665, TOP + 0.05, z),
               (x + 0.058, TOP + 0.028, z), (x + 0.037, TOP + 0.02, z)], 0.0052, "shell", sides=10)


def lamp(desk):
    x = -0.62
    desk.cylinder(0.07, 0.014, (x, TOP + 0.007, 0), "frame", sides=36, bevel=0.003, hide=("-y",))
    desk.cylinder(0.0075, 0.49, (x, TOP + 0.255, 0), "metal", sides=16)
    desk.cylinder(0.013, 0.03, (x, TOP + 0.028, 0), "frame", sides=18, bevel=0.002)
    desk.cylinder(0.013, 0.034, (x, TOP + 0.507, 0), "frame", axis="z", sides=18, bevel=0.002)
    desk.box((0.22, 0.014, 0.058), (x + 0.09, TOP + 0.513, 0), "frame", bevel=0.004, segments=2)
    desk.box((0.18, 0.003, 0.042), (x + 0.1, TOP + 0.5055, 0), "shell", hide=("+y",))
    desk.tube([(x, TOP + 0.01, -0.068), (x - 0.01, TOP + 0.003, -0.12), (x + 0.03, TOP + 0.003, -0.22),
               (x + 0.02, TOP + 0.003, -0.345)], 0.0024, "black", sides=6)


def chair():
    seat = model.part("CHAIR")
    for i in range(5):
        spoke = turn("y", 72 * i + 18)
        seat.box((0.27, 0.026, 0.038), spoke @ move(0.145, 0.075, 0).translation, "frame", bevel=0.004, rotate=spoke)
        seat.cylinder(0.028, 0.024, spoke @ move(0.27, 0.028, 0).translation, "black", axis="z", sides=14, rotate=spoke)
    seat.cylinder(0.03, 0.49, (0, 0.33, 0), "metal", sides=18)
    seat.box((0.48, 0.075, 0.46), (0, 0.6175, 0), "fabric", bevel=0.022, segments=3)
    seat.box((0.05, 0.25, 0.016), (0, 0.7, 0.262), "frame", bevel=0.003)
    seat.box((0.44, 0.34, 0.05), (0, 0.805, 0.245), "fabric", bevel=0.018, segments=3)


def knob(part, x, y, z, radius, material="shell"):
    part.cylinder(radius, 0.012, (x, y, z + 0.006), material, axis="z", sides=20, bevel=0.0012, hide=("-z",))
    part.box((0.0014, radius * 0.8, 0.0006), (x, y + radius * 0.45, z + 0.0121), "black")


def oscilloscope(shelf):
    x, y, z = -0.36, SHELF_TOP + 0.093, -0.05
    front = z + 0.07
    shelf.box((0.32, 0.172, 0.13), (x, y, z - 0.004), "shell", bevel=0.007, segments=2)
    shelf.box((0.306, 0.158, 0.01), (x, y, front - 0.004), "graphite", bevel=0.002, hide=("-z",))
    for sx in (-1, 1):
        shelf.box((0.05, 0.01, 0.1), (x + sx * 0.11, SHELF_TOP + 0.004, z), "black", hide=("-y",))
    for i in range(9):
        shelf.box((0.0008, 0.09, 0.0035), (x + 0.1601, y, z - 0.045 + i * 0.0085), "black")
    face = front + 0.001
    sx, sy = -0.42, y + 0.004
    shelf.frame((0.176, 0.13), (0.16, 0.114), 0.006, (sx, sy, face + 0.002), "black", bevel=0.0015, hide=("-z",))
    shelf.quad((0.16, 0.114), (sx, sy, face + 0.0004), "black")
    for i in range(1, 10):
        shelf.quad((0.0005, 0.108), (sx - 0.08 + i * 0.016, sy, face + 0.0007), "frame")
    for i in range(1, 7):
        shelf.quad((0.154, 0.0005), (sx, sy - 0.057 + i * 0.01629, face + 0.0007), "frame")
    wave = [(sx - 0.074 + i * 0.148 / 72, sy + 0.034 * math.sin(i / 72 * 6 * math.pi) * math.exp(-i / 60), face + 0.0014)
            for i in range(73)]
    shelf.tube(wave, 0.0009, "trace", sides=4, steps=1)
    for column in range(2):
        for row in range(3):
            knob(shelf, -0.302 + column * 0.036, y + 0.05 - row * 0.034, face, 0.011 if row else 0.0135)
    for i in range(3):
        shelf.box((0.012, 0.0065, 0.003), (-0.222, y + 0.052 - i * 0.016, face + 0.001), "amber" if i == 0 else "frame",
                  bevel=0.001, hide=("-z",))
    for i in range(3):
        at = (-0.306 + i * 0.034, y - 0.058, face)
        shelf.ring(0.0075, 0.0052, 0.013, (at[0], at[1], at[2] + 0.006), "metal", sides=16)
        shelf.cylinder(0.0016, 0.01, (at[0], at[1], at[2] + 0.005), "gold", axis="z", sides=8)


def supply(shelf):
    x, y, z = 0.4, SHELF_TOP + 0.0725, -0.05
    front = z + 0.09
    shelf.box((0.18, 0.133, 0.175), (x, y, z - 0.002), "shell", bevel=0.006, segments=2)
    shelf.box((0.168, 0.12, 0.008), (x, y, front - 0.003), "graphite", bevel=0.002, hide=("-z",))
    for sx in (-1, 1):
        shelf.box((0.03, 0.008, 0.14), (x + sx * 0.06, SHELF_TOP + 0.003, z), "black", hide=("-y",))
    for i in range(12):
        shelf.box((0.0008, 0.06, 0.004), (x - 0.0901, y, z - 0.055 + i * 0.0095), "black")
    face = front + 0.001
    for i in (-1, 1):
        at = (x + i * 0.04, y + 0.032)
        shelf.frame((0.066, 0.034), (0.058, 0.026), 0.004, (*at, face + 0.001), "black", bevel=0.001, hide=("-z",))
        shelf.quad((0.058, 0.026), (*at, face + 0.0004), "black")
        knob(shelf, at[0], y - 0.008, face, 0.0125)
    for i, colour in enumerate(("black", "metal", "amber")):
        at = (x - 0.036 + i * 0.036, y - 0.042)
        shelf.cylinder(0.0075, 0.014, (*at, face + 0.007), colour, axis="z", sides=14, bevel=0.0015, hide=("-z",))


def bench():
    part = model.part("HARDWARE_BENCH", EAST)
    table(part)
    # Antistatic mat under the tools.
    part.box((0.78, 0.003, 0.24), (0, TOP + 0.0015, 0.19), "fabric", bevel=0.001, hide=("-y",))

    shelf = model.part("INSTRUMENT_SHELF", EAST)
    shelf.box((1.2, 0.02, 0.26), (0, SHELF_TOP - 0.01, -0.04), "wood", bevel=0.003, segments=2)
    height = SHELF_TOP - 0.02 - TOP
    for sx in (-1, 1):
        shelf.box((0.018, height, 0.22), (sx * 0.57, TOP + height / 2, -0.04), "frame", bevel=0.002, hide=("+y", "-y"))
    oscilloscope(shelf)
    supply(shelf)


def bench_tools():
    mat = TOP + 0.003
    bread = model.part("BREADBOARD", EAST)
    x, z = 0.08, 0.18
    bread.box((0.17, 0.009, 0.06), (x, mat + 0.0045, z), "shell", bevel=0.0012, hide=("-y",))
    bread.box((0.164, 0.0004, 0.003), (x, mat + 0.0091, z), "frame")
    for column in range(30):
        for row in (-4, -3, -2, -1, 1, 2, 3, 4):
            bread.box((0.0018, 0.0003, 0.0018), (x - 0.0783 + column * 0.0054, mat + 0.0091, z + row * 0.0056), "black",
                      hide=("-y", "+x", "-x", "+z", "-z"))
    top = mat + 0.009
    for start, end, lift, colour in ((-0.06, -0.02, 0.022, "amber"), (-0.035, 0.03, 0.03, "black"),
                                     (0.01, 0.055, 0.02, "graphite"), (0.04, 0.07, 0.016, "amber")):
        za, zb = z - 0.0168, z + 0.0112
        bread.tube([(x + start, top, za), (x + start, top + lift * 0.7, za), ((2 * x + start + end) / 2, top + lift, z),
                    (x + end, top + lift * 0.7, zb), (x + end, top, zb)], 0.0011, colour, sides=6, steps=5)
    bread.box((0.02, 0.004, 0.0066), (x - 0.002, top + 0.003, z), "black", bevel=0.0006)

    board = model.part("DEV_BOARD", EAST)
    x = -0.1
    board.box((0.07, 0.0016, 0.05), (x, mat + 0.005, z), "pcb", hide=("-y",))
    board.box((0.012, 0.0018, 0.012), (x + 0.004, mat + 0.0066, z), "black", rotate=turn("y", 45))
    board.box((0.0085, 0.0034, 0.0075), (x - 0.0325, mat + 0.0074, z), "metal", bevel=0.0008)
    for sz in (-1, 1):
        board.box((0.056, 0.0055, 0.0045), (x + 0.004, mat + 0.0085, z + sz * 0.0205), "black")
        board.box((0.056, 0.004, 0.0035), (x + 0.004, mat + 0.002, z + sz * 0.0205), "black")
    for i in range(2):
        board.cylinder(0.0022, 0.002, (x + 0.024, mat + 0.0068, z - 0.006 + i * 0.012), "amber", sides=10)
    board.tube([(x - 0.036, mat + 0.0075, z), (x - 0.06, mat + 0.006, z + 0.004), (x - 0.1, mat + 0.003, z - 0.03),
                (x - 0.11, mat + 0.003, z - 0.09), (x - 0.06, TOP + 0.003, z - 0.17)], 0.002, "black", sides=6)

    meter = model.part("MULTIMETER", EAST)
    x, z = 0.42, 0.14
    meter.box((0.08, 0.03, 0.16), (x, TOP + 0.015, z), "amber", bevel=0.007, segments=2)
    meter.box((0.068, 0.006, 0.146), (x, TOP + 0.0295, z), "graphite", bevel=0.002, hide=("-y",))
    face = TOP + 0.0325
    meter.box((0.054, 0.0012, 0.032), (x, face + 0.0004, z - 0.048), "black", hide=("-y",))
    meter.cylinder(0.021, 0.006, (x, face + 0.003, z + 0.008), "frame", sides=28, bevel=0.0012, hide=("-y",))
    meter.box((0.005, 0.0035, 0.036), (x, face + 0.0072, z + 0.008), "shell", bevel=0.001, rotate=turn("y", 35))
    for i, colour in enumerate(("metal", "metal", "metal")):
        meter.ring(0.0055, 0.0035, 0.002, (x - 0.02 + i * 0.02, face + 0.0005, z + 0.056), colour, axis="y", sides=14)

    spool = model.part("SOLDER_SPOOL", EAST)
    x, z = -0.45, 0.12
    for y in (0.002, 0.048):
        spool.cylinder(0.035, 0.004, (x, TOP + y, z), "graphite", sides=28, bevel=0.0008)
    for i in range(7):
        spool.cylinder(0.0265, 0.0058, (x, TOP + 0.0068 + i * 0.006, z), "metal", sides=24, bevel=0.0018)
    spool.ring(0.012, 0.009, 0.002, (x, TOP + 0.0508, z), "black", axis="y", sides=16)


north = model.part("ZONE_NORTH", NORTH)
table(north)
monitor(north)
desk_tools(north)
keyboard(north)
lamp(north)
chair()
bench()
bench_tools()

# The floor, the wall behind each desk, and the STM32 unit from its own file.
model.occluder((4, 0.02, 3.65), (0, -0.01, 0.075))
model.occluder((4, 2.6, 0.02), (0, 1.3, -1.76))
model.occluder((0.02, 2.6, 3.6), (2.01, 1.3, 0.05))
model.occluder((0.08, 0.16, 0.22), (1.5, LAYOUT["STM32_CENTER_Y"], 0))

model.save(
    contract={
        "MONITOR_SCREEN": ((0, SCREEN_Y, -1.2), (*SCREEN_SIZE, 0), 0.001),
        "HARDWARE_BENCH": ((1.5, TOP / 2, 0), (0.7, TOP, 1.6), 0.01),
    },
    ao_distance=0.14,
)
