// Small color helpers shared by the renderer and the UI chips.

const HEX = /^#[0-9a-f]{6}$/i;
const shadeCache = new Map();

export const isHex = (value) => typeof value === "string" && HEX.test(value);

export function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// factor < 1 darkens, factor > 1 lightens toward white. Returns a CSS rgb() string.
export function shade(hex, factor) {
  const key = `${hex}|${factor}`;
  let css = shadeCache.get(key);
  if (css) return css;
  let [r, g, b] = hexToRgb(hex);
  if (factor < 1) {
    r *= factor; g *= factor; b *= factor;
  } else {
    const t = factor - 1;
    r += (255 - r) * t; g += (255 - g) * t; b += (255 - b) * t;
  }
  css = `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
  shadeCache.set(key, css);
  return css;
}

// Black or white text, whichever reads better on this background.
export function inkOn(hex) {
  const [r, g, b] = hexToRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6 ? "#16191b" : "#ffffff";
}

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function toInt(value, lo, hi, fallback) {
  const n = parseInt(value, 10);
  return Number.isFinite(n) ? clamp(n, lo, hi) : fallback;
}

export function toNumber(value, lo, hi, fallback) {
  const n = parseFloat(value);
  return Number.isFinite(n) ? clamp(n, lo, hi) : fallback;
}
