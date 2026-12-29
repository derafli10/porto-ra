import { draftAchievements, draftArchive, draftFeatured } from './portfolio-drafts'
import { same } from './localized'
import type { LocalizedText } from './localized'
import type {
  AchievementCategory,
  AchievementItem,
  ArchiveProject,
  ContactLink,
  Education,
  Experience,
  FeaturedId,
  FeaturedProject,
  Hero,
  ProjectCategory,
  SkillGroup,
} from './portfolio-types'
import { SOFTWARE_CASES } from './portfolio-software'

/**
 * The single source for the profile: hero, skills, projects and achievements. Everything in this file is
 * published. Unfinished entries live in portfolio-drafts.ts, which only development
 * builds include; move an entry here once every field is true.
 */

export const HERO: Hero = {
  name: 'Rafliza Ardiansa',
  role: {
    en: 'Software & Hardware Engineer',
    id: 'Software & Hardware Engineer',
    zh: '软件与硬件工程师',
  },
  study: {
    en: 'Applied Computer Engineering student, IPB University',
    id: 'Mahasiswa Applied Computer Engineering, IPB University',
    zh: '茂物农业大学 应用计算机工程专业学生',
  },
  portrait: {
    src: '/images/potrait-hero.webp',
    width: 864,
    height: 1152,
    alt: {
      en: 'Rafliza Ardiansa in a dark suit and tie, beside a window',
      id: 'Rafliza Ardiansa mengenakan jas gelap dan dasi, di samping jendela',
      zh: 'Rafliza Ardiansa 身穿深色西装、系领带，站在窗边',
    },
  },
  cvUrl: '/cv/Rafliza_Ardiansa_CV.pdf',
  copy: {
    evil: {
      intro: {
        en: 'Writes the firmware, lays out the board, and builds the software that listens to it.',
        id: 'Menulis firmware, merancang papan sirkuit, dan membangun perangkat lunak yang membacanya.',
        zh: '编写固件，设计电路板，并构建与之通信的软件。',
      },
      log: [
        ['mcu', 'STM32, ESP32, FreeRTOS'],
        ['board', { en: 'KiCad schematic and PCB', id: 'Skematik dan PCB KiCad', zh: 'KiCad 原理图与 PCB' }],
        ['bus', 'I2C, SPI, UART, CAN'],
        ['host', 'TypeScript, Python, Docker'],
      ],
      explore: same('DUMP_PROJECTS.SH'),
      status: same('ROOT_OVERRIDE // HARDWARE_DEBUG_ACTIVE'),
    },
    elegant: {
      intro: {
        en: 'Builds embedded systems end to end, from the circuit board to the web software around it.',
        id: 'Membangun sistem embedded secara menyeluruh, dari papan sirkuit hingga perangkat lunak web di sekitarnya.',
        zh: '构建完整的嵌入式系统，从电路板到与之配套的 Web 软件。',
      },
      explore: { en: 'Explore projects', id: 'Lihat proyek', zh: '查看项目' },
      status: {
        en: 'Available for R&D and engineering roles',
        id: 'Terbuka untuk posisi R&D dan engineering',
        zh: '可应聘研发与工程岗位',
      },
    },
  },
}

/** PRD 03, section 1. */
export const SKILL_GROUPS: readonly SkillGroup[] = [
  {
    title: { en: 'Embedded & Hardware', id: 'Embedded & Hardware', zh: '嵌入式与硬件' },
    items: ['STM32', 'ESP32', { en: 'KiCad schematic and PCB', id: 'Skematik dan PCB KiCad', zh: 'KiCad 原理图与 PCB' }, 'FreeRTOS', 'I2C, SPI, UART', { en: 'CAN bus', id: 'CAN bus', zh: 'CAN 总线' }, { en: 'Analog circuit design', id: 'Desain rangkaian analog', zh: '模拟电路设计' }, 'LTspice'],
  },
  {
    title: { en: 'Software & Systems', id: 'Software & Sistem', zh: '软件与系统' },
    items: ['TypeScript', { en: 'C and C++', id: 'C dan C++', zh: 'C 与 C++' }, 'Python', { en: 'Embedded Linux', id: 'Embedded Linux', zh: '嵌入式 Linux' }, 'Docker', { en: 'REST and MQTT', id: 'REST dan MQTT', zh: 'REST 与 MQTT' }, 'Three.js'],
  },
  {
    title: { en: 'Web Development', id: 'Pengembangan Web', zh: 'Web 开发' },
    items: ['Next.js', 'PostgreSQL', 'PostGIS', 'Tailwind CSS', 'Nginx', { en: 'Git and CI/CD', id: 'Git dan CI/CD', zh: 'Git 与 CI/CD' }],
  },
  {
    title: { en: 'Networking & Security', id: 'Jaringan & Keamanan', zh: '网络与安全' },
    items: [
      { en: 'Computer networking', id: 'Jaringan komputer', zh: '计算机网络' },
      { en: 'System security', id: 'Keamanan sistem', zh: '系统安全' },
    ],
  },
  {
    title: { en: 'Lab & Instrumentation', id: 'Lab & Instrumentasi', zh: '实验室与仪器' },
    items: [
      { en: 'Oscilloscope', id: 'Osiloskop', zh: '示波器' },
      { en: 'Logic analyzer', id: 'Logic analyzer', zh: '逻辑分析仪' },
      { en: 'Digital multimeter', id: 'Multimeter digital', zh: '数字万用表' },
      { en: 'SMD rework', id: 'Rework SMD', zh: 'SMD 返修' },
      { en: 'Soldering', id: 'Menyolder', zh: '焊接' },
    ],
  },
]

