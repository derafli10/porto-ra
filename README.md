# Rafliza Ardiansa, portfolio

A 3D workspace you scroll through, which hands over to a 2D profile. Vite, TypeScript,
Three.js, GSAP and Lenis.

```sh
npm install
npm run dev            # http://localhost:5173, add ?debug=true for the scene inspector
npm run verify         # type check and production build
npm run models         # bake the 3D models again, needs Blender 5.3
npm run audit:assets   # sizes, textures, draw calls and mesh names, after a build
```

Set `VITE_SITE_URL=https://your-domain` when building for release. It adds the canonical
address and the sharing image.

## Content

Projects, awards, skills and contact details are in `src/data/portfolio-data.ts`. Unfinished
entries are in `portfolio-drafts.ts` and never reach production. Labels in each language are
in `src/i18n`.

## 3D models

The four files in `public/models` are baked from `blender/workspace_wip.blend`. If one is
missing, its part of the room falls back to the greybox, or for `room-dressing.glb` stays bare.

```sh
npm run models                    # bake and export all four, about two minutes
npm run models -- stm32           # one of stm32, rack, desk, dressing
npm run models -- --draft --out=folder   # quick grainy shadows, away from the site's files
```

Each group of parts carries two images: its colours, and the light Blender worked out for it.
The light image keeps the lamp, the room and the monitor in separate channels, so the site can
still turn the room red. `src/scene/lighting.ts` sets the three colours,
`scripts/blender/lighting.py` places the lights. Something moved in Blender changes the light
around it, so bake all four again. The `desk` model also writes `public/env/workspace.hdr`, the
picture of the room that metal reflects.

The `.blend` file is only read, so changes made in Blender are exported too. Set `BLENDER` to
the program's full path if it is not found. Image sizes, brightness and triangle limits are at
the top of `scripts/blender_export_site.py`.

The rack and the STM32 unit are stand-ins until the real homelab and KiCad board are modelled.

### Building the scene

Git does not store the `.blend` file or `blender/raw_assets`. With those assets in place:

```sh
python scripts/fetch_polyhaven_assets.py
blender --background --factory-startup --python scripts/blender_assemble_scene.py
blender --background --factory-startup --python scripts/blender_set_dressing.py -- --previews
blender --background blender/workspace_wip.blend --python scripts/blender_audit_prep.py
```

The first Blender step starts from nothing and overwrites `blender/workspace_wip.blend`, so
save hand edits under another name.

The second adds the door, wall panel, shelves, cables, bench tools and the computer. It replaces only what
it made itself, so it can run again after hand edits. It refuses to save if something new
cuts into the scene, floats, or covers the monitor, rack, STM32 unit or window anywhere along
the scroll. The camera path in it is a copy of `src/scene/cameraKeyframes.ts`: change both.

### By hand

To model or export by hand:

1. Work in metres, at the real position in the room. Apply scale before exporting. In
   Blender's axes the monitor is at X 0, Y 1.2, Z 1.25.
2. Each top-level object replaces the greybox part with the same name: `ROOM`,
   `ZONE_NORTH`, `ZONE_WEST`, `ZONE_SOUTH`, `ZONE_EAST`, or a smaller part such as
   `SERVER_RACK` or `STM32_MONITOR`. Anything not replaced stays as greybox.
3. A replacement needs the same named objects inside it:

   | Name | Rule |
   | :--- | :--- |
   | `MONITOR_SCREEN` | Flat, one material, 60 x 34 cm, within 2 cm |
   | `HEALTH_OLED_SCREEN` | Flat, one material, 8 x 5 cm, within 2 cm |
   | `SERVER_RACK`, `STM32_MONITOR` | Centre within 10 cm |
   | `SERVER_LED_01`, `_02`, ... | At least one, with a standard material |

4. Leave light out of the base colour, because the red alert has to tint everything. A model
   without a light image is lit by the site's own lights. To bring one, put it in the emission
   slot, name it `light_...` and store it as `scripts/blender_export_site.py` does. Lights and
   cameras are ignored.
5. Export as glTF Binary from Blender with Meshopt compression on, extension
   `EXT_meshopt_compression`, and images as WebP. Then run the audit.

A model that breaks a rule is refused, and the console says why in development.

## Credits

See `CREDITS.md`.
