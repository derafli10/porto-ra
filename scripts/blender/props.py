"""Props shared by desk_scene.py and blender_assemble_scene.py. Same axes as kit.py."""

# Widths in key units, `None` for a gap of the size that follows. Main block, arrows, number pad.
KEY_ROWS = (
    ([1, None, 1, 1, 1, 1, 1, None, 0.5, 1, 1, 1, 1, None, 0.5, 1, 1, 1, 1], [1, 1, 1], []),
    ([1] * 13 + [2], [1, 1, 1], [1, 1, 1, 1]),
    ([1.5] + [1] * 12 + [1.5], [1, 1, 1], [1, 1, 1]),
    ([1.75] + [1] * 11 + [2.25], [], [1, 1, 1]),
    ([2.25] + [1] * 10 + [2.75], [None, 1, 1], [1, 1, 1]),
    ([1.25, 1.25, 1.25, 6.25, 1.25, 1.25, 1.25, 1.25], [1, 1, 1], [2, 1]),
)


def keyboard(part, base, center_z):
    """`base` is the surface it stands on. 44 cm wide, centred on X."""
    unit = 0.0189
    part.box((0.44, 0.013, 0.14), (0, base + 0.0065, center_z), "graphite", bevel=0.003, segments=2, hide=("-y",))
    deck = base + 0.013

    def key(x, z, width, material, length=1.0):
        part.box((width * unit - 0.0024, 0.0085, length * unit - 0.0024), (x, deck + 0.0045, z), material,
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


def mug(part, x, top, z):
    """`top` is the surface it stands on."""
    part.ring(0.04, 0.0365, 0.093, (x, top + 0.0485, z), "shell", axis="y", sides=32, bevel=0.0012)
    part.cylinder(0.0385, 0.004, (x, top + 0.003, z), "shell", sides=32, hide=("-y",))
    part.cylinder(0.0367, 0.001, (x, top + 0.078, z), "black", sides=32, hide=("-y",))
    part.tube([(x + 0.038, top + 0.077, z), (x + 0.059, top + 0.074, z), (x + 0.0665, top + 0.05, z),
               (x + 0.058, top + 0.028, z), (x + 0.037, top + 0.02, z)], 0.0052, "shell", sides=10)