/** The Contact section appears with the first entry here. */
export const CONTACT_LINKS: readonly ContactLink[] = [
  { label: 'Email', text: 'raflizaardiansa10@gmail.com', href: 'mailto:raflizaardiansa10@gmail.com' },
  { label: 'LinkedIn', text: 'Muhammad Rafliza Ardiansa', href: 'https://www.linkedin.com/in/muhammad-rafliza-ardiansa-318184353' },
  { label: 'GitHub', text: 'github.com/derafli10', href: 'https://github.com/derafli10' },
  { label: 'Instagram', text: '@raph.cpp', href: 'https://www.instagram.com/raph.cpp/' },
]

export const CATEGORY_LABELS: Readonly<Record<ProjectCategory, LocalizedText>> = {
  'software-fullstack': { en: 'Software', id: 'Software', zh: '软件' },
  'embedded-hardware': { en: 'Hardware', id: 'Hardware', zh: '硬件' },
  'iot-homelab': { en: 'Hybrid', id: 'Hibrida', zh: '软硬结合' },
}

export const ACHIEVEMENT_LABELS: Readonly<Record<AchievementCategory, LocalizedText>> = {
  competition: { en: 'Competition', id: 'Kompetisi', zh: '竞赛' },
  certification: { en: 'Certification', id: 'Sertifikasi', zh: '认证' },
  'research-lab': { en: 'Research & Lab', id: 'Riset & Lab', zh: '科研与实验室' },
}

const FEATURED_ORDER: readonly FeaturedId[] = [
  'stm32-monitor',
  'homelab',
  'sunseeker',
  'sekitarku',
  'hexis',
  'stoa-academy',
  'studenthub',
  'portfolio-3d',
]

