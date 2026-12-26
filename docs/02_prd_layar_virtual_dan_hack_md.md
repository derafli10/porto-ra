# 02 — Virtual Screens, 3D Hotspots, Hack Sequence & DOM Handoff

* **Cakupan Fase:** Fase 3 (`DesktopCanvas`, `OledHealthCanvas`, `HotspotManager`) & Fase 4 (`HackSequence`, *Seamless DOM Handoff*).
* **Modul Terkait:** `src/screen/DesktopCanvas.ts`, `src/screen/OledHealthCanvas.ts`, `src/screen/HackSequence.ts`, `src/ui/HotspotManager.ts`, `src/profile/ProfileOverlay.ts`.

---

## 1. Layar Monitor Utama (`DesktopCanvas.ts`)

Merender antarmuka sistem operasi virtual beresolusi `1920x1080` ke dalam `THREE.CanvasTexture` yang ditempel pada mesh `MONITOR_SCREEN`.

* **Aturan Legal & Estetika:** Dilarang menggunakan logo, ikon, atau *wallpaper* resmi Microsoft/Windows. Buat *wallpaper* abstrak gelap bergaya *glassmorphic* orisinal.
* **Elemen Wajib:**
  * *Taskbar* transparan di tengah bawah dengan tombol *Start* kustom dan indikator aplikasi aktif.
  * Jam sistem *real-time* (diperbarui setiap 1 detik; panggil `texture.needsUpdate = true` hanya saat ada perubahan frame agar hemat GPU).
  * Widget cuaca/sistem ringkas dan kursor palsu yang bergerak halus sesekali.
  * Ikon desktop: `Projects`, `Terminal`, `KiCad_PCB`, dan `Homelab_SSH`.

---

## 2. Layar OLED STM32 Live (`OledHealthCanvas.ts`)

Merender telemetri perangkat keras secara *real-time* pada mesh `HEALTH_OLED_SCREEN` di meja *hardware* (Timur).

* **Resolusi & Warna:** `256x160` piksel monokrom *cyan/emerald* (`#00F5D4`) di atas latar `#050A0E`.
* **Konten Animasi *Live*:**
  * Grafik gelombang detak jantung (*PPG / ECG waveform*) yang berjalan (*scrolling*) secara kontinu (`74 BPM`).
  * Pembacaan sensor lingkungan ruang kerja: Suhu (`24.6°C`) dan kualitas udara / CO2 (`412 PPM`).
  * Label perangkat kecil: `STM32F4 // HEALTH_MON`.

---

## 3. Hotspot Callout 3D-ke-2D (`HotspotManager.ts`)

Memproyeksikan posisi 3D objek pahlawan ke koordinat layar 2D (`vector.project(camera)`) untuk menampilkan kartu informasi HTML *glassmorphic* di lapisan HUD (`z-index: 10`).

| Target Mesh | Jendela Scroll Aktif | Isi Callout (Dukung `i18n`) | Aksi Interaktif |
| :--- | :--- | :--- | :--- |
| `SERVER_RACK` | `32% – 40%` (`K3_SERVER_FOCUS`) | Nama *hostname* homelab, ringkasan layanan (Proxmox/Docker), dan status *uptime*. | Tautan opsional ke bagian Homelab di profil. |
| `STM32_MONITOR` | `64% – 73%` (`K6_STM32_FOCUS`) | Judul *Smart Health & Workspace Monitor (STM32)*, ringkasan 1 kalimat, dan *stack* (STM32, C/C++, KiCad). | Tombol **"View Case Study"** yang membuka `CaseStudyModal` proyek STM32. |

* **Perilaku Transisi:** *Callout* melakukan *fade-in* halus saat masuk jendela fokus dan langsung *fade-out* (`pointer-events: none`) saat kamera mulai berputar keluar dari zona tersebut.

---

## 4. Hack Sequence — Firmware Kernel Panic (`HackSequence.ts`)

Dipicu otomatis saat progres *scroll* memasuki rentang **`76% – 90%`** (`K7_HACK_ALERT`).

* **Arah Visual:** **Hardware Debugger / Firmware Kernel Panic / Red-Team Terminal** (hindari estetika horor/tengkorak).
* **Urutan Visual pada `DesktopCanvas`:**
  1. Distorsi *glitch* horizontal singkat dengan batas keamanan fotosensitif **ketat di bawah 3 Hz** (`< 3` kedipan/detik).
  2. Jendela *fault alert* bertumpuk: `ERR_UART_OVERFLOW`, `MEM_DUMP @ 0x08004A1C`, `ROOT_OVERRIDE_ACTIVE`.
  3. Layar berubah hitam-merah menampilkan *hex dump* register STM32 dan *terminal readout* yang memperkenalkan persona **Evil / Red-Team**.
  4. Tampilkan lencana kecil di pojok layar: `SIMULATION // VISUAL DEMO` agar tidak membingungkan pengunjung.
* **Sinkronisasi Pencahayaan 3D:** Lampu ruangan di `SceneManager.ts` dan material *emissive* `SERVER_LED_*` berubah warna menjadi merah crimson (`#FF1E2D`). Jika pengguna *scroll* mundur di bawah `75%`, pencahayaan dan layar OS kembali normal secara mulus (*100% reversible*).

---

## 5. Seamless DOM Handoff (`K8_FULL_HANDOFF`)

Terjadi pada rentang **`90% – 100%`** setelah kamera mencapai jarak *frustum cover* penuh terhadap `MONITOR_SCREEN`:

1. **Cross-Fade Penyamaran:** Picu efek *horizontal scanline / glitch wipe* selama **180 ms** di lapisan `z-index: 40` tepat saat `ProfileOverlay` (`z-index: 20`) diaktifkan penuh menutupi kanvas WebGL.
2. **Optimasi GPU:** Begitu `ProfileOverlay` menutupi 100% layar, jeda *render loop* Three.js secara otomatis.
3. **Reversibilitas Scroll:** Jika pengguna melakukan *scroll* ke atas saat posisi internal `ProfileOverlay` berada di paling atas (`scrollTop === 0`), aktifkan kembali *render loop* WebGL dan balikkan transisi *handoff* menuju `K7_HACK_ALERT`.
4. **Jalur Pintas (*Skip*):** Event `portfolio:skip-to-elegant` melewati seluruh tahapan S0–S4 dan langsung membuka `ProfileOverlay` dalam tema **`elegant`**.