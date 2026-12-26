# CLAUDE.md — Portfolio 3D + 2D Engineering & Anti-Slop Rules

## 1. Core Architecture (Non-Negotiable)
- **Source of Truth:** Always read `docs/00-PRD-Core-Arsitektur.md` plus the active phase PRD (`docs/01` to `docs/06`) before editing code.
- **Locked Tech Stack:** Vite + Vanilla TypeScript (`strict: true`), Three.js, Lenis, GSAP (ScrollTrigger). Do NOT add React, Vue, Tailwind CSS, or external UI component libraries unless explicitly approved.
- **Strict Domain Isolation:**
  - `src/scene/` owns all 3D logic (Three.js scene, camera keyframes K0–K8, CanvasTexture, GLSL shaders, lighting).
  - `src/ui/` owns all 2D DOM views (`ProfileOverlay`, `ThemeSwitcher`, Case Studies, Project & Achievement Catalogs, `I18nManager`).
  - **Rule:** Never import `three` inside `src/ui/`. Communication between 3D and 2D must go through typed events/state callbacks defined in `src/core/`.
- **Performance & Memory:**
  - Completely pause the Three.js `requestAnimationFrame` loop when `ProfileOverlay` is active.
  - Every Three.js geometry, material, render target, and `CanvasTexture` must expose and call `.dispose()` on teardown.
  - Target 60 FPS desktop; enforce graceful 2D fallback / reduced-motion support on mobile and low-tier WebGL devices.

## 2. Anti-Slop Visual & Editorial Standards
- **Strictly Forbidden:** Purple/cyan neon gradients, heavy blurry glassmorphism, large diffused drop shadows, emojis used as UI icons, cartoonish bounce easing, and generic AI copy ("passionate engineer", "bridging the gap", "seamless digital realm").
- **Theme A — Dark Diagnostic Console ("Evil" Mode):** Inspired by real oscilloscopes, logic analyzers, and bare-metal boot logs. Razor-sharp corners, 1px hairline technical grids, high-contrast monochrome + surgical crimson/amber signal accents, disciplined monospace hierarchy. Never "gaming RGB".
- **Theme B — Swiss Editorial ("Elegant" Mode):** Inspired by architectural monographs and precision hardware manuals. Generous whitespace, warm ivory surface (`#FAF8F3`), matte charcoal ink (`#1A1A1A`), subtle brass/gold micro-accents, refined typographic scale.
- **Simulated Glitch Transition (S4):** Treat the S4 screen disruption purely as a stylized retro CRT/diagnostic UI animation canvas (`CanvasTexture`) with a clean skip control and smooth DOM handoff.
- **Token Discipline:** Zero hardcoded hex colors, radii, or font families in component CSS. Always reference CSS Custom Properties (`var(--...)`).

## 3. Workflow & Quality Gates
- **Plan First:** Before writing code in any phase, present a brief file plan and key architecture decisions. Keep edits strictly scoped to the current phase—never pre-build future phases.
- **Verification Gate:** Before marking any task complete, run `npm run verify` (`tsc --noEmit && vite build`) and fix every TypeScript error, unused import, or bundle warning.
- **Visual Verification:** When Playwright MCP is available, inspect `localhost:5173`, check browser console for zero WebGL/runtime errors, and verify layout/camera framing before reporting completion.
- **Explicit Contracts:** If a required mesh name (`MONITOR_SCREEN`, `SERVER_RACK`, `STM32_MONITOR`, `HEALTH_OLED_SCREEN`) or data field is missing, log a clear dev-mode warning—never fail silently.