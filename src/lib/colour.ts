const parse = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
/** Mixes a colour with white; 1 keeps the colour, 0 gives white. */
export const tint = (hex: string, amount: number) => `rgb(${parse(hex).map((v) => Math.round(255 + (v - 255) * amount)).join(', ')})`
const light = (hex: string) => parse(hex).map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i], 0)
/** Contrast against white. 4.5 is the usual minimum for reading. */
export const contrast = (hex: string) => 1.05 / (light(hex) + 0.05)
