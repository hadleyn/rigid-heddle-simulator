import { isHex } from "../lib/color.js";

export const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const SPARE = [
  "#c8372d", "#e2822b", "#e8c13a", "#4f8f4e", "#2f6fa8", "#7a4a9a",
  "#2b2b2e", "#efe6d3", "#8a5a3b", "#3e8e8a", "#d9798f", "#9aa5ad",
];

// The set of yarns a design draws from. Warp stripes, weft stripes and individual
// picks all refer to yarns by id, so recoloring a yarn recolors the whole cloth.
export class Palette {
  #next = 1;
  yarns = [];

  constructor(colors = []) {
    colors.forEach((color) => this.add(color));
  }

  get size() { return this.yarns.length; }
  get first() { return this.yarns[0]; }
  has(id) { return this.yarns.some((y) => y.id === id); }
  find(id) { return this.yarns.find((y) => y.id === id); }
  colorOf(id) { return this.find(id)?.color ?? "#888888"; }

  letterOf(id) {
    const i = this.yarns.findIndex((y) => y.id === id);
    if (i < 0) return "?";
    return LETTERS[i] ?? String(i + 1);
  }

  add(color = this.#spareColor()) {
    const yarn = { id: this.#next++, color };
    this.yarns.push(yarn);
    return yarn;
  }

  setColor(id, color) {
    const yarn = this.find(id);
    if (yarn && isHex(color)) yarn.color = color;
  }

  // Removes a yarn. Returns the id that should stand in for it, or null if it is the last yarn.
  remove(id) {
    if (this.yarns.length <= 1) return null;
    const index = this.yarns.findIndex((y) => y.id === id);
    if (index < 0) return null;
    this.yarns.splice(index, 1);
    return this.first.id;
  }

  #spareColor() {
    const used = new Set(this.yarns.map((y) => y.color.toLowerCase()));
    return SPARE.find((c) => !used.has(c))
      ?? `#${Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, "0")}`;
  }

  toJSON() {
    return { yarns: this.yarns.map((y) => ({ ...y })), next: this.#next };
  }

  static fromJSON(data) {
    const list = Array.isArray(data?.yarns) ? data.yarns : [];
    const palette = new Palette();
    for (const y of list) {
      if (Number.isInteger(y?.id) && isHex(y?.color)) palette.yarns.push({ id: y.id, color: y.color });
    }
    if (!palette.size) throw new Error("palette has no valid yarns");
    palette.#next = Math.max(Number(data.next) || 0, ...palette.yarns.map((y) => y.id)) + 1;
    return palette;
  }
}
