import type { HotspotId } from '../core/hotspots'
import type { LocalizedText } from './localized'
import type { FeaturedId } from './portfolio-types'

export interface HotspotContent {
  label: LocalizedText
  title: LocalizedText
  summary: LocalizedText
  tags: readonly string[]
  /** Its button appears once that case study is published. */
  caseStudy: FeaturedId
}

export const HOTSPOT_CONTENT: Readonly<Record<HotspotId, HotspotContent>> = {
  // Placeholder: replace the hostname and services with the real homelab, and add
  // uptime once there is a true figure to show.
  homelab: {
    label: { en: 'Homelab', id: 'Homelab', zh: '家庭实验室' },
    title: { en: 'homelab-01', id: 'homelab-01', zh: 'homelab-01' },
    summary: {
      en: 'Self-hosted services on a small open-frame rack.',
      id: 'Layanan self-hosted di rak open-frame kecil.',
      zh: '在小型开放式机架上运行的自托管服务。',
    },
    tags: ['Proxmox', 'Docker'],
    caseStudy: 'homelab',
  },
  stm32: {
    label: { en: 'Hardware', id: 'Perangkat keras', zh: '硬件' },
    title: {
      en: 'Smart Health & Workspace Monitor (STM32)',
      id: 'Smart Health & Workspace Monitor (STM32)',
      zh: '智能健康与工作环境监测仪 (STM32)',
    },
    summary: {
      en: 'Reads pulse, room temperature and air quality, and shows them live on a small OLED.',
      id: 'Membaca detak jantung, suhu ruangan, dan kualitas udara, lalu menampilkannya langsung di OLED kecil.',
      zh: '读取心率、室温和空气质量，并在小型 OLED 屏上实时显示。',
    },
    tags: ['STM32', 'C/C++', 'KiCad'],
    caseStudy: 'stm32-monitor',
  },
}
