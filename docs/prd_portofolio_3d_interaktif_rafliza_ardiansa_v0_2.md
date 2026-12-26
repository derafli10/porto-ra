# Product Requirements Document (PRD) — Portofolio 3D Interaktif

* **Pemilik Proyek:** Rafliza Ardiansa (Software & Hardware Engineer — Sarjana Terapan Teknik Komputer, IPB University)
* **Versi Dokumen:** 0.2 (Finalized Architecture & Content Scope)
* **Tanggal Pembaruan:** 8 Desember 2026
* **Tech Stack Utama:** Vite, Vanilla TypeScript, Three.js, GSAP + ScrollTrigger, Lenis, GLSL Shaders

---

## 1. Ringkasan Konsep & Positioning

Satu halaman portofolio interaktif berbasis *scroll* yang merepresentasikan identitas hibrida **Software + Hardware Engineer** (*from silicon to cloud*). Pengunjung ditempatkan pada sudut pandang orang pertama yang duduk di kursi meja kerja seorang *hardware & embedded engineer*. Pergerakan *scroll* memutar kamera di tempat (*yaw* + *dolly*) meninjau ruang kerja:

1. **Utara (0°):** Monitor utama dengan sistem operasi virtual.
2. **Barat (90°):** Rak *Home Server / Homelab* fisik dengan LED status dan telemetri.
3. **Selatan (180°):** Dinding belakang (jendela malam & aksen ruang) sebagai transisi putaran.
4. **Timur (270°):** Meja kerja *hardware* dengan unit **Smart Health & Workspace Environment Monitor (STM32)** beserta layar OLED *live*.
5. **Utara (360° — Plot Twist):** Kembali ke monitor utama yang mengalami simulasi peretasan (*STM32 Firmware Kernel Panic / Red-Team Debugger*), melakukan *zoom* penuh (*dynamic frustum handoff*) ke antarmuka HTML/CSS profil versi **Evil**, lengkap dengan tombol *switch* interaktif menuju profil profesional versi **Elegan**.

| Aspek | Penjelasan |
| :--- | :--- |
| **Tujuan Utama** | Membuktikan kapabilitas rekayasa *end-to-end* (desain PCB/embedded, infrastruktur server, hingga *3D web engineering*) melalui pengalaman interaktif yang berkesan. |
| **Target Pengunjung** | Rekruter teknik, *engineering manager*, HRD, dosen/mitra riset vokasi IPB, klien *freelance*, dan komunitas *maker*. |
| **Kesan yang Dicari** | *"Engineer ini menguasai level perangkat keras hingga antarmuka web modern secara mendalam, teliti, dan punya selera desain."* |
| **Indikator Sukses** | Pengunjung menyelesaikan alur *scroll* (atau menggunakan tombol *Skip*), mencoba tombol *Switch Theme* (`Evil ⇄ Elegant`), membuka studi kasus proyek, dan mengklik tautan *Live Prototype* / GitHub / kontak. |

---

## 2. Pembaruan Keputusan Kunci (v0.1 → v0.2)

Seluruh perubahan strategis berikut dikunci sebelum tahap implementasi kode:

