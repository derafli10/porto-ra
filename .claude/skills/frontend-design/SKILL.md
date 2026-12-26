---
name: frontend-design
description: Design and review rules for this portfolio's 2D UI. Use when creating or changing anything visual, such as layout, typography, color, theming, motion, overlays or catalog views.
---

# Frontend design

`CLAUDE.md` is the authority. Read it and the active phase PRD in `docs/` before designing.

## Before writing UI code

1. Name the theme the view belongs to and check it in both themes.
2. List the CSS custom properties it needs. Add missing tokens before using them.
3. State the layout at mobile and desktop widths, and the reduced-motion behavior.

## Themes

- **Dark Diagnostic Console:** oscilloscope and boot-log references, sharp corners, 1px hairline grids, monochrome with sparing crimson or amber accents, monospace hierarchy.
- **Swiss Editorial:** generous whitespace, warm ivory surface, matte charcoal ink, subtle brass accents, a refined type scale.

## Never

- Purple or cyan neon gradients, heavy glassmorphism, large diffused shadows.
- Emojis as icons, bounce easing, generic marketing copy.
- Hardcoded hex colors, radii or font families in component CSS.

## Check before done

- Keyboard reachable, visible focus, readable contrast.
- `npm run verify` passes.
- When Playwright MCP is available, inspect `localhost:5173` and the browser console.
