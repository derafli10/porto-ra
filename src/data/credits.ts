/** Third-party 3D models on the site. CC BY needs the author, source and licence shown. */
export interface ModelCredit {
  title: string
  author: string
  url: string
}

export const MODEL_LICENSE = {
  name: 'CC BY 4.0',
  url: 'https://creativecommons.org/licenses/by/4.0/',
} as const

export const MODEL_CREDITS: readonly ModelCredit[] = [
  {
    title: 'Ultrawide Monitor',
    author: 'dylanheyes',
    url: 'https://sketchfab.com/3d-models/ultrawide-monitor-f84d24b6df3648d884fd9be9c8007dd4',
  },
  {
    title: 'Computer mouse A4Tech bloody V7',
    author: 'Prokyovec',
    url: 'https://sketchfab.com/3d-models/computer-mouse-a4tech-bloody-v7-69e3f3ec5cc44b14afaa85c53db09c1f',
  },
  {
    title: 'Server V2 +console',
    author: 'FlevasGR',
    url: 'https://sketchfab.com/3d-models/server-v2-console-f24594ece9634cec9c1210c041838371',
  },
]
