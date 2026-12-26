import { draftAchievements, draftArchive, draftFeatured } from './portfolio-drafts'
import type { LocalizedText } from './localized'
import type {
  AchievementCategory,
  AchievementItem,
  ArchiveProject,
  Education,
  FeaturedId,
  FeaturedProject,
  ProjectCategory,
} from './portfolio-types'

/**
 * The single source for projects, education and achievements. Everything in this file is
 * published. Unfinished entries live in portfolio-drafts.ts, which only development
 * builds include; move an entry here once every field is true.
 */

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
