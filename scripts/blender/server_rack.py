"""SERVER_RACK: an open-frame homelab rack against the west wall.

A stand-in with the greybox's units and heights, not the real homelab. Local axes: the
front faces +Z, and the origin is the middle of the rack, 0.9 m up.
"""

import os
import sys

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from kit import Model, move, turn  # noqa: E402

WIDTH, HEIGHT, DEPTH = 0.6, 1.8, 0.5
POST = 0.03
UNIT_DEPTH = 0.36
UNIT_Z = 0.03
FACE = UNIT_Z + UNIT_DEPTH / 2
RACK_UNIT = 0.04445
CENTER = (-1.5, HEIGHT / 2, 0)

model = Model()
rack = model.part("SERVER_RACK", move(*CENTER) @ turn("y", 90))
lights = 0


def level(floor_height):
    return floor_height - HEIGHT / 2


def led(x, y, z=FACE):
    """Its own object, because the site blinks each one and turns them red in S4."""
    global lights
    lights += 1
    rack.box((0.013, 0.009, 0.002), (x, y, z + 0.0005), "black", hide=("-z",))
    light = model.part(f"SERVER_LED_{lights:02}", move(x, y, z + 0.0025), rack)
    light.box((0.009, 0.005, 0.003), (0, 0, 0), "led_blue" if lights % 3 == 0 else "led_green", hide=("-z",))


def port(x, y, size=(0.0175, 0.0145), material="metal"):
    rack.frame((size[0] + 0.004, size[1] + 0.004), size, 0.003, (x, y, FACE + 0.001), material, hide=("-z",))
    rack.quad(size, (x, y, FACE + 0.0004), "black")


def slots(count, size, start, step, z=FACE):
    for i in range(count):
        rack.quad(size, (start[0] + i * step[0], start[1] + i * step[1], z + 0.0004), "black")


def frame():
    x, z = WIDTH / 2 - POST / 2, DEPTH / 2 - POST / 2
    for sx in (-1, 1):
        for sz in (-1, 1):
            rack.box((POST, HEIGHT - 0.02, POST), (sx * x, 0.01, sz * z), "frame", bevel=0.002)
            rack.cylinder(0.019, 0.02, (sx * x, level(0.01), sz * z), "black", sides=14)
        for y in (level(0.045), level(0.93), level(1.77)):
            rack.box((POST * 0.6, POST, DEPTH - POST * 2), (sx * x, y, 0), "frame")
        # Square mounting holes, one per rack unit.
        for i in range(38):
            rack.quad((0.0085, 0.0085), (sx * x, level(0.08) + i * RACK_UNIT, DEPTH / 2 + 0.0004), "black")
    for y in (level(1.785), level(0.035)):
        for sz in (-1, 1):
            rack.box((WIDTH - POST * 2, POST, POST), (0, y, sz * z), "frame", bevel=0.002)
    rack.box((WIDTH - POST * 2, 0.006, DEPTH - POST * 2), (0, level(1.79), 0), "frame")


def tray(bottom):
    """Shelf under a unit, with a folded front lip."""
    rack.box((WIDTH - POST * 2, 0.004, DEPTH - POST), (0, bottom - 0.002, 0), "frame")
    rack.box((WIDTH - POST * 2, 0.016, 0.003), (0, bottom - 0.008, DEPTH / 2 - 0.015), "frame")


def switch(y):
    rack.box((0.5, 0.045, UNIT_DEPTH), (0, y, UNIT_Z), "graphite", bevel=0.002)
    for i in range(8):
        port(-0.222 + i * 0.03, y - 0.002)
    for i in range(6):
        led(0.22 - i * 0.026, y)


def mini_pc(y):
    rack.box((0.34, 0.056, UNIT_DEPTH), (0, y + 0.002, UNIT_Z), "shell", bevel=0.005, segments=2)
    rack.box((0.322, 0.04, 0.003), (0, y + 0.002, FACE), "graphite", bevel=0.001, hide=("-z",))
    front = FACE + 0.0018
    slots(12, (0.0024, 0.022), (-0.045, y + 0.002), (0.0062, 0), front)
    for i in range(2):
        rack.frame((0.0165, 0.0085), (0.0135, 0.0055), 0.002, (-0.1 + i * 0.022, y + 0.002, front), "metal", hide=("-z",))
    rack.ring(0.0075, 0.0058, 0.002, (-0.137, y + 0.002, front), "metal", sides=18)
    for x in (0.14, 0.12):
        led(x, y + 0.002, front)
    for sx in (-1, 1):
        rack.box((0.03, 0.006, 0.26), (sx * 0.12, y - 0.028, UNIT_Z), "black")


