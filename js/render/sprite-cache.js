import { shade } from "../lib/color.js";
import { roundedRect } from "./shapes.js";

const MAX_SPRITES = 900;

// Pre-drawn yarn segments. A segment is a rounded bar of one color with cylinder shading,
// darker ends and, optionally, the diagonal lines of a plied yarn. Almost every segment in a
// plain weave is one cell long, so drawing them as images is far cheaper than redrawing paths.
export class SpriteCache {
  #sprites = new Map();
  #dpr = 1;

  setPixelRatio(dpr) {
    if (dpr !== this.#dpr) {
      this.#dpr = dpr;
      this.#sprites.clear();
    }
  }

  clear() { this.#sprites.clear(); }

  get(color, vertical, width, height, texture) {
    const key = `${color}${vertical ? "v" : "h"}${width.toFixed(1)}x${height.toFixed(1)}${texture ? "t" : ""}`;
    let sprite = this.#sprites.get(key);
    if (sprite) return sprite;
    if (this.#sprites.size > MAX_SPRITES) this.#sprites.clear();
    sprite = this.#draw(color, vertical, width, height, texture);
    this.#sprites.set(key, sprite);
    return sprite;
  }

  #draw(color, vertical, w, h, texture) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(w * this.#dpr));
    canvas.height = Math.max(1, Math.round(h * this.#dpr));
    const g = canvas.getContext("2d");
    g.scale(canvas.width / w, canvas.height / h);

    const inset = 0.4;
    const radius = Math.min(w, h) / 2 - inset;
    roundedRect(g, inset, inset, w - 2 * inset, h - 2 * inset, radius);

    // Shading across the thread, like light on a cylinder.
    const across = vertical ? g.createLinearGradient(0, 0, w, 0) : g.createLinearGradient(0, 0, 0, h);
    across.addColorStop(0, shade(color, 0.66));
    across.addColorStop(0.3, shade(color, 1.06));
    across.addColorStop(0.5, shade(color, 1.16));
    across.addColorStop(1, shade(color, 0.64));
    g.fillStyle = across;
    g.fill();

    g.save();
    g.clip();

    // Darker ends, where the yarn dives under its neighbor.
    const length = vertical ? h : w;
    const edge = Math.min(0.5, (Math.min(w, h) * 0.9) / length);
    const ends = vertical ? g.createLinearGradient(0, 0, 0, h) : g.createLinearGradient(0, 0, w, 0);
    ends.addColorStop(0, "rgba(0,0,0,.30)");
    ends.addColorStop(edge, "rgba(0,0,0,0)");
    ends.addColorStop(1 - edge, "rgba(0,0,0,0)");
    ends.addColorStop(1, "rgba(0,0,0,.30)");
    g.fillStyle = ends;
    g.fillRect(0, 0, w, h);

    if (texture && Math.min(w, h) >= 5) this.#drawTwist(g, vertical, w, h);
    g.restore();

    roundedRect(g, inset, inset, w - 2 * inset, h - 2 * inset, radius);
    g.strokeStyle = "rgba(0,0,0,.38)";
    g.lineWidth = 0.8;
    g.stroke();
    return canvas;
  }

  #drawTwist(g, vertical, w, h) {
    const thickness = Math.min(w, h);
    const pitch = Math.max(2.4, thickness * 0.5);
    const slant = thickness * 0.7;
    g.lineWidth = Math.max(0.5, thickness * 0.07);
    for (const [stroke, offset] of [["rgba(0,0,0,.20)", 0], ["rgba(255,255,255,.13)", pitch * 0.42]]) {
      g.strokeStyle = stroke;
      g.beginPath();
      if (vertical) {
        for (let y = -slant; y < h + slant; y += pitch) { g.moveTo(0, y + slant + offset); g.lineTo(w, y + offset); }
      } else {
        for (let x = -slant; x < w + slant; x += pitch) { g.moveTo(x + slant + offset, 0); g.lineTo(x + offset, h); }
      }
      g.stroke();
    }
  }
}
