# Rafliza Ardiansa, portfolio

A 3D workspace you scroll through, which hands over to a 2D profile. Vite, TypeScript,
Three.js, GSAP and Lenis.

```sh
npm install
npm run dev            # http://localhost:5173, add ?debug=true for the scene inspector
npm run verify         # type check and production build
npm run models         # rebuild the 3D models, needs Blender 5.3
npm run audit:assets   # sizes, textures, draw calls and mesh names, after a build
```

Set `VITE_SITE_URL=https://your-domain` when building for release. It adds the canonical
address and the sharing image.

## Content

Projects, awards, skills and contact details are in `src/data/portfolio-data.ts`. Unfinished
entries are in `portfolio-drafts.ts` and never reach production. Labels in each language are
in `src/i18n`.

## 3D models

The three files in `public/models` are built by the scripts in `scripts/blender`. The rack
and the STM32 unit are stand-ins until the real homelab and KiCad board are modelled. If a
file is missing, its part of the room falls back to the greybox.

```sh
npm run models                    # all three
npm run models -- stm32 --draft   # one of stm32, rack, desk, with quick grainy shadows
npm run models -- --blend         # also saves editable .blend files next to the scripts
```

Set `BLENDER` to the program's full path if it is not found. Colours are at the top of
`kit.py`. Desk and screen heights come from `src/scene/layout.ts`. The command overwrites
`public/models`, so once you edit a model by hand, leave it out of the build.

### Workspace scene in progress

A more detailed room, put together from `blender/raw_assets` and Poly Haven. Nothing on the
site uses it yet.

```sh
python scripts/fetch_polyhaven_assets.py
blender --background --factory-startup --python scripts/blender_assemble_scene.py -- --previews
blender --background blender/workspace_wip.blend --python scripts/blender_audit_prep.py
```

The build starts from nothing and overwrites `blender/workspace_wip.blend`, so save hand
edits under another name.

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

4. Bake contact shadows into the base colour, not the light itself: the room keeps its own
   lights, and the red alert has to tint everything. Lights and cameras are ignored.
5. Export as glTF Binary from Blender with Meshopt compression on, extension
   `EXT_meshopt_compression`, and images as WebP. Then run the audit.

A model that breaks a rule is refused, and the console says why in development.

## Credits

See `CREDITS.md`.
