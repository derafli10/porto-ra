import type {
  AchievementItem,
  ArchiveProject,
  ArchitectureDiagram,
  CaseStudy,
  FeaturedProject,
} from './portfolio-types'

/**
 * Entries still waiting for real content. Development builds show them with a "Draft"
 * label and production builds leave them out. Fill one in, then move it to
 * portfolio-data.ts. Years, results and links here are deliberately blank.
 *
 * These are functions so the bundler can see that production never uses them.
 */

const TO_WRITE = 'To be written.'

const draftCase = (architecture: ArchitectureDiagram): CaseStudy => ({
  problem: { en: `The problem this solved, and for whom. ${TO_WRITE}` },
  constraints: [{ en: `Cost, power, latency or space limits. ${TO_WRITE}` }],
  architecture,
  tradeoffs: [
    { choice: { en: 'What was chosen, and over what' }, reason: { en: `Why. ${TO_WRITE}` } },
  ],
  metrics: [{ label: { en: 'A measured result' }, value: 'To measure' }],
})

const LANES: ArchitectureDiagram['lanes'] = [
  { en: 'Hardware' },
  { en: 'Firmware' },
  { en: 'Interface' },
]

export const draftFeatured = (): readonly FeaturedProject[] => [
  {
    id: 'stm32-monitor',
    title: { en: 'Smart Health & Workspace Monitor' },
    tagline: { en: 'Pulse, room temperature and air quality on one small screen.' },
    year: 'Year',
    category: 'embedded-hardware',
    stack: ['STM32', 'C/C++', 'KiCad'],
    caseStudy: draftCase({
      lanes: LANES,
      nodes: [
        { id: 'pulse', lane: 0, row: 0, title: 'Pulse sensor' },
        { id: 'temp', lane: 0, row: 1, title: 'Temperature' },
        { id: 'air', lane: 0, row: 2, title: 'Air quality' },
        { id: 'mcu', lane: 1, row: 1, title: 'STM32F4', detail: 'C/C++' },
        { id: 'oled', lane: 2, row: 0, title: 'OLED screen' },
        { id: 'serial', lane: 2, row: 2, title: 'Serial log' },
      ],
      links: [
        { from: 'pulse', to: 'mcu' },
        { from: 'temp', to: 'mcu' },
        { from: 'air', to: 'mcu' },
        { from: 'mcu', to: 'oled' },
        { from: 'mcu', to: 'serial', label: 'UART' },
      ],
    }),
  },
  {
    id: 'homelab',
    title: { en: 'Homelab Self-Hosted Infrastructure' },
    tagline: { en: 'Self-hosted services on a small open-frame rack.' },
    year: 'Year',
    category: 'iot-homelab',
    stack: ['Proxmox', 'Docker'],
    caseStudy: draftCase({
      lanes: [{ en: 'Hardware' }, { en: 'Platform' }, { en: 'Services' }],
      nodes: [
        { id: 'nodes', lane: 0, row: 0, title: 'Mini PCs' },
        { id: 'switch', lane: 0, row: 1, title: 'Switch' },
        { id: 'proxmox', lane: 1, row: 0, title: 'Proxmox' },
        { id: 'docker', lane: 1, row: 1, title: 'Docker' },
        { id: 'services', lane: 2, row: 1, title: 'Services' },
      ],
      links: [
        { from: 'nodes', to: 'proxmox' },
        { from: 'switch', to: 'proxmox' },
        { from: 'proxmox', to: 'docker' },
        { from: 'docker', to: 'services' },
      ],
    }),
  },
  {
    id: 'sunseeker',
    title: { en: 'SunSeeker Dual-Axis Solar Tracker' },
    tagline: { en: 'A solar panel that turns on two axes to follow the sun.' },
    year: 'Year',
    category: 'embedded-hardware',
    stack: ['Stack'],
    caseStudy: draftCase({
      lanes: [{ en: 'Sensing' }, { en: 'Control' }, { en: 'Motion' }],
      nodes: [
        { id: 'light', lane: 0, row: 0, title: 'Light sensors' },
        { id: 'control', lane: 1, row: 0, title: 'Controller' },
        { id: 'pan', lane: 2, row: 0, title: 'Pan axis' },
        { id: 'tilt', lane: 2, row: 1, title: 'Tilt axis' },
      ],
      links: [
        { from: 'light', to: 'control' },
        { from: 'control', to: 'pan' },
        { from: 'control', to: 'tilt' },
      ],
    }),
  },
]

const archive = (
  index: number,
  category: ArchiveProject['category'],
  stack: readonly string[],
): ArchiveProject => ({
  id: `draft-${index}`,
  title: { en: `Project ${index}` },
  year: 'Year',
  category,
  summary: { en: 'One line on what it does and how.' },
  stack,
  // Placeholder targets, so the link buttons can be reviewed.
  repoUrl: '#',
  prototypeUrl: index % 2 === 0 ? '#' : undefined,
})

export const draftArchive = (): readonly ArchiveProject[] => [
  archive(1, 'software-fullstack', ['Language', 'Framework', 'Database']),
  archive(2, 'embedded-hardware', ['Microcontroller', 'Sensor']),
  archive(3, 'iot-homelab', ['Board', 'Protocol', 'Dashboard']),
  archive(4, 'software-fullstack', ['Language', 'Library']),
  archive(5, 'embedded-hardware', ['PCB', 'Firmware', 'Enclosure', 'Test rig']),
  archive(6, 'iot-homelab', ['Server', 'Containers']),
]

const achievement = (index: number, category: AchievementItem['category']): AchievementItem => ({
  id: `draft-${index}`,
  year: 'Year',
  category,
  title: { en: `Name of the ${category === 'research-lab' ? 'project or role' : category}` },
  issuer: { en: 'Organiser, level' },
  highlight: { en: 'Result or role' },
})

export const draftAchievements = (): readonly AchievementItem[] => [
  achievement(1, 'competition'),
  achievement(2, 'certification'),
  achievement(3, 'research-lab'),
  achievement(4, 'competition'),
]