1. **Ciptaan Utama di Meja Hardware (Scene S3):** Memilih **Smart Health & Workspace Environment Monitor (STM32)**. Model 3D dilengkapi bidang layar OLED (`HEALTH_OLED_SCREEN`) dengan `CanvasTexture` *live* yang menampilkan grafik detak jantung (PPG), suhu ruang, dan kualitas udara.
2. **Arah Tombol *Skip*:** Tombol **"Skip Animation"** melompat langsung ke **`PROFILE_ELEGANT`** untuk meminimalkan friksi bagi rekruter yang memiliki waktu terbatas, sementara tombol *Switch Theme* tetap tersedia di *header* untuk menjelajahi mode *Evil*.
3. **Estetika Tema *Evil*:** Dikalibrasi dari tema horor/tengkorak menjadi **Hardware Debugger / Firmware Kernel Panic / Red-Team Terminal** (menampilkan *hex dump*, register STM32 `0x08004A1C`, dan log *UART overflow*).
4. **Kalkulasi Handoff Layar Dinamis (`K8`):** Jarak kamera pada titik *handoff* dihitung secara dinamis menggunakan matematika *frustum* (*cover mode*) agar bidang `MONITOR_SCREEN` menutup 100% *viewport* pada rasio layar apa pun (16:9, 21:9, maupun 9:16 *mobile portrait*), disamarkan dengan *glitch cross-fade* 180 ms.
5. **Anggaran Performa Ketat:** Ukuran muat kritis awal (*initial critical load*) dibatasi maksimal **< 4,5 MB** menggunakan kompresi Draco/Meshopt dan tekstur KTX2 ≤ 1K.
6. **Dukungan Tiga Bahasa (`i18n`):** Mendukung **English (default)**, **Bahasa Indonesia**, dan **Mandarin (`简体中文`)** melalui kamus JSON ringan tanpa membundel file font CJK lokal berukuran besar.
7. **Katalog Project & Katalog Prestasi (100% 2D HTML/CSS):** Ditempatkan di dalam `ProfileOverlay` sebagai komponen HTML/CSS semantik murni (tanpa objek/kanvas 3D tambahan). Katalog Project dilengkapi **tautan redirect langsung ke Live Prototype / Demo** di setiap item proyek.

---

## 3. Storyboard & Koreografi Kamera 3D

### 3.1 Denah Ruang Kerja (Pivot Pusat Kursi: `(0, 1.25, 0)`)

```text
                  UTARA (yaw 0° / 360°)
               [ MONITOR UTAMA + MEJA ]
                          ^
  BARAT (yaw 90°)         |         TIMUR (yaw 270°)
  [ HOME SERVER ] <-------+-------> [ MEJA HARDWARE STM32 ]
                          |
                          v
                  SELATAN (yaw 180°)
             dinding belakang / jendela malam
               (kursi = titik pusat rotasi)
```

### 3.2 Tabel Keyframe & Rentang Scroll (`800vh` Container)

| ID Keyframe | Rentang Scroll | Rotasi (`yaw`) | Posisi (`dollyZ`) | FOV | Fokus & Peristiwa |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `K0_INTRO` | `0% – 8%` | `0°` | `-0.45 m` | `42°` | Dekat monitor utama; layar OS virtual hidup (jam *real-time*, widget, ikon). |
| `K1_DESK` | `8% – 20%` | `0°` | `+0.25 m` | `50°` | *Dolly out* ke posisi duduk; memperlihatkan meja, keyboard mekanik, dan lampu kerja. |
| `K2_SERVER_WIDE` | `20% – 28%` | `90°` (Barat) | `+0.20 m` | `48°` | Menoleh 90° ke kiri menuju area rak *homelab*. |
| `K3_SERVER_FOCUS` | `28% – 40%` | `90°` (Barat) | `-0.35 m` | `42°` | *Dolly in* ke `SERVER_RACK`; muncul *callout* 2D spesifikasi & *uptime* homelab. |
| `K4_BACK_WALL` | `40% – 52%` | `180°` (Selatan) | `+0.25 m` | `50°` | Melintasi dinding belakang (jendela malam & aksen neon) dengan nyaman. |
| `K5_HW_WIDE` | `52% – 60%` | `270°` (Timur) | `+0.20 m` | `48°` | Tiba menghadap meja *hardware* dan peralatan lab. |
| `K6_STM32_FOCUS` | `60% – 72%` | `270°` (Timur) | `-0.40 m` | `40°` | Fokus ke **Smart Health Monitor STM32** (OLED berdetak *live*) + *callout* studi kasus. |
| `K7_HACK_ALERT` | `72% – 86%` | `360°` (Utara) | `+0.15 m` | `46°` | Kembali ke monitor utama; *Hack Sequence* (*Kernel Panic*) aktif & lampu memerah. |
| `K8_FULL_HANDOFF` | `86% – 100%` | `360°` (Utara) | `DYNAMIC` | `40°` | *Zoom* penuh menutup 100% *viewport* → *glitch cross-fade* ke `ProfileOverlay`. |

---

## 4. Requirement Fungsional (MoSCoW)

