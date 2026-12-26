# 03 — 2D Profile Overlay, Dual-Theme Tokens & Corrupt Portrait Shader

* **Cakupan Fase:** Fase 4 (Kerangka `ProfileOverlay`) & Fase 5 (`CorruptPhotoCanvas`, `ThemeSwitcher`, `evil.css`, `elegant.css`).
* **Modul Terkait:** `src/profile/ProfileOverlay.ts`, `src/profile/ThemeSwitcher.ts`, `src/fx/CorruptPhotoCanvas.ts`, `src/fx/glitch.vert`, `src/fx/glitch.frag`, `src/styles/base.css`, `src/styles/evil.css`, `src/styles/elegant.css`.

---

## 1. Struktur Vertikal `ProfileOverlay` (100% 2D HTML/CSS)

`ProfileOverlay` berada pada `z-index: 20` dengan *scroll* vertikal internal. Seluruh konten kecuali kanvas shader foto *Hero* wajib menggunakan HTML5 semantik murni.

1. **Sticky Header:**
   * Kiri: Identitas/Logo (`RAFLIZA.DEV`).
   * Kanan: Pengubah bahasa (`EN | ID | 中文`), tombol *Switch Theme* (`Evil ⇄ Elegant`), dan tombol permanen **Download CV (PDF)** (`/cv/Rafliza_Ardiansa_CV.pdf`).
2. **Hero Section:**
   * Potret profil (`CorruptPhotoCanvas`), nama lengkap (**Rafliza Ardiansa**), *positioning* (**Software & Hardware Engineer · Applied Computer Engineering, IPB University**), *badge* ketersediaan, dan ringkasan dua kepribadian (terminal misterius saat *Evil*, profesional hangat saat *Elegant*).
3. **Dual-Domain Skills Matrix (Tanpa Progress Bar):**
   * *Embedded & Hardware:* STM32, ESP32, KiCad Schematic & PCB, FreeRTOS, I2C, SPI, UART, CAN Bus.
   * *Software & Systems:* TypeScript, C/C++, Python, Embedded Linux, Docker, REST/MQTT, Three.js.
   * *Lab & Instrumentation:* Oscilloscope, Logic Analyzer, Digital Multimeter, SMD Rework.
4. **Slot Katalog (Detail di Dokumen `04`):** *Featured Case Studies* → *Filterable Project Catalog* → *Education & Achievements Catalog*.
5. **Contact & Footer:** Tautan Email, GitHub, dan LinkedIn dengan *focus ring* keyboard yang jelas, serta catatan atribusi lisensi aset 3D.

---

## 2. Design Token Dua Tema (`data-theme`)

Seluruh warna, tipografi, dan gaya komponen dikendalikan melalui CSS Custom Properties pada atribut `data-theme="evil"` atau `data-theme="elegant"`.

| Token CSS | Tema Evil (`evil.css`) | Tema Elegan (`elegant.css`) |
| :--- | :--- | :--- |
| `--bg-primary` | `#0A0A0A` (Obsidian Black) | `#FAF8F3` (Warm Ivory) |
| `--bg-surface` | `#140000` (Deep Crimson Tint) | `#FFFFFF` (Pure White) |
| `--accent-primary` | `#B3001B` / `#FF1E2D` (Debugger Crimson) | `#C9A24B` (Brushed Gold) |
| `--text-primary` | `#F2E9E9` | `#1A1A1A` |
| `--text-secondary` | `#A08A8A` | `#5B564A` |
| `--border-color` | `rgba(255, 30, 45, 0.35)` | `rgba(201, 162, 75, 0.45)` |
| `--font-display` | `JetBrains Mono` (Monospace tegas) | `Playfair Display` (Editorial Serif) |
| `--font-body` | `JetBrains Mono`, `Inter` | `Inter`, *system CJK fallback* |
| **Gaya Komponen** | Sudut tajam (`0–2px`), border neon `1px`, *scanline* halus | Sudut halus (`8–12px`), bayangan lembut, garis emas tipis |

* **Standar Kontras:** Wajib lolos **WCAG AA**. Pada tema *Evil*, teks isi menggunakan `#F2E9E9` (bukan merah gelap di atas hitam); warna merah hanya untuk aksen, border, dan judul besar.

---

## 3. Shader Foto Profil (`CorruptPhotoCanvas.ts`)

Satu-satunya elemen WebGL di dalam `ProfileOverlay`. Memuat foto asli (`/textures/profile-portrait.webp`, sisi panjang 1600 px) dengan fallback CSS murni jika WebGL tidak tersedia.

* **Uniform Utama:** `uIntensity` (`0.0` hingga `1.0`), `uTime`, dan `uMouse`.
* **Efek saat `uIntensity > 0` (Tema Evil):**
  * *RGB channel split* & *chromatic aberration*.
  * *Horizontal block displacement* (strip foto bergeser acak).
  * *Scanline*, *noise* statis, dan posterisasi warna ke arah merah-hitam.
  * *Glitch burst* periodik (dibatasi **< 3 Hz** untuk keamanan fotosensitif) + distorsi halus saat kursor mendekat.
* **Efek saat `uIntensity === 0` (Tema Elegan):** Merender potret asli secara tajam dengan bingkai emas tipis.

---

## 4. Koreografi `ThemeSwitcher.ts` & Perilaku *Skip*

* **Aksesibilitas Tombol:** Menggunakan atribut `role="switch"` dan `aria-checked`, dapat dioperasikan dengan `Enter` / `Space`, serta menyimpan status tema aktif di `sessionStorage`.
* **Urutan Transisi (`evil` → `elegant`, total ~1.5 detik):**
  1. `0.0s` — Klik tombol, *ripple* aktif.
  2. `0.0s – 0.35s` — *Glitch burst* (`uIntensity` naik ke `1.0`).
  3. `0.35s – 0.75s` — *Horizontal scan wipe* menyapu layar; di titik tengah, atribut `data-theme` berganti ke `elegant`.
  4. `0.75s – 1.30s` — `uIntensity` turun mulus dari `1.0` → `0.0` disertai lencana singkat `ACCESS RESTORED`.
  5. `1.30s – 1.50s` — Elemen konten elegan masuk secara berurutan (*stagger fade-in*).
* **Reverse (`elegant` → `evil`):** Menggunakan pola kebalikan dengan *glitch* sedikit lebih cepat.
* **Reduced Motion:** Jika `prefers-reduced-motion: reduce` aktif, ganti seluruh animasi *wipe/glitch* dengan *cross-fade* instan `200 ms`.
* **Tombol Skip:** Event `portfolio:skip-to-elegant` langsung menyetel `data-theme="elegant"` dan `uIntensity = 0.0` tanpa memutar animasi *evil*.