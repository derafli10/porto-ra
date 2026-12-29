import type { Theme } from '../core/theme'
import type { LocalizedText, TermText } from './localized'

/** PRD 04's categories. Labels are in CATEGORY_LABELS. */
export type ProjectCategory = 'embedded-hardware' | 'software-fullstack' | 'iot-homelab'

export type FeaturedId =
  | 'stm32-monitor'
  | 'homelab'
  | 'sunseeker'
  | 'sekitarku'
  | 'hexis'
  | 'stoa-academy'
  | 'studenthub'
  | 'portfolio-3d'

export interface DiagramNode {
  id: string
  /** Column, left to right. */
  lane: 0 | 1 | 2
  /** Position within the lane, from the top. */
  row: number
  /** Up to 16 characters in each language, so it also fits the small version. */
  title: TermText
  detail?: TermText
}

export interface DiagramLink {
  from: string
  to: string
  /** Up to 8 characters: the protocol or signal. */
  label?: TermText
}

export interface ArchitectureDiagram {
  lanes: readonly [LocalizedText, LocalizedText, LocalizedText]
  nodes: readonly DiagramNode[]
  links: readonly DiagramLink[]
}

export interface CaseStudy {
  problem: LocalizedText
  constraints: readonly LocalizedText[]
  architecture: ArchitectureDiagram
  tradeoffs: readonly { choice: LocalizedText; reason: LocalizedText }[]
  /** Measured results only. */
  metrics: readonly { label: LocalizedText; value: TermText }[]
}

interface ProjectBase {
  title: LocalizedText
  year: string
  category: ProjectCategory
  stack: readonly string[]
  repoUrl?: string
  prototypeUrl?: string
  /** Set for entries from portfolio-drafts.ts. Never set this by hand. */
  draft?: boolean
  /** Published but not finished: shows an "In progress" label. */
  inProgress?: boolean
}

export interface FeaturedProject extends ProjectBase {
  id: FeaturedId
  tagline: LocalizedText
  caseStudy: CaseStudy
}

export interface ArchiveProject extends ProjectBase {
  id: string
  summary: LocalizedText
}

export type AchievementCategory = 'competition' | 'certification' | 'research-lab'

export interface AchievementItem {
  id: string
  year: string
  category: AchievementCategory
  title: LocalizedText
  /** Organiser and level, for example "Ministry of Education, national". */
  issuer: LocalizedText
  /** Result or role. */
  highlight: LocalizedText
  draft?: boolean
}

/** A job or internship. Projects done at school belong in the project lists instead. */
export interface Experience {
  role: LocalizedText
  organization: string
  years: LocalizedText
  points: readonly LocalizedText[]
}

export interface Education {
  institution: LocalizedText
  program: LocalizedText
  degree: LocalizedText
  years?: LocalizedText
  notes: readonly LocalizedText[]
}

/** PRD 05, section 4: the same person in two tones. */
export interface HeroCopy {
  intro: LocalizedText
  /** Name and value pairs, set like a boot log. */
  log?: readonly (readonly [name: string, value: TermText])[]
  explore: LocalizedText
  status: LocalizedText
}

export interface Hero {
  name: string
  role: LocalizedText
  study: LocalizedText
  portrait: { src: string; width: number; height: number; alt: LocalizedText }
  /** Path of the PDF. Its buttons stay hidden without it. */
  cvUrl?: string
  copy: Readonly<Record<Theme, HeroCopy>>
}

export interface SkillGroup {
  title: LocalizedText
  items: readonly TermText[]
}

export interface ContactLink {
  label: string
  text: string
  /** `mailto:` or `https:`. */
  href: string
}