| ID | Requirement | Prioritas | Kriteria Diterima |
| :--- | :--- | :--- | :--- |
| **FR-01** | Preloader aset 3D ringan (`< 10 KB`) | Must | Menampilkan persentase unduhan `.glb` dan tombol *Skip to Classic Portfolio*. |
| **FR-02** | Ruangan 3D 4 zona dengan aset *hybrid* | Must | Furnitur CC0 + model *custom* rak *homelab* & ekspor PCB STM32 dari KiCad. |
| **FR-03** | Layar OS virtual & layar OLED STM32 *live* | Must | Jam monitor dan grafik PPG detak jantung pada OLED berjalan *real-time* via `CanvasTexture`. |
| **FR-04** | Kamera *scroll-driven* reversibel | Must | Lenis + GSAP `ScrollTrigger` (`scrub: 1`) berjalan mulus maju maupun mundur. |
| **FR-05** | Hotspot *callout* proyeksi 3D-ke-2D | Must | Kartu informasi muncul hanya pada jendela fokus `K3` (Homelab) dan `K6` (STM32). |
| **FR-06** | *Hack Sequence* bertema *Kernel Panic* | Must | Menampilkan log debug STM32/UART, pencahayaan merah, dan label `SIMULATION // VISUAL DEMO`. |
| **FR-07** | *Dynamic Frustum Handoff* ke DOM | Must | Transisi mulus tanpa celah di layar desktop maupun *mobile portrait* (`< 200 ms` *cross-fade*). |
| **FR-08** | Dual-Theme Profile (`Evil ⇄ Elegant`) | Must | Tombol `role="switch"` mengubah token CSS dan menggerakkan shader foto `uIntensity` (`1.0 ⇄ 0.0`). |
| **FR-09** | *Featured Case Studies* + Modal Arsitektur | Must | 4 studi kasus utama membuka modal berisi diagram arsitektur SVG, *trade-offs*, dan metrik uji. |
| **FR-10** | **Katalog Project (2D)** + Link Prototype | Must | Daftar proyek lengkap dengan filter kategori, tautan repositori GitHub, dan **tautan langsung ke Live Prototype / Demo**. |
| **FR-11** | **Katalog Prestasi (2D)** | Must | Daftar terstruktur kompetisi, penghargaan, hibah riset, dan sertifikasi di dalam `ProfileOverlay`. |
| **FR-12** | Multi-bahasa (`EN / ID / 简体中文`) | Must | Pengubah bahasa instan pada HUD 3D dan *header* profil dengan penyimpanan `localStorage`. |
| **FR-13** | Tombol permanen **Download CV (PDF)** | Must | Selalu dapat diakses di *sticky header* profil dalam kedua tema. |
| **FR-14** | Mode *Debug* via parameter URL | Should | `lil-gui` dan `stats.js` aktif hanya jika URL mengandung `?debug=true`. |
| **FR-15** | Efek suara ambient & interaksi (opsional) | Could | Default *mute*, tanpa *autoplay*, dilengkapi tombol *toggle* audio di HUD. |

---

## 5. Spesifikasi Antarmuka `ProfileOverlay` (100% 2D HTML/CSS)

Seluruh konten setelah *handoff* layar monitor dibangun menggunakan HTML5 semantik dan CSS murni (kecuali kanvas WebGL khusus pada foto profil *Hero* untuk efek shader *corrupt*) guna menjamin kecepatan render, aksesibilitas pembaca layar, dan kemudahan pembaruan data.

### 5.1 Urutan Struktur Vertikal Halaman

1. **Sticky Header:**
   * Identitas/Logo (`RAFLIZA.DEV`), pengubah bahasa (`EN | ID | 中文`), tombol *Switch Theme* (`Evil ⇄ Elegant`), dan tombol CTA **Download CV (PDF)**.
2. **Hero Section:**
   * Potret profil berbasis GLSL Fragment Shader (`CorruptPhotoCanvas`: *RGB split*, *block displacement*, dan *scanline* saat tema *Evil*; bersih berbingkai emas saat tema *Elegant*).
   * Nama lengkap (**Rafliza Ardiansa**), *headline* (**Software & Hardware Engineer · Applied Computer Engineering, IPB University**), *badge* status ketersediaan, dan ringkasan naratif sesuai kepribadian tema.
