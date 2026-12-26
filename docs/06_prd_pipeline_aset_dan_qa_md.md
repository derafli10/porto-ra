# 06 — 3D Asset Pipeline (Blender/KiCad), Preloader & Final QA

* **Cakupan Fase:** Fase 7 (Integrasi Aset `.glb`, `AssetLoader`, `Preloader`) & Final QA / Deployment.
* **Modul Terkait:** `src/core/AssetLoader.ts`, `src/ui/Preloader.ts`, `src/core/SceneManager.ts`, `src/core/Quality.ts`, `vite.config.ts`.

---

## 1. Pipeline Aset 3D Hybrid (Blender + KiCad → `.glb`)

Menggabungkan efisiensi aset CC0 dengan orisinalitas *hardware engineering*:

1. **Aset Generik (CC0):** Furnitur dasar ruangan (meja, kursi, mug, keyboard, rak) diambil dari sumber CC0 ringan (Poly Haven / Sketchfab CC0) dan diringkas poligonnya (*decimate*).
2. **Aset Pahlawan (*Custom Hero*):**
   * **Unit STM32 (`stm32-monitor.glb`):** Ekspor model 3D PCB langsung dari **KiCad** (`.wrl` / `.step` → Blender), gabungkan dengan *enclosure* dan bidang layar OLED.
   * **Rak Homelab (`server-rack.glb`):** Modelkan rak *open-frame*, mini PC/SBC, dan kubus LED sesuai susunan *homelab* asli.
3. **Optimasi & Kompresi Wajib:**
   * **Lighting:** *Bake lighting* & *Ambient Occlusion* di Blender agar lampu *realtime* tetap ≤ 2.
   * **Geometri:** Ekspor ke `.glb` dengan kompresi **Draco** atau **Meshopt** (`gltf-transform`).
   * **Tekstur:** Konversi ke **KTX2 (Basis Universal)** atau **WebP**; resolusi maksimal `1024x1024` untuk objek non-fokus dan `2048x2048` untuk *lightmap* utama.
   * **Anggaran Total:** Total muat kritis awal (JS + `.glb` + tekstur awal) wajib **< 4,5 MB** dengan *draw call* **< 150**.

---

## 2. Kontrak Penamaan Mesh (Wajib Eksak)

Saat `SceneManager.ts` menelusuri (*traverse*) scene `.glb` yang dimuat, kode akan mengikat material dinamis dan target kamera berdasarkan nama *node* berikut:

| Nama Mesh di Blender | Fungsi Binding di Kode |
| :--- | :--- |
| `MONITOR_SCREEN` | Ditempeli `DesktopCanvas` (`CanvasTexture`) & menjadi target kalkulasi *dynamic frustum handoff* (`K8`). |
| `HEALTH_OLED_SCREEN` | Ditempeli `OledHealthCanvas` (grafik detak jantung PPG & sensor suhu *live*). |
| `STM32_MONITOR` | Target fokus `K6_STM32_FOCUS` & titik proyeksi 3D-ke-2D untuk *callout* STM32. |
| `SERVER_RACK` | Target fokus `K3_SERVER_FOCUS` & titik proyeksi 3D-ke-2D untuk *callout* Homelab. |
| `SERVER_LED_*` | Material *emissive* berkedip normal (hijau/biru) di S2 dan berubah merah crimson (`#FF1E2D`) saat S4 `HackSequence`. |

* **Graceful Fallback:** Jika file `.glb` belum tersedia saat pengujian lokal, `SceneManager.ts` wajib tetap merender *greybox* prosedural Fase 1 tanpa *crash*.

---

## 3. `AssetLoader.ts`, `Preloader.ts` & Build Config

* **`AssetLoader.ts`:** Konfigurasi `GLTFLoader` dengan `DRACOLoader` / `MeshoptDecoder` dan `KTX2Loader`. Hitung progres unduhan gabungan (`0% – 100%`) untuk `/models/desk-scene.glb`, `/models/server-rack.glb`, dan `/models/stm32-monitor.glb`.
* **`Preloader.ts` (`z-index: 40`):**
  * Ukuran `< 10 KB` (HTML/CSS *inline* agar langsung tampil `< 1 detik`).
  * Menampilkan persentase muat bergaya terminal teknis dan tombol **"Skip to Classic Portfolio"** yang langsung membuka `ProfileOverlay` mode `elegant` tanpa menunggu aset 3D selesai.
* **`vite.config.ts`:** Pisahkan *vendor chunk* (`manualChunks` untuk `three` dan `gsap`) agar *caching* browser optimal dan *bundle* utama tetap ramping.

---

## 4. Lisensi & Atribusi (`CREDITS.md`)

* Wajib menyimpan file `CREDITS.md` di *root* repositori dan ringkasan atribusi di *footer* `ProfileOverlay` untuk seluruh aset pihak ketiga (CC0/CC-BY, font, audio).
* Dilarang keras menyertakan logo, *wallpaper*, atau ikon resmi milik Microsoft/Windows.

---

## 5. Definition of Done (Final QA Checklist)

Situs dinyatakan siap *deploy* ke *custom domain* (Vercel / Cloudflare Pages / Netlify) apabila seluruh poin berikut lolos uji:

* **Performa:** Skor Google Lighthouse Desktop **> 80** (target ideal > 90) dan Mobile **> 60**; 60 FPS stabil di desktop, ≥ 30 FPS di mobile; *zero console errors*; tidak ada *layout shift* (CLS) pada `ProfileOverlay`.
* **Lintas Browser & Rasio Layar:** Teruji di Chrome, Edge, Firefox, dan Safari (macOS/iOS 16+) pada rasio 16:9, *ultrawide* 21:9, dan *mobile portrait* 9:16 (termasuk presisi *handoff* `K8`).
* **Aksesibilitas & Fallback:** Mode `prefers-reduced-motion: reduce` berjalan aman; frekuensi kedipan `< 3 Hz`; *fallback* 2D tampil rapi saat WebGL2 tidak didukung; navigasi keyboard penuh (`Tab`, `Enter`, `Space`, `Escape`).
* **Fungsionalitas Penuh:** *Scroll* 360° reversibel; *Hack Sequence* & *switch* `Evil ⇄ Elegant` mulus; 3 bahasa (`EN / ID / 中文`) tersinkronisasi; **Katalog Project (2D)** filter & tautan *redirect* **Live Prototype** berfungsi; **Katalog Prestasi (2D)** & tombol **Download CV (PDF)** aktif.