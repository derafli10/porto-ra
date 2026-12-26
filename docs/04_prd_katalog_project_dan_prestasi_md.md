# 04 — 2D Project Catalog, Case Study Modal & Achievements Catalog

* **Cakupan Fase:** Fase 5 (`CaseStudyModal`, `ProjectCatalog`, `AchievementsCatalog`).
* **Modul Terkait:** `src/profile/CaseStudyModal.ts`, `src/profile/ProjectCatalog.ts`, `src/profile/AchievementsCatalog.ts`, `src/data/portfolio-data.ts`.

---

## 1. Batasan Arsitektur Ketat (Strict 2D Constraint)

* **100% 2D HTML/CSS Semantik:** Dilarang membuat *mesh* Three.js, kanvas WebGL, atau animasi 3D untuk seluruh komponen katalog dan modal di dokumen ini.
* **Sumber Data Tunggal:** Seluruh isi kartu proyek, tautan *prototype*, pendidikan, dan prestasi wajib dibaca dari `src/data/portfolio-data.ts` (yang mendukung pemetaan *key* terjemahan `i18n`).
* **Adaptasi Dua Tema:** Seluruh komponen wajib otomatis mengikuti *design token* CSS (`[data-theme="evil"]` dan `[data-theme="elegant"]`) dengan kontras minimal WCAG AA.

---

## 2. Lapisan 1 — Featured Engineering Case Studies & Modal (`CaseStudyModal.ts`)

Menampilkan **4 proyek unggulan** dalam bentuk *grid* kartu 2D besar di bawah bagian *Skills*:
1. **Smart Health & Workspace Environment Monitor (STM32)** — terhubung dengan *callout* 3D di meja *hardware* (`S3`).
2. **Homelab Self-Hosted Infrastructure** — terhubung dengan *callout* 3D di rak server (`S2`).
3. **SunSeeker Dual-Axis Solar Tracker** — proyek *embedded* & mekanik kinetik.
4. **Interactive 3D Web Portfolio** — proyek *creative frontend* & *3D web engineering*.

### Struktur `CaseStudyModal.ts` (`z-index: 30`)
Terbuka saat kartu proyek diklik (atau dipicu dari tombol *"View Case Study"* pada *hotspot* 3D). Wajib dapat ditutup dengan tombol `X`, klik area *backdrop*, maupun tombol keyboard `Escape`.

* **Header Modal:** Judul proyek, tahun, *badge* kategori, serta dua tombol aksi utama: **Live Prototype / Demo** (`prototypeUrl`, terbuka di tab baru `target="_blank" rel="noopener noreferrer"`) dan **Source Code** (`repoUrl`).
* **Problem & Constraints:** Masalah rekayasa yang diselesaikan beserta batasan nyata (biaya, daya, latensi, atau ruang).
* **2D SVG System Architecture Diagram:** Diagram blok SVG 2D bersih yang memetakan alur *Hardware / Sensor* → *Firmware / Protokol* → *Backend / UI*.
* **Key Engineering Trade-offs:** Alasan teknis di balik pemilihan komponen/arsitektur (misalnya STM32 vs. ESP32, MQTT vs. REST, topologi PCB).
* **Measurable Test Metrics:** Angka hasil pengujian terukur (konsumsi daya, akurasi sensor, *uptime*, atau latensi).

---

## 3. Lapisan 2 — Filterable Project Catalog (`ProjectCatalog.ts`)

Ditempatkan tepat di bawah *Featured Case Studies* untuk menampung seluruh arsip proyek lainnya secara rapi dan cepat dipindai.

* **Filter Kategori Instan (Tanpa Reload):** Tombol *pill* filter 2D:
  * `All`
  * `Embedded & Hardware` (`embedded-hardware`)
  * `Software & Full-Stack` (`software-fullstack`)
  * `IoT & Homelab` (`iot-homelab`)
* **Elemen Wajib di Setiap Kartu Katalog:**
  * Judul proyek & *badge* tahun.
  * Ringkasan teknis 1 baris yang padat.
  * *Tech stack chips* (maksimal 4–5 label ringkas).
  * **Tombol Redirect Langsung ke Prototype:** Tombol **Live Prototype / Demo** (`prototypeUrl`) yang langsung mengarahkan pengunjung ke aplikasi aktif, simulasi, atau video demo proyek (`target="_blank" rel="noopener noreferrer"`). Jika proyek belum memiliki *live demo*, sembunyikan tombol ini secara kondisional.
  * **Tombol Source Code:** Tautan langsung ke repositori GitHub (`repoUrl`).

---

## 4. Education & Achievements Catalog (`AchievementsCatalog.ts`)

Ditempatkan tepat di bawah *Project Catalog* sebelum bagian *Contact & Footer*.

* **Blok Pendidikan:**
  * Institusi: **IPB University (Sekolah Vokasi)**
  * Program Studi: **Sarjana Terapan Teknologi Rekayasa Komputer (Applied Computer Engineering)**
  * Fokus studi, pengalaman asisten praktikum, dan kegiatan riset/lab relevan.
* **Katalog Prestasi (Tabel / Lini Masa Kronologis 2D):**
  * Format daftar terstruktur (bukan kartu bergambar besar agar tidak menyaingi hierarki visual Katalog Project).
  * Kolom/field wajib per entri: **Tahun (`year`)**, **Nama Kompetisi / Penghargaan / Sertifikasi (`title`)**, **Penyelenggara & Tingkat (`issuer`)**, **Kategori (`category`)**, dan **Capaian / Peran (`highlight`)**.
  * Mendukung filter cepat opsional (`All`, `Competition`, `Certification`, `Research & Lab`).