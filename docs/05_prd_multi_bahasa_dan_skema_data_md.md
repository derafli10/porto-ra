# 05 — Tri-Lingual Architecture (`i18n`), Data Schema & Dual-Persona Copy

* **Cakupan Fase:** Fase 5 (`portfolio-data.ts`) & Fase 6 (`I18nManager`, `en.json`, `id.json`, `zh.json`).
* **Modul Terkait:** `src/i18n/I18nManager.ts`, `src/i18n/en.json`, `src/i18n/id.json`, `src/i18n/zh.json`, `src/data/portfolio-data.ts`.

---

## 1. Arsitektur Multi-Bahasa (`I18nManager.ts`)

Mendukung tiga bahasa dengan **English (`en`)** sebagai *default*:
* `en` — English (Default)
* `id` — Bahasa Indonesia
* `zh` — Simplified Chinese (`zh-CN` / 简体中文)

### Mekanisme Kerja
* **Pengubah Bahasa (`EN | ID | 中文`):** Tersedia di dua lokasi sinkron—**3D HUD** (`z-index: 10`) dan **Sticky Header `ProfileOverlay`** (`z-index: 20`).
* **Persistensi:** Simpan pilihan bahasa di `localStorage` dengan kunci `portfolio_lang`. Jika belum ada, gunakan `en`.
* **Pembaruan Reaktif:** Mengubah bahasa wajib langsung memperbarui:
  1. Seluruh teks elemen DOM yang memiliki atribut `data-i18n`.
  2. Atribut `<html lang="en | id | zh-CN">`.
  3. Konten dinamis pada `HotspotManager`, `CaseStudyModal`, `ProjectCatalog`, `AchievementsCatalog`, serta label tertentu pada `DesktopCanvas`.

---

## 2. Strategi Font CJK Ringan (Zero-Bloat)

File font Mandarin utuh berukuran 5–15 MB dan akan melanggar anggaran performa `< 4,5 MB`. Terapkan aturan wajib berikut:
* **Dilarang** menyimpan atau membundel file `.woff2`/`.ttf` Mandarin lokal di dalam folder `public/fonts/`.
* Gunakan *system CJK font stack* di CSS saat `:lang(zh-CN)` aktif:
  ```css
  :root:lang(zh-CN) {
    --font-display: "Noto Serif SC", "Songti SC", "STSong", serif;
    --font-body: "Noto Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
  }
  ```
* Jika menggunakan Google Fonts untuk `Noto Sans SC`, muat secara *lazy* atau andalkan *unicode-range subsetting* bawaan browser.

---

## 3. Kontrak Skema Data (`src/data/portfolio-data.ts`)

Seluruh proyek (termasuk tautan *redirect* **Live Prototype**) dan prestasi dikelola terpusat dalam satu file TypeScript bertipe ketat agar mudah diperbarui tanpa menyentuh kode UI.

```typescript
export type LangCode = 'en' | 'id' | 'zh';
export type LocalizedText = Record<LangCode, string>;
export type ProjectCategory = 'embedded-hardware' | 'software-fullstack' | 'iot-homelab';

export interface FeaturedProject {
  id: string;
  year: string;
  category: ProjectCategory;
  title: LocalizedText;
  tagline: LocalizedText;
  stack: string[];
  repoUrl: string;
  prototypeUrl?: string; // Redirect langsung ke Live Prototype / Demo
  caseStudy: {
    problem: LocalizedText;
    architectureSteps: string[]; // Dipakai untuk merender diagram SVG 2D
    tradeoffs: LocalizedText[];
    metrics: LocalizedText[];
  };
}

export interface ArchiveProject {
  id: string;
  year: string;
  category: ProjectCategory;
  title: LocalizedText;
  summary: LocalizedText;
  stack: string[];
  repoUrl: string;
  prototypeUrl?: string; // Redirect langsung ke Live Prototype / Demo
}

export interface AchievementItem {
  id: string;
  year: string;
  category: 'competition' | 'certification' | 'research-lab';
  title: LocalizedText;
  issuer: LocalizedText;
  highlight: LocalizedText;
}
```

---

## 4. Panduan Nada Copywriting (Dual-Persona)

Struktur konten `en.json`, `id.json`, dan `zh.json` identik, tetapi bagian **Hero & Status** memiliki dua variasi nada sesuai tema aktif:

| Elemen | Nada Tema Evil (`evil`) | Nada Tema Elegan (`elegant`) |
| :--- | :--- | :--- |
| **Status Badge** | `ROOT_OVERRIDE // HARDWARE_DEBUG_ACTIVE` | `Available for R&D & Engineering Roles` |
| **Hero Intro** | Gaya log terminal / *firmware debugger* singkat & tajam (*"Intercepting silicon-to-cloud pipelines..."*). | Gaya profesional, lugas, dan berorientasi dampak (*"Applied Computer Engineering student at IPB University building end-to-end embedded systems and web software."*). |
| **CTA Utama** | `DUMP_PROJECTS.SH` / `RESTORE_ACCESS` | `Explore Projects` / `Download CV (PDF)` |
| **Tombol Prototype** | `LAUNCH_PROTO` | `Live Prototype` (`EN`) / `Buka Prototype` (`ID`) / `在线原型` (`ZH`) |