const PUBLISHED_FEATURED: readonly FeaturedProject[] = [
  ...SOFTWARE_CASES,
  {
    id: 'portfolio-3d',
    title: { en: 'Interactive 3D Web Portfolio', id: 'Portofolio Web 3D Interaktif', zh: '交互式 3D 网页作品集' },
    tagline: { en: 'A 3D workspace you scroll through, which hands over to this page.', id: 'Ruang kerja 3D yang dijelajahi dengan scroll, lalu berlanjut ke halaman ini.', zh: '一个可滚动浏览的 3D 工作台，最后过渡到本页面。' },
    year: '2026',
    category: 'software-fullstack',
    stack: ['TypeScript', 'Three.js', 'GSAP', 'Lenis', 'Vite'],
    repoUrl: 'https://github.com/derafli10/porto-ra',
    caseStudy: {
      problem: {
        en: 'A portfolio for hardware and software work should show both. A heavy 3D page can do that, but it also turns away visitors who only have a minute.',
        id: 'Portofolio untuk karya hardware dan software seharusnya menampilkan keduanya. Halaman 3D yang berat bisa melakukannya, tetapi juga membuat pengunjung yang hanya punya waktu semenit pergi.',
        zh: '展示软硬件作品的作品集应当两者兼顾。厚重的 3D 页面可以做到，却也会劝退只有一分钟时间的访客。',
      },
      constraints: [
        { en: 'First load under 4.5 MB, including the 3D assets.', id: 'Pemuatan awal di bawah 4,5 MB, termasuk aset 3D.', zh: '首次加载小于 4.5 MB，包括 3D 资源。' },
        { en: '60 FPS on desktop and at least 30 FPS on phones.', id: '60 FPS di desktop dan minimal 30 FPS di ponsel.', zh: '桌面端 60 FPS，手机端至少 30 FPS。' },
        { en: 'Large screen changes slower than 3 per second, for photosensitive visitors.', id: 'Perubahan besar di layar kurang dari 3 kali per detik, demi pengunjung yang peka cahaya.', zh: '大面积画面变化每秒少于 3 次，照顾光敏感访客。' },
        { en: 'Usable by keyboard, with reduced motion, and without WebGL.', id: 'Bisa dipakai dengan keyboard, dengan gerakan dikurangi, dan tanpa WebGL.', zh: '支持键盘操作、减弱动态效果，并可在没有 WebGL 时使用。' },
      ],
      architecture: {
        lanes: [{ en: 'Input', id: 'Input', zh: '输入' }, { en: 'Logic', id: 'Logika', zh: '逻辑' }, { en: 'Output', id: 'Output', zh: '输出' }],
        nodes: [
          { id: 'scroll', lane: 0, row: 0, title: { en: 'Scroll', id: 'Scroll', zh: '滚动' }, detail: 'Lenis, ScrollTrigger' },
          { id: 'skip', lane: 0, row: 1, title: { en: 'Skip button', id: 'Tombol lewati', zh: '跳过按钮' }, detail: { en: 'Works before the 3D', id: 'Aktif sebelum 3D', zh: '先于 3D 可用' } },
          { id: 'camera', lane: 1, row: 0, title: { en: 'Camera path', id: 'Jalur kamera', zh: '镜头路径' }, detail: { en: '9 keyframes', id: '9 keyframe', zh: '9 个关键帧' } },
          { id: 'state', lane: 1, row: 1, title: { en: 'State machine', id: 'State machine', zh: '状态机' }, detail: { en: '6 states', id: '6 status', zh: '6 种状态' } },
          { id: 'room', lane: 2, row: 0, title: { en: '3D room', id: 'Ruang 3D', zh: '3D 房间' }, detail: 'Three.js' },
          { id: 'page', lane: 2, row: 1, title: { en: 'HTML profile', id: 'Profil HTML', zh: 'HTML 主页' }, detail: { en: 'No 3D code', id: 'Tanpa kode 3D', zh: '不含 3D 代码' } },
        ],
        links: [
          { from: 'scroll', to: 'camera', label: { en: '0 to 1', id: '0 ke 1', zh: '0 到 1' } },
          { from: 'skip', to: 'state', label: { en: 'event', id: 'event', zh: '事件' } },
          { from: 'camera', to: 'room', label: { en: 'pose', id: 'pose', zh: '姿态' } },
          { from: 'state', to: 'room', label: { en: 'pause', id: 'jeda', zh: '暂停' } },
          { from: 'state', to: 'page', label: { en: 'open', id: 'buka', zh: '打开' } },
        ],
      },
      tradeoffs: [
        {
          choice: { en: 'Plain TypeScript instead of React', id: 'TypeScript murni, bukan React', zh: '使用纯 TypeScript，而非 React' },
          reason: {
            en: 'The render loop and the scroll timeline already manage their own lifecycles. A virtual DOM would have been a third one to keep in step.',
            id: 'Render loop dan alur scroll sudah mengatur siklus hidupnya sendiri. Virtual DOM hanya akan menambah satu lagi yang harus diselaraskan.',
            zh: '渲染循环和滚动时间线已各自管理生命周期，虚拟 DOM 只会再增加一个需要同步的部分。',
          },
        },
        {
          choice: { en: 'Camera position calculated from scroll, not played as an animation', id: 'Posisi kamera dihitung dari scroll, bukan diputar sebagai animasi', zh: '镜头位置由滚动计算得出，而不是播放动画' },
          reason: {
            en: 'Scrolling back retraces the path exactly, and resizing the window leaves nothing to rebuild. The cost is writing the easing by hand.',
            id: 'Scroll balik menelusuri jalur yang persis sama, dan mengubah ukuran jendela tidak perlu membangun ulang apa pun. Konsekuensinya, easing harus ditulis sendiri.',
            zh: '向回滚动会精确地沿原路返回，调整窗口大小也无需重建任何内容。代价是需要手写缓动函数。',
          },
        },
        {
          choice: { en: '3D code loaded apart from the page', id: 'Kode 3D dimuat terpisah dari halaman', zh: '3D 代码与页面分开加载' },
          reason: {
            en: 'Visitors can skip to the profile before Three.js arrives, and no WebGL starts unless they go back for it.',
            id: 'Pengunjung bisa langsung ke profil sebelum Three.js selesai dimuat, dan WebGL tidak berjalan kecuali mereka kembali ke tampilan 3D.',
            zh: '访客可以在 Three.js 加载完成前直接跳到个人主页，除非返回 3D 场景，否则不会启动 WebGL。',
          },
        },
      ],
      metrics: [
        { label: { en: 'WebGL calls while the profile is open', id: 'Panggilan WebGL saat profil terbuka', zh: '打开个人主页时的 WebGL 调用次数' }, value: '0' },
        { label: { en: 'Window shapes where the monitor fills the view', id: 'Bentuk jendela yang terisi penuh oleh monitor', zh: '显示器可铺满视图的窗口比例' }, value: { en: '8 of 8 tested', id: '8 dari 8 diuji', zh: '已测 8 种，全部通过' } },
        { label: { en: 'Redraws of the virtual desktop', id: 'Penggambaran ulang desktop virtual', zh: '虚拟桌面重绘频率' }, value: { en: '1 per second', id: '1 per detik', zh: '每秒 1 次' } },
        { label: { en: 'Redraws of the STM32 screen', id: 'Penggambaran ulang layar STM32', zh: 'STM32 屏幕重绘频率' }, value: { en: '30 per second', id: '30 per detik', zh: '每秒 30 次' } },
      ],
    },
  },
  {
    id: 'sunseeker',
    title: { en: 'SunSeeker Solar Tracker', id: 'Pelacak Surya SunSeeker', zh: 'SunSeeker 太阳能追踪器' },
    tagline: {
      en: 'A solar panel that follows the sun from east to west, with no microcontroller and no code.',
      id: 'Panel surya yang mengikuti matahari dari timur ke barat, tanpa mikrokontroler dan tanpa kode.',
      zh: '一块自东向西追踪太阳的太阳能板，不用单片机，也不写一行代码。',
    },
    year: '2026',
    category: 'embedded-hardware',
    stack: ['LM393', 'GL5528 LDR', 'DRV8833', 'TP4056', 'LTspice'],
    caseStudy: {
      problem: {
        en: 'A fixed panel loses output as the sun moves, and most low-cost trackers need a microcontroller and firmware, which makes them harder to copy. SunSeeker does the job with analog parts only. Electronics course project at IPB, team of four, which I led.',
        id: 'Panel yang diam kehilangan daya saat matahari bergeser, dan kebanyakan pelacak murah butuh mikrokontroler serta firmware, sehingga lebih sulit ditiru. SunSeeker mengerjakannya hanya dengan komponen analog. Proyek mata kuliah Elektronika di IPB, tim empat orang yang saya pimpin.',
        zh: '固定的太阳能板会随太阳移动而损失发电量，而多数低成本追踪器需要单片机和固件，不易复制。SunSeeker 只用模拟元件完成追踪。这是 IPB 电子学课程项目，四人团队，由我担任组长。',
      },
      constraints: [
        { en: 'No microcontroller: light sensors, comparators and diode logic only.', id: 'Tanpa mikrokontroler: hanya sensor cahaya, komparator, dan logika dioda.', zh: '不用单片机：只用光敏电阻、比较器和二极管逻辑。' },
        { en: 'Runs on one 3.7 V Li-ion cell, charged by the panel through a TP4056 module.', id: 'Berjalan dengan satu baterai Li-ion 3,7 V yang diisi panel lewat modul TP4056.', zh: '由一节 3.7 V 锂电池供电，太阳能板通过 TP4056 模块为其充电。' },
        { en: 'The motor moves only when needed, and ignores passing shadows and thin clouds.', id: 'Motor hanya bergerak bila perlu dan mengabaikan bayangan atau awan tipis yang lewat.', zh: '电机只在需要时转动，忽略短暂掠过的阴影和薄云。' },
        { en: 'Cheap to build, with a casing made from reused materials.', id: 'Murah dibuat, dengan casing dari bahan bekas.', zh: '成本低，外壳使用回收材料制作。' },
      ],
      architecture: {
        lanes: [
          { en: 'Sensing', id: 'Sensor', zh: '感知' },
          { en: 'Control', id: 'Kendali', zh: '控制' },
          { en: 'Output', id: 'Output', zh: '输出' },
        ],
        nodes: [
          { id: 'ldr', lane: 0, row: 0, title: { en: 'East/west LDRs', id: 'LDR timur/barat', zh: '东/西光敏电阻' }, detail: { en: 'RC filter, 1 s', id: 'Filter RC, 1 s', zh: 'RC 滤波 1 秒' } },
          { id: 'dusk', lane: 0, row: 1, title: { en: 'Dusk LDR', id: 'LDR senja', zh: '黄昏光敏电阻' } },
          { id: 'cmp', lane: 1, row: 0, title: { en: 'Comparators', id: 'Komparator', zh: '比较器' }, detail: { en: '2 × LM393', id: '2 × LM393', zh: '2 × LM393' } },
          { id: 'night', lane: 1, row: 1, title: { en: 'Dusk detector', id: 'Detektor senja', zh: '黄昏检测' }, detail: { en: 'Ref 1.18 V', id: 'Ref 1,18 V', zh: '参考 1.18 V' } },
          { id: 'motor', lane: 2, row: 0, title: { en: 'DC motor', id: 'Motor DC', zh: '直流电机' }, detail: { en: 'DRV8833, ±60°', id: 'DRV8833, ±60°', zh: 'DRV8833，±60°' } },
          { id: 'led', lane: 2, row: 1, title: { en: 'LED lamp', id: 'Lampu LED', zh: 'LED 灯' } },
        ],
        links: [
          { from: 'ldr', to: 'cmp', label: 'ΔV' },
          { from: 'dusk', to: 'night' },
          { from: 'cmp', to: 'motor', label: 'IN1/IN2' },
          { from: 'night', to: 'motor', label: { en: 'east', id: 'timur', zh: '向东' } },
          { from: 'night', to: 'led' },
        ],
      },
      tradeoffs: [
        {
          choice: { en: 'Analog comparators instead of a microcontroller', id: 'Komparator analog, bukan mikrokontroler', zh: '使用模拟比较器，而非单片机' },
          reason: {
            en: 'Nothing to program, fewer parts and easy to copy. The cost is that thresholds live in hardware, so tuning means turning a trimpot.',
            id: 'Tidak ada yang perlu diprogram, komponennya lebih sedikit, dan mudah ditiru. Konsekuensinya, ambang batas ada di perangkat keras, sehingga penyetelan dilakukan dengan memutar trimpot.',
            zh: '无需编程，元件更少，易于复制。代价是阈值固化在硬件中，调整只能靠旋转微调电位器。',
          },
        },
        {
          choice: { en: 'RC filter with a time constant of about 1 second', id: 'Filter RC dengan konstanta waktu sekitar 1 detik', zh: '时间常数约 1 秒的 RC 滤波' },
          reason: {
            en: 'Short shadows no longer move the panel. It reacts more slowly, which is fine because the sun moves slowly.',
            id: 'Bayangan singkat tidak lagi menggerakkan panel. Responsnya jadi lebih lambat, dan itu wajar karena matahari bergeser perlahan.',
            zh: '短暂的阴影不再使面板转动。响应变慢，但太阳本就移动缓慢，因此可以接受。',
          },
        },
        {
          choice: { en: 'Hysteresis from 1.5 MΩ positive feedback', id: 'Histeresis dari umpan balik positif 1,5 MΩ', zh: '通过 1.5 MΩ 正反馈实现迟滞' },
          reason: {
            en: 'Stops the motor from jittering back and forth near the balance point, which saves the battery. The panel can sit slightly off-angle inside the dead band.',
            id: 'Mencegah motor bergetar maju mundur di dekat titik seimbang sehingga baterai lebih hemat. Panel bisa sedikit melenceng selama masih di dalam zona mati.',
            zh: '防止电机在平衡点附近来回抖动，节省电池电量。代价是面板在死区内可能略有偏角。',
          },
        },
        {
          choice: { en: 'One axis, east to west', id: 'Satu sumbu, timur ke barat', zh: '单轴，东西方向' },
          reason: {
            en: 'Near the equator the sun mostly crosses east to west, so one motor covers most of the gain at half the parts.',
            id: 'Di dekat khatulistiwa, matahari sebagian besar bergerak dari timur ke barat, sehingga satu motor sudah mencakup sebagian besar manfaatnya dengan separuh komponen.',
            zh: '在赤道附近，太阳主要自东向西移动，因此一台电机即可获得大部分收益，元件数量减半。',
          },
        },
      ],
      metrics: [
        { label: { en: 'Functional tests passed', id: 'Uji fungsional yang lulus', zh: '通过的功能测试' }, value: { en: '6 of 6', id: '6 dari 6', zh: '6 项全部通过' } },
        { label: { en: 'Motor starts at a sensor difference of', id: 'Motor mulai bergerak pada selisih sensor', zh: '电机启动时的传感器电压差' }, value: '≥ 0.06 V' },
        { label: { en: 'Motor stops at a sensor difference of', id: 'Motor berhenti pada selisih sensor', zh: '电机停止时的传感器电压差' }, value: '≤ 0.02 V' },
        { label: { en: 'Longest shadow ignored', id: 'Bayangan terlama yang diabaikan', zh: '可忽略的最长阴影' }, value: { en: '1.5 seconds', id: '1,5 detik', zh: '1.5 秒' } },
      ],
    },
  },
  {
    id: 'sekitarku',
    title: same('Sekitarku'),
    tagline: {
      en: 'A web platform that helps people find small local businesses near them.',
      id: 'Platform web yang membantu orang menemukan UMKM di sekitar mereka.',
      zh: '一个帮助人们找到附近本地小商家的网络平台。',
    },
    year: '2026',
    category: 'software-fullstack',
    stack: ['Next.js', 'TypeScript', 'PostgreSQL', 'PostGIS', 'Prisma', 'Nginx', 'Docker'],
    caseStudy: {
      problem: {
        en: 'Fewer than 1 in 5 Indonesian small businesses has a proper online presence (Ministry of Cooperatives and SMEs, 2025), and marketplaces sort by price and sales, not by distance. Sekitarku lets shoppers find shops close by and gives owners a dashboard to run their storefront. Vocational high school final project in a team of six, where I was the only engineer: I planned, designed and built the whole platform, while the other five handled finance, QA, marketing and more.',
        id: 'Kurang dari 1 dari 5 UMKM Indonesia yang punya kehadiran digital memadai (Kementerian Koperasi dan UKM, 2025), dan marketplace mengurutkan berdasarkan harga dan penjualan, bukan jarak. Sekitarku membantu konsumen menemukan toko terdekat dan memberi pemilik usaha dasbor untuk mengelola etalasenya. Proyek tugas akhir SMK dalam tim enam orang, dengan saya sebagai satu-satunya engineer: saya merencanakan, merancang, dan membangun seluruh platform, sementara lima anggota lain menangani keuangan, QA, pemasaran, dan lainnya.',
        zh: '印尼不到五分之一的中小微企业拥有完善的线上形象（印尼合作社与中小企业部，2025），而电商平台按价格和销量排序，而非距离。Sekitarku 让消费者找到附近的店铺，并为店主提供管理店面的后台。这是职业高中的毕业项目，团队共六人，我是唯一的工程师：整个平台由我规划、设计并开发，其余五人负责财务、测试、市场等工作。',
      },
      constraints: [
        { en: 'Three roles in one account system: shopper, shop owner and admin.', id: 'Tiga peran dalam satu sistem akun: konsumen, pemilik toko, dan admin.', zh: '一个账户体系中包含三种角色：消费者、店主和管理员。' },
        { en: 'Search by radius, with shops sorted by real distance.', id: 'Pencarian berdasarkan radius, dengan toko diurutkan menurut jarak sebenarnya.', zh: '按半径搜索，并按实际距离对店铺排序。' },
        { en: 'One small server for the app and the database, on a student budget.', id: 'Satu server kecil untuk aplikasi dan database, dengan anggaran pelajar.', zh: '应用和数据库共用一台小型服务器，预算有限。' },
        { en: 'From roadmap to production release in about three months.', id: 'Dari roadmap hingga rilis produksi dalam sekitar tiga bulan.', zh: '从路线图到正式上线约三个月。' },
      ],
      architecture: {
        lanes: [
          { en: 'Client', id: 'Klien', zh: '客户端' },
          { en: 'Server', id: 'Server', zh: '服务器' },
          { en: 'Data', id: 'Data', zh: '数据' },
        ],
        nodes: [
          { id: 'browser', lane: 0, row: 0, title: { en: 'Browser', id: 'Browser', zh: '浏览器' }, detail: 'Geolocation API' },
          { id: 'map', lane: 0, row: 1, title: { en: 'Leaflet map', id: 'Peta Leaflet', zh: 'Leaflet 地图' } },
          { id: 'app', lane: 1, row: 0, title: { en: 'Next.js app', id: 'Aplikasi Next.js', zh: 'Next.js 应用' }, detail: 'Nginx, PM2' },
          { id: 'auth', lane: 1, row: 1, title: { en: 'Auth', id: 'Autentikasi', zh: '身份验证' }, detail: 'JWT, Argon2id' },
          { id: 'db', lane: 2, row: 0, title: 'PostgreSQL', detail: 'PostGIS, Docker' },
          { id: 'files', lane: 2, row: 1, title: 'Uploadthing', detail: { en: 'Images', id: 'Gambar', zh: '图片' } },
        ],
        links: [
          { from: 'browser', to: 'app', label: 'HTTPS' },
          { from: 'map', to: 'app', label: 'lat/lng' },
          { from: 'app', to: 'db', label: 'Prisma' },
          { from: 'auth', to: 'db', label: { en: 'tokens', id: 'token', zh: '令牌' } },
          { from: 'app', to: 'files', label: { en: 'upload', id: 'unggah', zh: '上传' } },
        ],
      },
      tradeoffs: [
        {
          choice: { en: 'Distance computed by PostGIS, not in application code', id: 'Jarak dihitung oleh PostGIS, bukan di kode aplikasi', zh: '由 PostGIS 计算距离，而非应用代码' },
          reason: {
            en: 'The database filters by radius and sorts by distance in one query, with a spatial index. The cost is a database with the extension, which ruled out the simplest hosted options.',
            id: 'Database menyaring berdasarkan radius dan mengurutkan berdasarkan jarak dalam satu query, dengan indeks spasial. Konsekuensinya, butuh database dengan ekstensi itu, sehingga pilihan hosting paling sederhana tidak bisa dipakai.',
            zh: '数据库在一次查询中借助空间索引完成半径筛选和距离排序。代价是需要支持该扩展的数据库，因而无法使用最简单的托管方案。',
          },
        },
        {
          choice: { en: 'A self-managed server instead of a managed platform', id: 'Server dikelola sendiri, bukan platform terkelola', zh: '自行管理服务器，而非托管平台' },
          reason: {
            en: 'Full control over PostGIS, Nginx rate limits and TLS at a low monthly cost. Security updates and monitoring became the team’s job.',
            id: 'Kendali penuh atas PostGIS, batas laju Nginx, dan TLS dengan biaya bulanan rendah. Pembaruan keamanan dan pemantauan menjadi tanggung jawab tim.',
            zh: '以较低的月费完全掌控 PostGIS、Nginx 限流和 TLS。代价是安全更新和监控需要团队自己负责。',
          },
        },
        {
          choice: { en: 'Reviews wait for admin approval', id: 'Ulasan menunggu persetujuan admin', zh: '评价需经管理员审核' },
          reason: {
            en: 'Keeps fake and abusive reviews off shop pages. Reviews no longer appear at once, so testing showed a clear confirmation was needed.',
            id: 'Mencegah ulasan palsu dan kasar tampil di halaman toko. Ulasan jadi tidak langsung muncul, sehingga pengujian menunjukkan perlunya konfirmasi yang jelas.',
            zh: '防止虚假和恶意评价出现在店铺页面。评价不再即时显示，因此测试表明需要明确的提交确认。',
          },
        },
        {
          choice: { en: 'Short-lived tokens with refresh-token rotation', id: 'Token berumur pendek dengan rotasi refresh token', zh: '短期令牌配合刷新令牌轮换' },
          reason: {
            en: 'A stolen refresh token is caught when it is reused, and tokens are stored only as hashes. It costs more authentication code than a single long session.',
            id: 'Refresh token yang dicuri ketahuan saat dipakai ulang, dan token hanya disimpan sebagai hash. Konsekuensinya, kode autentikasi lebih banyak dibanding satu sesi panjang.',
            zh: '被盗的刷新令牌在重复使用时会被识别，且令牌只以哈希形式存储。代价是认证代码比单一长会话更多。',
          },
        },
      ],
      metrics: [
        { label: { en: 'Acceptance scenarios passed, by 3 testers outside the team', id: 'Skenario UAT yang lulus, oleh 3 penguji di luar tim', zh: '由 3 名团队外测试者执行的验收场景通过数' }, value: { en: '14 of 14', id: '14 dari 14', zh: '14 项全部通过' } },
        { label: { en: 'Minor bugs found in testing and fixed', id: 'Bug minor yang ditemukan saat uji dan diperbaiki', zh: '测试中发现并修复的小问题' }, value: '2' },
        { label: { en: 'Data models, with a spatial index for location', id: 'Model data, dengan indeks spasial untuk lokasi', zh: '数据模型数量（含位置空间索引）' }, value: '20+' },
        { label: { en: 'Average booklet survey score (scale 1 to 4)', id: 'Rata-rata survei booklet (skala 1 sampai 4)', zh: '宣传册调查平均分（1 至 4 分）' }, value: { en: '3.85', id: '3,85', zh: '3.85' } },
      ],
    },
  },
]

