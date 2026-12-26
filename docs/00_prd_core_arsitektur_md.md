# 00 — Core Architecture & System Guardrails

* **Proyek:** Portofolio 3D Interaktif — Rafliza Ardiansa (Software & Hardware Engineer, Sarjana Terapan Teknik Komputer IPB University)
* **Peran Dokumen:** Jangkar konteks ringan (`< 1.200` token) untuk disertakan di setiap sesi *vibe coding* (Fase 1–7).

---

## 1. Konsep & Batasan Arsitektur Utama

1. **Alur Pengalaman:** Satu halaman portofolio *scroll-driven* (360° kamera *yaw + dolly* dari kursi kerja: Monitor OS Virtual → Homelab Server → Dinding Belakang → Meja Hardware STM32 → Monitor Diretas / *Kernel Panic* → *Dynamic Frustum Handoff* ke Overlay HTML/CSS 2D).
2. **Pemisahan Tanggung Jawab (WebGL vs. DOM):**
   * **3D WebGL (Three.js):** Hanya untuk ruangan kerja 3D, dua layar virtual (`CanvasTexture`), dan efek shader pada foto profil *Hero*.
   * **2D HTML/CSS (`ProfileOverlay`):** Seluruh konten profil, *Case Study Modal*, **Katalog Project (dengan link redirect Live Prototype)**, dan **Katalog Prestasi** wajib dibangun **100% 2D HTML/CSS semantik** (tanpa objek/kanvas 3D tambahan).
3. **Arah Tombol *Skip*:** Tombol *"Skip Animation"* melompat langsung ke `PROFILE_ELEGANT` (meminimalkan friksi rekruter), sementara tombol *Switch Theme* (`Evil ⇄ Elegant`) tetap aktif di *sticky header*.

---

## 2. Tech Stack & Struktur Direktori

* **Build & Bahasa:** Vite + Vanilla TypeScript (tanpa React/Next.js agar siklus hidup WebGL & GSAP tidak bentrok dengan Virtual DOM).
* **3D & Animasi:** `three`, `gsap` (`ScrollTrigger`), `lenis` (*smooth scroll*), GLSL custom shaders.
* **Dev Tools:** `lil-gui` & `stats.js` (hanya dimuat jika URL memiliki query `?debug=true`).

```text
portfolio-3d/
  index.html
  vite.config.ts
  public/
    models/     (desk-scene.glb, server-rack.glb, stm32-monitor.glb)
    textures/   (baked-lightmaps.ktx2, profile-portrait.webp)
    cv/         (Rafliza_Ardiansa_CV.pdf)
    audio/      (lazy-loaded: ambient.ogg, glitch.ogg, chime.ogg)
  src/
    main.ts
    config/     (scenes.ts, camera-keyframes.ts, theme-tokens.ts)
    data/       (portfolio-data.ts)
    i18n/       (I18nManager.ts, en.json, id.json, zh.json)
    core/       (AssetLoader.ts, SceneManager.ts, Quality.ts)
    camera/     (CameraRig.ts)
    scroll/     (ScrollController.ts)
    screen/     (DesktopCanvas.ts, OledHealthCanvas.ts, HackSequence.ts)
    profile/    (ProfileOverlay.ts, ThemeSwitcher.ts, CaseStudyModal.ts, ProjectCatalog.ts, AchievementsCatalog.ts)
    fx/         (CorruptPhotoCanvas.ts, glitch.vert, glitch.frag)
    ui/         (Hud.ts, Preloader.ts, HotspotManager.ts)
    debug/      (DebugPanel.ts)
    styles/     (base.css, evil.css, elegant.css)
```

---

## 3. Global State Machine & Lapisan Z-Index

### State Machine Aplikasi
```text
LOADING ──▶ INTRO (S0) ──▶ EXPLORE (S1–S3) ──▶ HACK (S4) ──▶ PROFILE_EVIL ⇄ PROFILE_ELEGANT
   │             │               │                 │                               ▲
   └─────────────┴───────────────┴─────────────────┴─────── [Skip Button] ─────────┘
```
* *Transisi Mundur:* Saat `ProfileOverlay` berada di `scrollTop === 0` dan pengguna *scroll* ke atas, transisi *handoff* dibalik mulus kembali ke `HACK (S4)` → `EXPLORE`.

### Hierarki Lapisan (`z-index`)
1. `z-index: 1` — Kanvas WebGL utama (`position: fixed; inset: 0`).
2. `z-index: 10` — HUD mengambang (indikator progres *scroll*, pengubah bahasa `EN | ID | 中文`, tombol *Skip*, *callout hotspot* 2D).
3. `z-index: 20` — `ProfileOverlay` (kontainer HTML/CSS penuh dengan *scroll* vertikal internal).
4. `z-index: 30` — `CaseStudyModal` / Drawer studi kasus proyek.
5. `z-index: 40` — `Preloader` & layar transisi *glitch wipe*.

---

## 4. Anggaran Performa & Guardrails Kualitas

| Parameter | Batas / Standar Wajib |
| :--- | :--- |
| **Initial Critical Load** | **< 4,5 MB** (JS bundle + `.glb` terkompresi Draco/Meshopt + tekstur KTX2 ≤ 1K). Audio & aset sekunder wajib *lazy-load*. |
| **Target FPS & Pixel Ratio** | 60 FPS desktop (`dpr ≤ 2`), ≥ 30 FPS mobile (`dpr ≤ 1.5`). Turun otomatis ke tier *Low* jika FPS 2 detik pertama < 35. |
| **Efisiensi Render Loop** | Hentikan `requestAnimationFrame` WebGL saat `document.hidden === true` dan saat `ProfileOverlay` menutup 100% layar. |
| **Aksesibilitas & Keamanan** | Kedipan visual `< 3 Hz`; dukung `prefers-reduced-motion: reduce` (lewati rotasi 3D otomatis); navigasi keyboard penuh (`Tab`, `Enter`, `Space`, `Escape`). |
| **Multi-Bahasa (`i18n`)** | **English (default)**, **Indonesia**, **Mandarin (`zh-CN`)**. Gunakan *system CJK font fallback* (dilarang membundel file font Mandarin lokal). |