import { draftAchievements, draftArchive, draftFeatured } from './portfolio-drafts'
import { same } from './localized'
import type { LocalizedText } from './localized'
import type {
  AchievementCategory,
  AchievementItem,
  ArchiveProject,
  ContactLink,
  Education,
  FeaturedId,
  FeaturedProject,
  Hero,
  ProjectCategory,
  SkillGroup,
} from './portfolio-types'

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
    items: ['STM32', 'ESP32', { en: 'KiCad schematic and PCB', id: 'Skematik dan PCB KiCad', zh: 'KiCad 原理图与 PCB' }, 'FreeRTOS', 'I2C, SPI, UART', { en: 'CAN bus', id: 'CAN bus', zh: 'CAN 总线' }],
  },
  {
    title: { en: 'Software & Systems', id: 'Software & Sistem', zh: '软件与系统' },
    items: ['TypeScript', { en: 'C and C++', id: 'C dan C++', zh: 'C 与 C++' }, 'Python', { en: 'Embedded Linux', id: 'Embedded Linux', zh: '嵌入式 Linux' }, 'Docker', { en: 'REST and MQTT', id: 'REST dan MQTT', zh: 'REST 与 MQTT' }, 'Three.js'],
  },
  {
    title: { en: 'Web Development', id: 'Pengembangan Web', zh: 'Web 开发' },
    items: ['Next.js', 'PostgreSQL', 'Tailwind CSS', { en: 'Git and CI/CD', id: 'Git dan CI/CD', zh: 'Git 与 CI/CD' }],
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
    ],
  },
]

/** The Contact section appears with the first entry here. */
export const CONTACT_LINKS: readonly ContactLink[] = [
  { label: 'Email', text: 'raflizaardiansa10@gmail.com', href: 'mailto:raflizaardiansa10@gmail.com' },
  { label: 'LinkedIn', text: 'Muhammad Rafliza Ardiansa', href: 'https://www.linkedin.com/in/muhammad-rafliza-ardiansa-318184353' },
  { label: 'GitHub', text: 'github.com/derafli10', href: 'https://github.com/derafli10' },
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
  'portfolio-3d',
]

const PUBLISHED_FEATURED: readonly FeaturedProject[] = [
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
]

const PUBLISHED_ARCHIVE: readonly ArchiveProject[] = []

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