def boards(y):
    """Four single-board computers side by side on standoffs."""
    bottom = y - 0.025
    for i in range(4):
        x = -0.18 + i * 0.12
        board_y = bottom + 0.012
        rack.box((0.092, 0.0018, 0.066), (x, board_y, FACE - 0.045), "pcb")
        for sx in (-1, 1):
            for sz in (-1, 1):
                rack.cylinder(0.0026, 0.012, (x + sx * 0.041, bottom + 0.006, FACE - 0.045 + sz * 0.028), "gold", sides=8)
        rack.box((0.018, 0.0022, 0.018), (x - 0.008, board_y + 0.002, FACE - 0.05), "black")
        # A finned cooler on the processor.
        rack.box((0.024, 0.003, 0.024), (x - 0.008, board_y + 0.0045, FACE - 0.05), "metal")
        for fin in range(6):
            rack.box((0.0014, 0.009, 0.024), (x - 0.0185 + fin * 0.0042, board_y + 0.0105, FACE - 0.05), "metal")
        for dx, width, height in ((0.024, 0.0165, 0.0145), (0.0045, 0.0145, 0.0155), (-0.0135, 0.0145, 0.0155)):
            at = (x + dx + 0.006, board_y + height / 2, FACE - 0.021)
            rack.box((width, height, 0.02), at, "metal", hide=("-y",))
            rack.quad((width - 0.003, height - 0.004), (at[0], at[1], FACE - 0.0106), "black")
        rack.box((0.05, 0.007, 0.005), (x, board_y + 0.004, FACE - 0.074), "black")
        led(x - 0.034, board_y + 0.004, FACE - 0.0125)


def storage(y):
    rack.box((0.44, 0.236, UNIT_DEPTH), (0, y, UNIT_Z), "graphite", bevel=0.004, segments=2)
    for i in range(4):
        x = -0.153 + i * 0.102
        rack.box((0.094, 0.172, 0.006), (x, y - 0.02, FACE + 0.002), "shell", bevel=0.0015, hide=("-z",))
        front = FACE + 0.0052
        slots(9, (0.062, 0.0032), (x, y - 0.083), (0, 0.0085), front)
        rack.box((0.05, 0.012, 0.007), (x, y + 0.036, front + 0.0025), "graphite", bevel=0.0015, hide=("-z",))
        rack.quad((0.007, 0.007), (x + 0.036, y + 0.053, front), "frame")
    for x in (0.18, 0.16):
        led(x, y + 0.093)


def ups(y):
    rack.box((0.5, 0.196, UNIT_DEPTH), (0, y, UNIT_Z), "graphite", bevel=0.006, segments=2)
    rack.frame((0.11, 0.062), (0.096, 0.048), 0.004, (-0.14, y + 0.03, FACE + 0.001), "black", bevel=0.001, hide=("-z",))
    rack.quad((0.096, 0.048), (-0.14, y + 0.03, FACE + 0.0006), "black")
    rack.ring(0.0135, 0.0105, 0.004, (-0.05, y + 0.03, FACE + 0.001), "amber", sides=22, bevel=0.0008)
    rack.cylinder(0.0098, 0.004, (-0.05, y + 0.03, FACE + 0.0006), "frame", axis="z", sides=20, hide=("-z",))
    slots(14, (0.17, 0.0036), (0.13, y - 0.062), (0, 0.0095))


def cables(switch_y):
    """Patch leads from the switch, down the left side to the back of each unit."""
    colours = ("shell", "amber", "shell", "graphite")
    # The shelf each one runs along: both mini PCs, then the boards.
    ends = (level(1.33), level(1.17), level(1.025), level(1.025))
    for i, (colour, end) in enumerate(zip(colours, ends)):
        x = -0.222 + i * 0.03
        y = switch_y - 0.002
        rack.box((0.0115, 0.0095, 0.02), (x, y, FACE + 0.009), colour, bevel=0.0012)
        lane = -0.2475 + i * 0.0062
        out = FACE + 0.036 + i * 0.004
        floor = end + 0.003
        behind_unit = ((lane + 0.03, floor, -0.175), (lane + 0.12, floor, -0.19))
        over_the_edge = ((lane + 0.02, floor, -0.19), (lane + 0.03, floor - 0.012, -0.242),
                         (lane + 0.032, floor - 0.1, -0.246), (lane + 0.032, floor - 0.3, -0.246))
        rack.tube([
            (x, y, FACE + 0.018), (x, y - 0.008, out), ((x + lane) / 2, y - 0.045 - i * 0.004, out + 0.006),
            (lane, y - 0.105 - i * 0.006, out), (lane, (y + end) / 2, FACE + 0.034), (lane, end + 0.045, FACE + 0.032),
            (lane, floor + 0.012, FACE + 0.012), (lane, floor, FACE - 0.06), (lane, floor, -0.08),
            *(behind_unit if i < 2 else over_the_edge),
        ], 0.0027, colour, sides=8, steps=7)


frame()
UNITS = ((switch, 1.52, 0.045), (mini_pc, 1.36, 0.06), (mini_pc, 1.2, 0.06), (boards, 1.05, 0.05),
         (storage, 0.72, 0.24), (ups, 0.24, 0.2))
for build, height, size in UNITS:
    tray(level(height) - size / 2)
    build(level(height))
cables(level(1.52))

# The floor below and the wall behind.
model.occluder((1.5, 0.02, 1.6), (-1.3, -0.01, 0))
model.occluder((0.02, 2.4, 1.6), (-2.01, 1.2, 0))

model.save(contract={"SERVER_RACK": (CENTER, None, 0.03), "SERVER_LED_01": ((-1.287, 1.52, -0.22), None, 0.02)},
           ao_distance=0.16, ao_floor=0.5)
