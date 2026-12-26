"""STM32_MONITOR: the Smart Health & Workspace Monitor on the hardware bench.

A stand-in with the greybox's size and layout, not the real board. Local axes: the front
faces +Z and the origin is the middle of the case.
"""

import os
import sys

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from kit import LAYOUT, Model, move, turn  # noqa: E402

WIDTH, HEIGHT, DEPTH = 0.22, 0.16, 0.08
FRONT = DEPTH / 2
CENTER = (1.5, LAYOUT["STM32_CENTER_Y"], 0)
# The bench faces the chair, so its front looks along -X.
PLACE = move(*CENTER) @ turn("y", -90)

PANEL_SIZE = (0.206, 0.146)
OLED_SIZE = (0.08, 0.05)
OLED = (-0.035, 0.02)
WINDOW_SIZE = (0.058, 0.064)
WINDOW = (0.058, 0.014)
BOARD_Z = 0.024

model = Model()
unit = model.part("STM32_MONITOR", PLACE)


def case():
    unit.box((WIDTH, HEIGHT, 0.046), (0, 0, -0.017), "shell", bevel=0.005, segments=2, hide=("+z",))
    # The dark line between the halves.
    unit.box((WIDTH - 0.006, HEIGHT - 0.006, 0.012), (0, 0, 0.008), "black", hide=("+z", "-z"))
    unit.frame((WIDTH, HEIGHT), PANEL_SIZE, 0.0285, (0, 0, 0.02625), "shell", bevel=0.003, segments=2,
               hide=("-z",))
    # Sits a little below the surround.
    unit.frame(PANEL_SIZE, WINDOW_SIZE, 0.016, (0, 0, FRONT - 0.008), "graphite", hole_center=WINDOW,
               hide=("-z",))
    for x in (-1, 1):
        for y in (-1, 1):
            at = (x * (PANEL_SIZE[0] / 2 - 0.009), y * (PANEL_SIZE[1] / 2 - 0.009))
            unit.cylinder(0.0036, 0.0016, (*at, FRONT + 0.0004), "metal", axis="z", sides=14, bevel=0.0005)
            unit.box((0.0044, 0.0009, 0.0004), (*at, FRONT + 0.0013), "black", rotate=turn("z", 35 * x * y))
            unit.cylinder(0.008, 0.005, (x * 0.09, -HEIGHT / 2 - 0.0005, y * 0.024 - 0.004), "black", sides=12)


def oled():
    x, y = OLED
    unit.frame((0.092, 0.062), OLED_SIZE, 0.006, (x, y, FRONT + 0.002), "black", bevel=0.0012)
    screen = model.part("HEALTH_OLED_SCREEN", parent=unit)
    screen.quad(OLED_SIZE, (x, y, FRONT + 0.003), "oled")


