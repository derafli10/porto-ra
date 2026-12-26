# 01 — 3D Scene, Spatial Layout & Scroll Camera Rig

* **Cakupan Fase:** Fase 1 (Greybox & SceneManager) & Fase 2 (CameraRig, Lenis, GSAP ScrollTrigger).
* **Modul Terkait:** `src/core/SceneManager.ts`, `src/camera/CameraRig.ts`, `src/config/camera-keyframes.ts`, `src/scroll/ScrollController.ts`, `src/debug/DebugPanel.ts`.

---

## 1. Skala Ruang & Denah 4 Zona (1 Unit = 1 Meter)

Pusat rotasi kamera (*chair pivot*) berada di koordinat `(0, 1.25, 0)`. Kamera berputar berlawanan jarum jam (`yaw` dari $0$ hingga $2\pi$ radian) agar urutan menoleh melewati dinding belakang dan menjaga kejutan *hack* di monitor utama tetap tersembunyi.

```text
                  UTARA (yaw = 0 / 2π)
               [ MONITOR UTAMA + MEJA ]
                     (z = -1.2m)
                          ^
  BARAT (yaw = +π/2)      |       TIMUR (yaw = +3π/2)
  [ HOME SERVER ] <-------+-------> [ MEJA HARDWARE STM32 ]
    (x = -1.5m)           |               (x = +1.5m)
                          v
                  SELATAN (yaw = +π)
             [ DINDING BELAKANG / JENDELA ]
                     (z = +1.8m)
```

### Spesifikasi Mesh & Objek per Zona (Greybox → Final)

| Zona | Koordinat Pusat | Mesh Kunci (Wajib Bernama Eksak) | Detail Visual & Pencahayaan |
| :--- | :--- | :--- | :--- |
| **Utara (Monitor)** | `(0, 0.75, -1.2)` | `MONITOR_SCREEN` (plane $0.60\text{ m} \times 0.34\text{ m}$, rasio 16:9) | Meja kerja, *stand* monitor, keyboard mekanik, mug. Cahaya meja hangat + *glow* biru halus dari layar. |
| **Barat (Homelab)** | `(-1.5, 0.9, 0)` | `SERVER_RACK`, `SERVER_LED_*` | Rak *open-frame* mini PC/SBC, switch jaringan, kubus LED *emissive* berkedip (hijau/biru normal, merah saat S4). |
| **Selatan (Belakang)** | `(0, 1.4, +1.8)` | `BACK_WALL_WINDOW` | Bingkai jendela malam, rak/piala opsional, dan aksen bar neon tipis untuk memberi referensi gerak saat putaran 180°. |
| **Timur (Hardware)** | `(+1.5, 0.75, 0)` | `STM32_MONITOR`, `HEALTH_OLED_SCREEN` (plane $0.08\text{ m} \times 0.05\text{ m}$) | Meja lab elektronika dengan unit **Smart Health & Workspace Monitor (STM32)** sebagai fokus utama (*spotlight* ringan). |

---

## 2. Konfigurasi Renderer & Pencahayaan (`SceneManager.ts`)

* **Renderer:** `THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })`, `ACESFilmicToneMapping`, `pixelRatio` dibatasi maksimal `2` (desktop) dan `1.5` (mobile).
* **Pencahayaan:** Maksimal 1 `AmbientLight` + 2 lampu *realtime* (`DirectionalLight` / `PointLight`) agar kompatibel dengan *baked lighting* pada Fase 7. Tambahkan `THREE.FogExp2` tipis untuk kedalaman ruang.
* **Efisiensi Loop:** Hentikan *render loop* otomatis saat `document.hidden === true` atau saat `ProfileOverlay` aktif penuh.

---

## 3. Arsitektur `CameraRig.ts` & Tabel Keyframe (`K0–K8`)

### Hierarki Rig
```text
cameraPivot (Group di 0, 1.25, 0 -> mengontrol rotasi Y / yaw)
  └── PerspectiveCamera (posisi lokal z = dollyZ -> maju/mundur relatif ke arah pandang)
```