3. **Dual-Domain Skills Matrix (Tanpa Progress Bar):**
   * **Embedded & Hardware:** STM32, ESP32, KiCad (Schematic & PCB Layout), FreeRTOS, I2C, SPI, UART, CAN Bus.
   * **Software & Systems:** TypeScript, C/C++, Python, Embedded Linux, Docker, REST/MQTT, Three.js.
   * **Lab & Instrumentation:** Oscilloscope, Logic Analyzer, Digital Multimeter, SMD Soldering & Rework.
4. **Featured Engineering Case Studies (Lapisan 1 — 4 Proyek Unggulan):**
   * Kartu interaktif untuk proyek utama (*Smart Health & Workspace Monitor STM32*, *Homelab Self-Hosted Infrastructure*, *SunSeeker Dual-Axis Solar Tracker*, *Interactive 3D Web Portfolio*).
   * Membuka **Case Study Modal** berisi: *Problem & Constraints*, Diagram Arsitektur Sistem (SVG 2D), *Key Engineering Trade-offs*, Metrik Pengujian Terukur, serta tombol **Live Prototype** dan **Source Code**.
5. **Katalog Project / Full Project Archive (Lapisan 2 — 100% 2D):**
   * Ditempatkan tepat di bawah *Featured Case Studies* dalam bentuk *grid* / daftar interaktif 2D yang ringan.
   * Dilengkapi filter kategori instan (`All`, `Embedded & Hardware`, `Software & Full-Stack`, `IoT & Homelab`).
   * Setiap kartu proyek memuat: **Judul Proyek**, **Tahun**, **Ringkasan Teknis 1 Baris**, **Chip Tech Stack**, tombol **GitHub Repo**, dan tombol **Live Prototype / Demo** yang langsung mengarahkan pengunjung ke aplikasi/simulasi/video demo proyek tersebut.
6. **Pendidikan & Katalog Prestasi (100% 2D):**
   * Blok riwayat pendidikan **Sarjana Terapan Teknologi Rekayasa Komputer, Sekolah Vokasi IPB University**.
   * **Katalog Prestasi:** Tabel/lini masa kronologis 2D yang memuat **Tahun**, **Nama Kompetisi / Penghargaan / Sertifikasi**, **Penyelenggara & Tingkat**, serta **Capaian / Peran**.
7. **Kontak & Footer:**
   * Tautan langsung dengan fokus keyboard yang jelas ke Email profesional, GitHub, dan LinkedIn, serta catatan atribusi lisensi aset 3D.

### 5.2 Design Token Dua Tema

| Token Desain | Tema Evil (`[data-theme="evil"]`) | Tema Elegan (`[data-theme="elegant"]`) |
| :--- | :--- | :--- |
| **Background Utama** | `#0A0A0A` (Obsidian Black) | `#FAF8F3` (Warm Ivory) |
| **Surface / Kartu** | `#140000` (Deep Crimson Tint) | `#FFFFFF` (Pure White) |
| **Aksen Utama** | `#B3001B` / `#FF1E2D` (Debugger Crimson) | `#C9A24B` (Brushed Gold) |
| **Teks Utama** | `#F2E9E9` | `#1A1A1A` |
| **Teks Sekunder** | `#A08A8A` | `#5B564A` |
| **Tipografi Judul** | `JetBrains Mono` (Monospace tegas) | `Playfair Display` (Editorial Serif) |
| **Tipografi Isi** | `JetBrains Mono` / `Inter` | `Inter` + fallback CJK sistem (`Noto Sans SC`) |
| **Bentuk & Border** | Sudut tajam (`0–2px`), border neon `1px`, *scanline* | Sudut halus (`8–12px`), bayangan lembut, garis emas tipis |

---

## 6. Arsitektur Teknis & Struktur Direktori

