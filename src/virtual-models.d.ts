/** Written by scripts/vite-plugin-portfolio.mjs from the files in public/models. */
declare module 'virtual:models' {
  const models: Readonly<Record<string, { bytes: number; extensions: readonly string[] }>>
  export default models
}
