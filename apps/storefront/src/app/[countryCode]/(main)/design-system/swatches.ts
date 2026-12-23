export type Swatch = { name: string; hex: string }

// Must match src/styles/tokens.css. swatches.test.ts fails if a token is
// added, removed or changed there without updating these lists.
// Each mode list holds the fourteen mode tokens (eleven palette + error,
// success, on-gold). `swatches` is the dark palette (the default mode);
// `lightSwatches` the light one.
export const swatches: Swatch[] = [
  { name: "ivory", hex: "#0b0a09" },
  { name: "paper", hex: "#16140f" },
  { name: "charcoal", hex: "#f4efe6" },
  { name: "warm-grey", hex: "#aaa397" },
  { name: "line", hex: "#2c2923" },
  { name: "line-strong", hex: "#8a8377" },
  { name: "gold", hex: "#c8a765" },
  { name: "gold-deep", hex: "#d9c18a" },
  { name: "botanical", hex: "#a9c4a4" },
  { name: "botanical-deep", hex: "#8fae8e" },
  { name: "champagne", hex: "#e8d2a0" },
  { name: "error", hex: "#f87171" },
  { name: "success", hex: "#4ade80" },
  { name: "on-gold", hex: "#0b0a09" },
]

export const lightSwatches: Swatch[] = [
  { name: "ivory", hex: "#faf8f4" },
  { name: "paper", hex: "#ffffff" },
  { name: "charcoal", hex: "#111111" },
  { name: "warm-grey", hex: "#6b665e" },
  { name: "line", hex: "#e6dfd3" },
  { name: "line-strong", hex: "#978e80" },
  { name: "gold", hex: "#a8894f" },
  { name: "gold-deep", hex: "#7a5f1c" },
  { name: "botanical", hex: "#344b3b" },
  { name: "botanical-deep", hex: "#1f3026" },
  { name: "champagne", hex: "#d8c29a" },
  { name: "error", hex: "#be123c" },
  { name: "success", hex: "#166534" },
  { name: "on-gold", hex: "#111111" },
]

// Mode-independent token declared on :root outside the two mode blocks.
export const onPhotoSwatch: Swatch = { name: "on-photo", hex: "#f4efe6" }

const channel = (value: number): number => {
  const c = value / 255
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
}

const luminance = (color: string): number => {
  const n = parseInt(color.slice(1), 16)
  return (
    0.2126 * channel((n >> 16) & 255) +
    0.7152 * channel((n >> 8) & 255) +
    0.0722 * channel(n & 255)
  )
}

export const contrastRatio = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