const PUBLISHED_ARCHIVE: readonly ArchiveProject[] = [
  {
    id: 'smart-home-monitor',
    title: same('Smart Home Monitor'),
    year: '2026',
    category: 'iot-homelab',
    inProgress: true,
    summary: {
      en: 'An ESP32 meant to report room temperature, light and distance to a web dashboard that can also switch it on from afar. So far the light sensor reads on a breadboard and the dashboard is connected to its database.',
      id: 'ESP32 yang dirancang mengirim suhu ruangan, cahaya, dan jarak ke dasbor web yang juga bisa menyalakannya dari jauh. Sejauh ini sensor cahaya sudah terbaca di breadboard dan dasbor sudah terhubung ke database.',
      zh: '一块 ESP32，计划将室温、光照和距离数据发送到网页仪表盘，并可通过仪表盘远程开启设备。目前光敏传感器已在面包板上读数，仪表盘已连接数据库。',
    },
    stack: ['ESP32', 'DHT11', 'Next.js', 'Neon Postgres'],
  },
]

const PUBLISHED_ACHIEVEMENTS: readonly AchievementItem[] = [
  {
    id: 'lks-web-technologies-2025',
    year: '2025',
    category: 'competition',
    title: {
      en: 'LKS Student Skills Competition, Web Technologies',
      id: 'Lomba Kompetensi Siswa (LKS) Web Technologies',
      zh: '学生技能竞赛（LKS）网页技术',
    },
    issuer: {
      en: 'West Java Education Office, Bekasi Regency level',
      id: 'Disdik Jawa Barat, tingkat Kabupaten Bekasi',
      zh: '西爪哇教育厅，勿加泗县级',
    },
    highlight: { en: '1st place', id: 'Juara 1', zh: '第一名' },
  },
]

