# Rafliza Ardiansa, portfolio

A 3D workspace you scroll through, which hands over to a 2D profile. Vite, TypeScript,
Three.js, GSAP and Lenis.

```sh
npm install
npm run dev            # http://localhost:5173, add ?debug=true for the scene inspector
npm run verify         # type check and production build
npm run audit:assets   # sizes, textures, draw calls and mesh names, after a build
```

Set `VITE_SITE_URL=https://your-domain` when building for release. It adds the canonical
address and the sharing image.

## Content

Projects, awards, skills and contact details are in `src/data/portfolio-data.ts`. Unfinished
entries are in `portfolio-drafts.ts` and never reach production. Labels in each language are
in `src/i18n`.

## 3D models

Put `.glb` files in `public/models`. Until then the greybox is shown. PRD 06 expects
`desk-scene.glb`, `server-rack.glb` and `stm32-monitor.glb`.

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

4. Bake the lighting. Lights and cameras in the file are ignored.
5. Compress it, then run the audit:

   ```sh
   npx @gltf-transform/cli optimize in.glb public/models/desk-scene.glb --compress meshopt --texture-compress webp --texture-size 1024 --instance false --join false --flatten false --simplify false
   ```

A model that breaks a rule is refused, and the console says why in development.

## Credits

See `CREDITS.md`.