### Tabel Keyframe (`800vh` Scroll Container, `scrub: 1`)
Rentang FOV dijaga sempit pada $40^\circ\text{--}50^\circ$ selama rotasi untuk mencegah efek *fisheye* dan *motion sickness*.

| Keyframe | Progres Scroll | `yaw` (rad) | `dollyZ` (m) | FOV | Tujuan & Perilaku |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `K0_INTRO` | `0.00` | $0$ | `-0.45` | $42^\circ$ | Dekat layar monitor; OS virtual terlihat tajam. |
| `K1_DESK` | `0.15` | $0$ | `+0.25` | $50^\circ$ | *Dolly out* ke posisi kursi kerja. |
| `K2_SERVER_WIDE` | `0.25` | $\pi / 2$ | `+0.20` | $48^\circ$ | Menoleh $90^\circ$ ke kiri (Barat). |
| `K3_SERVER_FOCUS` | `0.36` | $\pi / 2$ | `-0.35` | $42^\circ$ | *Dolly in* ke `SERVER_RACK` (jeda baca *callout*). |
| `K4_BACK_WALL` | `0.48` | $\pi$ | `+0.25` | $50^\circ$ | Melewati dinding Selatan secara mulus. |
| `K5_HW_WIDE` | `0.58` | $3\pi / 2$ | `+0.20` | $48^\circ$ | Menghadap meja *hardware* (Timur). |
| `K6_STM32_FOCUS` | `0.68` | $3\pi / 2$ | `-0.40` | $40^\circ$ | *Dolly in* ke `STM32_MONITOR` & OLED *live*. |
| `K7_HACK_ALERT` | `0.78` | $2\pi$ | `+0.15` | $46^\circ$ | Kembali ke Utara; *Hack Sequence* mulai berjalan. |
| `K8_FULL_HANDOFF` | `0.92–1.00` | $2\pi$ | `DYNAMIC` | $40^\circ$ | *Zoom* penuh menutup 100% *viewport* → *handoff* DOM. |

---

## 4. Rumus Matematika *Dynamic Frustum Handoff* (`K8`)

Agar `MONITOR_SCREEN` (lebar fisik $W = 0.60\text{ m}$, tinggi $H = 0.34\text{ m}$) tepat menutupi seluruh *viewport* tanpa celah pada layar *ultrawide* (21:9), standar (16:9), maupun *mobile portrait* (9:16), jarak kamera ke permukaan monitor ($d$) dihitung ulang setiap `resize`:

$$d_v = \frac{H}{2 \tan(\text{fov}_{\text{rad}} / 2)}, \qquad d_h = \frac{W}{2 \cdot \text{aspect} \cdot \tan(\text{fov}_{\text{rad}} / 2)}$$

$$d_{\text{cover}} = \min(d_v, d_h)$$

Posisi akhir `dollyZ` pada `K8_FULL_HANDOFF` disetel agar jarak kamera tepat $d_{\text{cover}}$ di depan permukaan `MONITOR_SCREEN`.

---

## 5. Integrasi Scroll, HUD & Debug Panel

* **Scroll (`ScrollController.ts`):** Sinkronkan `Lenis` dengan `GSAP ScrollTrigger` dalam satu *master timeline* (`ease: 'power2.inOut'`). Seluruh animasi wajib 100% *reversible* saat *scroll* naik/turun.
* **HUD Minimal (`Hud.ts`):** Indikator titik progres per zona (dapat diklik untuk lompat ke *scroll* target) dan tombol **"Skip Animation"** di pojok kanan atas yang memicu event `portfolio:skip-to-elegant`.
* **Debug Mode (`DebugPanel.ts`):** Muat `lil-gui` dan `stats.js` secara dinamis **hanya** jika `new URLSearchParams(window.location.search).get('debug') === 'true'`. Sediakan *slider* `yaw`, `dollyZ`, `fov`, dan tombol lompat zona.