```text
portfolio-3d/
  index.html
  vite.config.ts
  public/
    models/       (desk-scene.glb, server-rack.glb, stm32-monitor.glb)
    textures/     (baked-lightmaps.ktx2, profile-portrait.webp)
    cv/           (Rafliza_Ardiansa_CV.pdf)
    audio/        (lazy-loaded: ambient.ogg, glitch.ogg, chime.ogg)
  src/
    main.ts
    config/       (scenes.ts, camera-keyframes.ts, theme-tokens.ts)
    data/         (portfolio-data.ts — sumber tunggal proyek, link prototype & prestasi)
    i18n/         (I18nManager.ts, en.json, id.json, zh.json)
    core/         (AssetLoader.ts, SceneManager.ts, Quality.ts)
    camera/       (CameraRig.ts)
    scroll/       (ScrollController.ts)
    screen/       (DesktopCanvas.ts, OledHealthCanvas.ts, HackSequence.ts)
    profile/      (ProfileOverlay.ts, ThemeSwitcher.ts, CaseStudyModal.ts, ProjectCatalog.ts, AchievementsCatalog.ts)
    fx/           (CorruptPhotoCanvas.ts, glitch.vert, glitch.frag)
    ui/           (Hud.ts, Preloader.ts, HotspotManager.ts)
    debug/        (DebugPanel.ts)
    styles/       (base.css, evil.css, elegant.css)
```

### Anggaran Performa & Aksesibilitas
* **Target FPS:** 60 FPS pada desktop; minimal 30 FPS pada perangkat *mobile* kelas menengah dengan penurunan tier kualitas otomatis (`Quality.ts`).
* **Optimasi Render:** Loop WebGL dijeda otomatis saat tab tidak aktif (`document.hidden`) maupun saat `ProfileOverlay` menutup 100% layar.
* **Keamanan Gerak & Aksesibilitas:** Frekuensi kedipan visual dibatasi `< 3 Hz`; mendukung penuh `prefers-reduced-motion: reduce` (melewati animasi *scroll* 3D dan langsung menyajikan tampilan statis yang ramah pembaca layar); navigasi keyboard penuh (`Tab`, `Enter`, `Space`, `Escape`).

---

## 7. Roadmap Implementasi (7 Fase)

| Fase | Ruang Lingkup | Kriteria Selesai (*Checkpoint*) |
| :--- | :--- | :--- |
| **Fase 1** | Scaffolding Vite + TypeScript, `SceneManager`, ruangan *greybox* 4 arah, `DebugPanel` (`?debug=true`). | Keempat zona ruangan terlihat sesuai denah, FPS stabil di 60. |
| **Fase 2** | `CameraRig` (*pivot* + *dolly*), Lenis + GSAP `ScrollTrigger`, kalkulasi *frustum handoff* dinamis, HUD & tombol *Skip*. | *Scroll* reversibel 360° dan layar monitor menutup 100% *viewport* di desktop & HP. |
| **Fase 3** | `DesktopCanvas` (OS virtual), `OledHealthCanvas` (grafik PPG STM32 *live*), dan `HotspotManager` 3D-ke-2D. | Jam monitor dan grafik OLED bergerak *real-time*; *callout* muncul saat fokus. |
| **Fase 4** | `HackSequence` (*Kernel Panic* + lampu merah) dan *cross-fade handoff* 180 ms ke `ProfileOverlay`. | Transisi dari dunia 3D ke DOM mulus dan dapat di-*scroll* balik ke atas. |
| **Fase 5** | `CorruptPhotoCanvas`, `ThemeSwitcher`, *Featured Case Studies*, **Katalog Project (2D + Link Prototype)**, & **Katalog Prestasi (2D)**. | Semua filter katalog, tautan *prototype*, dan transisi tema *Evil ⇄ Elegant* berfungsi penuh. |
| **Fase 6** | Internasionalisasi (`EN / ID / 简体中文`), `prefers-reduced-motion`, navigasi keyboard, dan fallback 2D non-WebGL. | Pergantian 3 bahasa instan tanpa membebani ukuran font awal. |
| **Fase 7** | Integrasi aset `.glb` terkompresi (Blender + ekspor KiCad PCB STM32), `Preloader`, dan audit Lighthouse. | Total muat awal `< 4,5 MB`, bebas *error* console, siap *deploy* ke custom domain. |