export const EXPERIENCE: readonly Experience[] = [
  {
    role: { en: 'IT Support Technician Intern', id: 'IT Support Technician (Magang)', zh: 'IT 支持技术员（实习）' },
    organization: 'PT Kiyokuni Indonesia',
    years: { en: 'June to September 2025', id: 'Juni sampai September 2025', zh: '2025 年 6 月至 9 月' },
    points: [
      {
        en: 'Gave first-line support to staff, finding and fixing hardware, software and network problems.',
        id: 'Memberi dukungan teknis lini pertama kepada karyawan, mencari dan memperbaiki masalah perangkat keras, perangkat lunak, dan jaringan.',
        zh: '为员工提供一线技术支持，排查并解决硬件、软件和网络问题。',
      },
      {
        en: 'Installed, configured and maintained computers, printers and other office devices.',
        id: 'Memasang, mengonfigurasi, dan merawat komputer, printer, dan perangkat kantor lainnya.',
        zh: '安装、配置和维护电脑、打印机及其他办公设备。',
      },
      {
        en: 'Watched network connections and troubleshot outages to keep downtime short.',
        id: 'Memantau koneksi jaringan dan menangani gangguan supaya downtime tetap singkat.',
        zh: '监控网络连接并排除故障，缩短停机时间。',
      },
      {
        en: 'Managed user accounts, access rights and the IT asset inventory under company policy.',
        id: 'Mengelola akun pengguna, hak akses, dan inventaris aset IT sesuai kebijakan perusahaan.',
        zh: '按公司政策管理用户账户、访问权限和 IT 资产清单。',
      },
      {
        en: "Wrote up problems and their fixes for the IT team, and helped with system upgrades.",
        id: 'Mendokumentasikan masalah dan solusinya untuk tim IT, serta membantu upgrade sistem.',
        zh: '为 IT 团队记录问题及解决方法，并协助系统升级。',
      },
    ],
  },
]

