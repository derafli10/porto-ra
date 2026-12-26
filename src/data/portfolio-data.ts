import { draftAchievements, draftArchive, draftFeatured } from './portfolio-drafts'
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
  brand: { en: 'RAFLIZA.DEV' },
  name: 'Rafliza Ardiansa',
  role: {
    en: 'Software & Hardware Engineer',
    id: 'Software & Hardware Engineer',
    zh: '软件与硬件工程师',
  },
  study: {
    en: 'Applied Computer Engineering, IPB University',
    id: 'Applied Computer Engineering, IPB University',
    zh: '茂物农业大学 应用计算机工程',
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
  // Add cvUrl: '/cv/Rafliza_Ardiansa_CV.pdf' once that file exists.
  copy: {
    evil: {
      intro: {
        en: 'Writes the firmware, lays out the board, and builds the software that listens to it.',
        id: 'Menulis firmware, merancang papan sirkuit, dan membangun perangkat lunak yang membacanya.',
        zh: '编写固件，设计电路板，并构建与之通信的软件。',
      },
      log: [
        ['mcu', 'STM32, ESP32, FreeRTOS'],
        ['board', 'KiCad schematic and PCB'],
        ['bus', 'I2C, SPI, UART, CAN'],
        ['host', 'TypeScript, Python, Docker'],
      ],
      explore: { en: 'DUMP_PROJECTS.SH' },
      status: { en: 'ROOT_OVERRIDE // HARDWARE_DEBUG_ACTIVE' },
    },
    elegant: {
      intro: {
        en: 'Applied Computer Engineering student at IPB University building end-to-end embedded systems and web software.',
        id: 'Mahasiswa Applied Computer Engineering di IPB University yang membangun sistem embedded dan perangkat lunak web secara menyeluruh.',
        zh: '茂物农业大学应用计算机工程专业学生，构建端到端的嵌入式系统与 Web 软件。',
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
    items: ['STM32', 'ESP32', 'KiCad schematic and PCB', 'FreeRTOS', 'I2C, SPI, UART', 'CAN bus'],
  },
  {
    title: { en: 'Software & Systems', id: 'Software & Sistem', zh: '软件与系统' },
    items: ['TypeScript', 'C and C++', 'Python', 'Embedded Linux', 'Docker', 'REST and MQTT', 'Three.js'],
  },
  {
    title: { en: 'Lab & Instrumentation', id: 'Lab & Instrumentasi', zh: '实验室与仪器' },
    items: ['Oscilloscope', 'Logic analyzer', 'Digital multimeter', 'SMD rework'],
  },
]

/** The Contact section appears with the first entry here. */
export const CONTACT_LINKS: readonly ContactLink[] = []

export const CATEGORY_LABELS: Readonly<Record<ProjectCategory, LocalizedText>> = {
  'software-fullstack': { en: 'Software' },
  'embedded-hardware': { en: 'Hardware' },
  'iot-homelab': { en: 'Hybrid' },
}

export const ACHIEVEMENT_LABELS: Readonly<Record<AchievementCategory, LocalizedText>> = {
  competition: { en: 'Competition' },
  certification: { en: 'Certification' },
  'research-lab': { en: 'Research & Lab' },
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
    title: { en: 'Interactive 3D Web Portfolio' },
    tagline: { en: 'A 3D workspace you scroll through, which hands over to this page.' },
    year: '2026',
    category: 'software-fullstack',
    stack: ['TypeScript', 'Three.js', 'GSAP', 'Lenis', 'Vite'],
    caseStudy: {
      problem: {
        en: 'A portfolio for hardware and software work should show both. A heavy 3D page can do that, but it also turns away visitors who only have a minute.',
      },
      constraints: [
        { en: 'First load under 4.5 MB, including the 3D assets.' },
        { en: '60 FPS on desktop and at least 30 FPS on phones.' },
        { en: 'Large screen changes slower than 3 per second, for photosensitive visitors.' },
        { en: 'Usable by keyboard, with reduced motion, and without WebGL.' },
      ],
      architecture: {
        lanes: [{ en: 'Input' }, { en: 'Logic' }, { en: 'Output' }],
        nodes: [
          { id: 'scroll', lane: 0, row: 0, title: 'Scroll', detail: 'Lenis, ScrollTrigger' },
          { id: 'skip', lane: 0, row: 1, title: 'Skip button', detail: 'Works before the 3D' },
          { id: 'camera', lane: 1, row: 0, title: 'Camera path', detail: '9 keyframes' },
          { id: 'state', lane: 1, row: 1, title: 'State machine', detail: '6 states' },
          { id: 'room', lane: 2, row: 0, title: '3D room', detail: 'Three.js' },
          { id: 'page', lane: 2, row: 1, title: 'HTML profile', detail: 'No 3D code' },
        ],
        links: [
          { from: 'scroll', to: 'camera', label: '0 to 1' },
          { from: 'skip', to: 'state', label: 'event' },
          { from: 'camera', to: 'room', label: 'pose' },
          { from: 'state', to: 'room', label: 'pause' },
          { from: 'state', to: 'page', label: 'open' },
        ],
      },
      tradeoffs: [
        {
          choice: { en: 'Plain TypeScript instead of React' },
          reason: {
            en: 'The render loop and the scroll timeline already manage their own lifecycles. A virtual DOM would have been a third one to keep in step.',
          },
        },
        {
          choice: { en: 'Camera position calculated from scroll, not played as an animation' },
          reason: {
            en: 'Scrolling back retraces the path exactly, and resizing the window leaves nothing to rebuild. The cost is writing the easing by hand.',
          },
        },
        {
          choice: { en: '3D code loaded apart from the page' },
          reason: {
            en: 'Visitors can skip to the profile before Three.js arrives, and no WebGL starts unless they go back for it.',
          },
        },
      ],
      metrics: [
        { label: { en: 'WebGL calls while the profile is open' }, value: '0' },
        { label: { en: 'Window shapes where the monitor fills the view' }, value: '8 of 8 tested' },
        { label: { en: 'Redraws of the virtual desktop' }, value: '1 per second' },
        { label: { en: 'Redraws of the STM32 screen' }, value: '30 per second' },
      ],
    },
  },
]

const PUBLISHED_ARCHIVE: readonly ArchiveProject[] = []

const PUBLISHED_ACHIEVEMENTS: readonly AchievementItem[] = []

export const EDUCATION: Education = {
  institution: { en: 'IPB University, Vocational School' },
  program: { en: 'Applied Computer Engineering' },
  degree: { en: "Applied bachelor's degree (Sarjana Terapan)" },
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