def board():
    """What shows through the window: a processor, its crystal, passives and a debug header."""
    x, y = WINDOW
    face = BOARD_Z + 0.0008
    unit.box((0.07, 0.076, 0.0016), (x, y, BOARD_Z), "pcb", hide=("-z",))

    chip = (x - 0.004, y + 0.004)
    unit.box((0.0185, 0.0185, 0.0024), (*chip, face + 0.0015), "black", bevel=0.0004)
    unit.cylinder(0.0009, 0.0002, (chip[0] - 0.0068, chip[1] + 0.0068, face + 0.0028), "metal", axis="z", sides=10)
    for i in range(12):
        along = (i - 5.5) * 0.00135
        for side in (-1, 1):
            unit.box((0.0006, 0.003, 0.0007), (chip[0] + along, chip[1] + side * 0.0106, face + 0.0004), "metal")
            unit.box((0.003, 0.0006, 0.0007), (chip[0] + side * 0.0106, chip[1] + along, face + 0.0004), "metal")

    unit.box((0.0042, 0.0095, 0.0028), (x + 0.0165, y + 0.012, face + 0.0014), "metal", bevel=0.0009, segments=2)
    for i in range(5):
        for j in range(2):
            pin = (x - 0.0145 + i * 0.0036, y - 0.0215 - j * 0.0036)
            unit.box((0.0032, 0.0032, 0.0022), (*pin, face + 0.0011), "black")
            unit.box((0.0009, 0.0009, 0.0075), (*pin, face + 0.0045), "gold")

    passives = [
        (-0.021, 0.021), (-0.021, 0.016), (-0.021, 0.011), (-0.008, 0.0235), (-0.002, 0.0235),
        (0.005, 0.0235), (0.0165, 0.001), (0.0165, -0.004), (0.0165, -0.009), (0.009, -0.0135),
        (0.003, -0.0135), (-0.021, -0.004), (-0.021, -0.009),
    ]
    for i, (px, py) in enumerate(passives):
        upright = abs(py) > 0.012 and i not in (0, 1)
        size, end = ((0.0016, 0.003), (0.0016, 0.0008)) if upright else ((0.003, 0.0016), (0.0008, 0.0016))
        at = (x + px, y + py)
        unit.box((*size, 0.0013), (*at, face + 0.0007), "black" if i % 3 else "gold")
        for side in (-1, 1):
            shift = (0, side * 0.0015) if upright else (side * 0.0015, 0)
            unit.box((*end, 0.0014), (at[0] + shift[0], at[1] + shift[1], face + 0.0007), "metal")

    # Bare copper runs, wide enough to survive at screen size.
    for i in range(4):
        run = 0.0052 + i * 0.0018
        unit.box((0.007, 0.0005, 0.0002), (x - 0.0195, y + run, face + 0.0001), "gold")
        unit.box((0.0005, 0.008, 0.0002), (x - 0.0095 + i * 0.0036, y - 0.0145, face + 0.0001), "gold")
    for corner in (-1, 1):
        unit.ring(0.0026, 0.0014, 0.0004, (x + 0.0225, y + corner * 0.0255, face + 0.0002), "gold", sides=14)


def controls():
    for i in range(3):
        at = (-0.065 + i * 0.03, -0.042)
        unit.ring(0.0092, 0.0078, 0.0024, (*at, FRONT + 0.0006), "black", sides=20, bevel=0.0004)
        unit.cylinder(0.0074, 0.005, (*at, FRONT + 0.0018), "amber" if i == 2 else "shell", axis="z",
                      sides=20, bevel=0.0012, hide=("-z",))
    # Air intake for the CO2 and temperature sensors.
    for i in range(6):
        unit.box((0.0022, 0.02, 0.0012), (0.0163 + i * 0.0045, -0.042, FRONT), "black")
    # Pulse sensor: a cradle for a fingertip, with its light and detector side by side.
    unit.ring(0.0145, 0.0105, 0.006, (0.068, -0.046, FRONT + 0.002), "metal", sides=28, bevel=0.0014)
    unit.cylinder(0.0108, 0.002, (0.068, -0.046, FRONT + 0.0004), "black", axis="z", sides=24)
    unit.cylinder(0.0019, 0.001, (0.065, -0.046, FRONT + 0.0018), "pcb", axis="z", sides=12)
    unit.box((0.0034, 0.0034, 0.001), (0.0712, -0.046, FRONT + 0.0018), "gold")


def power():
    """USB-C on the side, with a cable that runs along the shelf behind the case."""
    side = WIDTH / 2
    unit.box((0.004, 0.0045, 0.0105), (side - 0.0005, -0.05, -0.016), "metal", bevel=0.0012)
    unit.box((0.017, 0.0065, 0.0125), (side + 0.0095, -0.05, -0.016), "black", bevel=0.0016)
    unit.tube([
        (side + 0.016, -0.05, -0.016), (side + 0.028, -0.052, -0.018), (side + 0.036, -0.068, -0.036),
        (side + 0.026, -0.0777, -0.062), (side - 0.005, -0.0777, -0.074), (side - 0.05, -0.0777, -0.076),
    ], 0.0021, "black")


case()
oled()
board()
controls()
power()

# The shelf it stands on and its neighbours, so the case has a contact shadow.
x, y, z = CENTER
model.occluder((0.26, 0.02, 1.2), (x + 0.04, y - HEIGHT / 2 - 0.013, z))

model.save(
    contract={
        "STM32_MONITOR": (CENTER, None, 0.04),
        "HEALTH_OLED_SCREEN": ((x - FRONT - 0.003, y + OLED[1], z + OLED[0]), (0, OLED_SIZE[1], OLED_SIZE[0]), 0.004),
    },
    ao_distance=0.04,
)