export const EDUCATION: Education = {
  institution: { en: 'IPB University, Vocational School', id: 'IPB University, Sekolah Vokasi', zh: '茂物农业大学 职业学院' },
  program: { en: 'Applied Computer Engineering', id: 'Applied Computer Engineering', zh: '应用计算机工程' },
  degree: { en: "Applied bachelor's degree (Sarjana Terapan)", id: 'Sarjana Terapan', zh: '应用型本科（Sarjana Terapan）' },
  years: { en: '2026 to present', id: '2026 sampai sekarang', zh: '2026 年至今' },
  // Add the years, focus and lab work here.
  notes: [],
}

/** The DEV constant lets the bundler drop the drafts file from production entirely. */
function withDrafts<T extends { draft?: boolean }>(
  published: readonly T[],
  drafts: readonly T[],
): readonly T[] {
  return [...published, ...drafts.map((entry) => ({ ...entry, draft: true }))]
}

export const FEATURED_PROJECTS: readonly FeaturedProject[] = [
  ...withDrafts(PUBLISHED_FEATURED, import.meta.env.DEV ? draftFeatured() : []),
].sort((a, b) => FEATURED_ORDER.indexOf(a.id) - FEATURED_ORDER.indexOf(b.id))

export const ARCHIVE_PROJECTS = withDrafts(
  PUBLISHED_ARCHIVE,
  import.meta.env.DEV ? draftArchive() : [],
)

export const ACHIEVEMENTS = withDrafts(
  PUBLISHED_ACHIEVEMENTS,
  import.meta.env.DEV ? draftAchievements() : [],
)

export function findFeatured(id: FeaturedId): FeaturedProject | undefined {
  return FEATURED_PROJECTS.find((project) => project.id === id)
}
