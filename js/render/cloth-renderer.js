import { clamp, shade } from "../lib/color.js";
import { roundedRect } from "./shapes.js";
import { SpriteCache } from "./sprite-cache.js";

const MARGIN = { left: 50, right: 24, top: 30, heddle: 26, gap: 8, bottom: 40 };
const INK = "rgba(230,236,240,.72)";
const DEFAULT_BED = "#24272b";
const WARP_OVER = 0;
const WEFT_OVER = 1;
const NOT_THROWN = 2;   // part of the pending pick the shuttle has not reached yet

// Exported images are drawn at this many "logical" pixels per inch and then magnified by the
// pixel ratio, the way a high-density screen would, so every size and label scales together.
const EXPORT_LOGICAL_SCALE = 100;
const EXPORT_MAX_SIDE = 8000;
const EXPORT_MAX_PIXELS = 40e6;

// Draws the loom: unwoven warp, the heddle, and the cloth growing away from it.
// The newest pick is nearest the heddle, the way cloth advances on a real loom.
//
// Each cell where an end crosses a pick shows whichever yarn is on top. Runs of cells with the
// same yarn on top are drawn as one segment, so a float looks like a float.
//
// The same painting code serves the screen (render) and image files (exportImage).
export class ClothRenderer {
  metrics = null;

  #canvas;
  #viewport;
  #ctx;
  #sprites = new SpriteCache();
  #dpr = 1;
  #frame = null;   // what hit testing needs from the last render

  // `viewport` is the scrolling element the canvas sits in. A renderer made only for
  // exportImage can pass a detached canvas and null.
  constructor(canvas, viewport) {
    this.#canvas = canvas;
    this.#viewport = viewport;
    this.#ctx = canvas.getContext("2d");
  }

  clearSprites() { this.#sprites.clear(); }

  /* ---- layout ---- */

  // Sizes and positions for `rowCount` picks at `scale` pixels per inch. With the loom, there is room
  // for the unwoven warp, the heddle and the dimension labels; without it, the cloth fills the image.
  #metrics(design, rowCount, scale, { withLoom, minHeight = 0 }) {
    const { loom } = design;
    const ends = Math.max(1, design.warpThreads.length);
    const cellW = scale / loom.epi;
    const cellH = scale / loom.ppi;
    if (!withLoom) {
      return {
        ends, scale, cellW, cellH, unwoven: 0, rows: rowCount, x0: 0, heddleY: 0, clothY: 0,
        width: ends * cellW, height: Math.max(minHeight, rowCount * cellH),
      };
    }
    const unwoven = clamp(scale * 0.8, 44, 120);
    const heddleY = MARGIN.top + unwoven;
    const clothY = heddleY + MARGIN.heddle + MARGIN.gap;
    return {
      ends, scale, cellW, cellH, unwoven, rows: rowCount, x0: MARGIN.left, heddleY, clothY,
      width: Math.ceil(MARGIN.left + ends * cellW + MARGIN.right),
      height: Math.ceil(Math.max(minHeight, clothY + rowCount * cellH + MARGIN.bottom)),
    };
  }

  #screenMetrics(design, pending) {
    const { loom, view } = design;
    const ends = Math.max(1, design.warpThreads.length);
    const available = Math.max(220, this.#viewport.clientWidth - MARGIN.left - MARGIN.right);
    const scale = view.fit ? clamp(available / (ends / loom.epi), 12, 260) : view.zoom;
    const rows = design.cloth.length + (pending ? 1 : 0);
    return this.#metrics(design, rows, scale, { withLoom: true, minHeight: this.#viewport.clientHeight });
  }

  #resize({ width, height }) {
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (width * dpr > 16000 || height * dpr > 16000) dpr = Math.min(16000 / width, 16000 / height);
    this.#dpr = dpr;
    this.#sprites.setPixelRatio(dpr);
    const pw = Math.round(width * dpr);
    const ph = Math.round(height * dpr);
    if (this.#canvas.width !== pw || this.#canvas.height !== ph) {
      this.#canvas.width = pw;
      this.#canvas.height = ph;
    }
    this.#canvas.style.width = `${width}px`;
    this.#canvas.style.height = `${height}px`;
  }

  #bed() {
    return getComputedStyle(this.#canvas).getPropertyValue("--bed").trim() || DEFAULT_BED;
  }

  /* ---- on screen ---- */

  // `pending` is the Weaver's current pick, if any. `nextShed` decides which ends are shown raised.
  render({ design, pending, nextShed, hoverRow = -1 }) {
    const m = this.#screenMetrics(design, pending);
    this.metrics = m;
    this.#resize(m);
    this.#frame = { pending: Boolean(pending), picks: design.cloth.length };
    const g = this.#ctx;
    g.setTransform(this.#dpr, 0, 0, this.#dpr, 0, 0);
    this.#paintScene(g, this.#sprites, m, { design, pending, nextShed, hoverRow, withLoom: true, bed: this.#bed() });
    this.#canvas.setAttribute("aria-label", `Woven cloth preview: ${m.ends} ends, ${design.cloth.length} picks`);
    return m;
  }

  /* ---- to an image ---- */

  // Draws the woven cloth to a new canvas and returns { canvas, pxPerInch, reduced }, or null if
  // there is nothing to draw. `withLoom` adds the unwoven warp, the heddle and the size labels.
  // The picture shrinks if the requested size would be larger than browsers can make.
  exportImage(design, { pxPerInch = 200, withLoom = false } = {}) {
    const rows = design.cloth.length;
    if (!rows || !design.warpThreads.length) return null;
    const m = this.#metrics(design, rows, EXPORT_LOGICAL_SCALE, { withLoom });
    const wanted = pxPerInch / EXPORT_LOGICAL_SCALE;
    const ratio = Math.min(
      wanted,
      EXPORT_MAX_SIDE / m.width,
      EXPORT_MAX_SIDE / m.height,
      Math.sqrt(EXPORT_MAX_PIXELS / (m.width * m.height)),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(m.width * ratio));
    canvas.height = Math.max(1, Math.round(m.height * ratio));
    const g = canvas.getContext("2d");
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    const sprites = new SpriteCache();
    sprites.setPixelRatio(ratio);
    this.#paintScene(g, sprites, m, {
      design, pending: null, nextShed: design.cloth.nextShed(), hoverRow: -1, withLoom, bed: this.#bed(),
    });
    return { canvas, pxPerInch: ratio * EXPORT_LOGICAL_SCALE, reduced: ratio < wanted - 1e-6 };
  }

  /* ---- painting ---- */

  #paintScene(g, sprites, m, { design, pending, nextShed, hoverRow, withLoom, bed }) {
    g.imageSmoothingEnabled = true;
    g.font = '12px "IBM Plex Mono", monospace';
    g.textBaseline = "middle";
    g.fillStyle = bed;
    g.fillRect(0, 0, m.width, m.height);

    if (!design.warpThreads.length) {
      g.fillStyle = INK;
      g.textAlign = "center";
      g.fillText("Add a block or stripe to the warp to begin.", m.width / 2, 60);
      return;
    }

    const { palette, loom, view } = design;
    const warpColors = design.warpThreads.map((id) => palette.colorOf(id));
    const rows = this.#rowsNewestFirst(design, pending);
    const grid = this.#buildGrid(loom, rows, m.ends, pending);
    const cx = { g, sprites, m, loom, palette, view, warpColors, rows, grid, bed };

    if (withLoom) {
      this.#paintUnwoven(cx);
      this.#paintHeddle(cx, nextShed);
    }
    this.#paintUnderYarn(cx);
    this.#paintWeftRuns(cx);
    this.#paintWarpRuns(cx);
    if (pending) this.#paintShuttle(cx, pending);
    if (hoverRow > 0 && hoverRow < design.cloth.length) this.#paintHover(cx, hoverRow, pending);
    if (withLoom) this.#paintDimensions(cx);
  }

  #rowsNewestFirst(design, pending) {
    const rows = [];
    if (pending) rows.push({ y: pending.spec.y, shed: pending.shed });
    const { picks } = design.cloth;
    for (let k = picks.length - 1; k >= 0; k--) rows.push({ y: picks[k].y, shed: picks[k].shed });
    return rows;
  }

  // One byte per cell: which yarn is on top there.
  #buildGrid(loom, rows, ends, pending) {
    const grid = new Uint8Array(rows.length * ends);
    const front = pending ? pending.progress * ends : 0;
    for (let r = 0; r < rows.length; r++) {
      for (let i = 0; i < ends; i++) {
        if (pending && r === 0) {
          const reached = pending.direction > 0 ? i < front : i >= ends - front;
          if (!reached) { grid[i] = NOT_THROWN; continue; }
        }
        grid[r * ends + i] = loom.warpOver(i, rows[r].shed) ? WARP_OVER : WEFT_OVER;
      }
    }
    return grid;
  }

  #paintUnwoven({ g, sprites, m, view, warpColors, loom }) {
    const warpWidth = m.cellW * loom.warpFill;
    for (let i = 0; i < m.ends; i++) {
      const x = m.x0 + i * m.cellW + (m.cellW - warpWidth) / 2;
      const length = m.unwoven + 6;
      g.drawImage(sprites.get(warpColors[i], true, warpWidth, length, view.texture), x, MARGIN.top, warpWidth, length);
    }
  }

  #paintHeddle({ g, m, loom, warpColors }, nextShed) {
    const x = m.x0 - 10;
    const width = m.ends * m.cellW + 20;
    const wood = g.createLinearGradient(0, m.heddleY, 0, m.heddleY + MARGIN.heddle);
    wood.addColorStop(0, "#b08a5c");
    wood.addColorStop(0.5, "#9a774c");
    wood.addColorStop(1, "#7c5d38");
    roundedRect(g, x, m.heddleY, width, MARGIN.heddle, 5);
    g.fillStyle = wood;
    g.fill();
    g.strokeStyle = "rgba(0,0,0,.45)";
    g.lineWidth = 1;
    g.stroke();

    const midY = m.heddleY + MARGIN.heddle / 2;
    const detailed = m.cellW >= 5;
    const radius = Math.min(m.cellW * 0.3, 5.5);
    for (let i = 0; i < m.ends; i++) {
      const cx = m.x0 + i * m.cellW + m.cellW / 2;
      if (detailed) {
        if (loom.isHole(i)) {
          g.beginPath(); g.arc(cx, midY, radius + 1.2, 0, Math.PI * 2); g.fillStyle = "#2a1f14"; g.fill();
          g.beginPath(); g.arc(cx, midY, radius - 0.4, 0, Math.PI * 2); g.fillStyle = warpColors[i]; g.fill();
        } else {
          const slot = Math.max(1.6, radius * 1.05);
          g.fillStyle = "#2a1f14";
          g.fillRect(cx - slot / 2 - 1, m.heddleY + 1.5, slot + 2, MARGIN.heddle - 3);
          g.fillStyle = warpColors[i];
          g.fillRect(cx - slot / 2, m.heddleY + 2.5, slot, MARGIN.heddle - 5);
        }
      }
      // A teal tick above each end that is raised for the next pick.
      if (loom.warpOver(i, nextShed)) {
        g.fillStyle = "#59bcc7";
        const tick = detailed ? Math.max(2, m.cellW * 0.44) : Math.max(1, m.cellW);
        g.fillRect(detailed ? cx - tick / 2 : m.x0 + i * m.cellW, m.heddleY - 3, tick, 2.5);
      }
    }
  }

  // Pass 1: the yarn passing underneath in each cell, darkened, so gaps between threads read as depth.
  #paintUnderYarn({ g, m, loom, palette, warpColors, rows, grid }) {
    const warpWidth = m.cellW * loom.warpFill;
    const weftHeight = m.cellH * loom.weftFill;
    for (let r = 0; r < rows.length; r++) {
      const rowY = m.clothY + r * m.cellH;
      const weftY = rowY + (m.cellH - weftHeight) / 2;
      const weftColor = shade(palette.colorOf(rows[r].y), 0.5);
      for (let i = 0; i < m.ends; i++) {
        const cell = grid[r * m.ends + i];
        if (cell === NOT_THROWN) continue;
        const x = m.x0 + i * m.cellW;
        if (cell === WARP_OVER) {
          g.fillStyle = weftColor;
          g.fillRect(x, weftY, m.cellW, weftHeight);
        } else {
          g.fillStyle = shade(warpColors[i], 0.5);
          g.fillRect(x + (m.cellW - warpWidth) / 2, rowY, warpWidth, m.cellH);
        }
      }
    }
  }

  // Pass 2: weft over warp, one segment per run of cells.
  #paintWeftRuns({ g, sprites, m, loom, palette, view, rows, grid }) {
    const weftHeight = m.cellH * loom.weftFill;
    for (let r = 0; r < rows.length; r++) {
      const y = m.clothY + r * m.cellH + (m.cellH - weftHeight) / 2;
      const color = palette.colorOf(rows[r].y);
      let i = 0;
      while (i < m.ends) {
        if (grid[r * m.ends + i] !== WEFT_OVER) { i++; continue; }
        let j = i;
        while (j < m.ends && grid[r * m.ends + j] === WEFT_OVER) j++;
        const w = (j - i) * m.cellW;
        g.drawImage(sprites.get(color, false, w, weftHeight, view.texture), m.x0 + i * m.cellW, y, w, weftHeight);
        i = j;
      }
    }
  }

  // Pass 3: warp over weft. Cells the shuttle has not reached count as warp, so the ends stay straight.
  #paintWarpRuns({ g, sprites, m, loom, view, warpColors, rows, grid }) {
    const warpWidth = m.cellW * loom.warpFill;
    for (let i = 0; i < m.ends; i++) {
      const x = m.x0 + i * m.cellW + (m.cellW - warpWidth) / 2;
      let r = 0;
      while (r < rows.length) {
        if (grid[r * m.ends + i] === WEFT_OVER) { r++; continue; }
        let q = r;
        while (q < rows.length && grid[q * m.ends + i] !== WEFT_OVER) q++;
        const h = (q - r) * m.cellH;
        g.drawImage(sprites.get(warpColors[i], true, warpWidth, h, view.texture), x, m.clothY + r * m.cellH, warpWidth, h);
        r = q;
      }
    }
  }

  #paintShuttle({ g, m, palette }, pending) {
    const front = pending.progress * m.ends;
    const x = pending.direction > 0 ? m.x0 + front * m.cellW : m.x0 + (m.ends - front) * m.cellW;
    const w = clamp(m.cellW * 3, 22, 48);
    const h = clamp(m.cellH * 1.15, 9, 18);
    const y = m.clothY + m.cellH / 2 - h / 2;
    roundedRect(g, x - w / 2, y, w, h, h / 2);
    g.fillStyle = "#3b2b1b";
    g.fill();
    roundedRect(g, x - w / 2 + 2, y + 2, w - 4, h - 4, (h - 4) / 2);
    g.fillStyle = palette.colorOf(pending.spec.y);
    g.fill();
    g.strokeStyle = "rgba(255,255,255,.35)";
    g.lineWidth = 1;
    g.stroke();
  }

  // Shows what a click on this row would unweave: every pick newer than it.
  #paintHover({ g, m }, hoverRow, pending) {
    const r = hoverRow + (pending ? 1 : 0);
    const y = m.clothY + r * m.cellH;
    const left = m.x0;
    const width = m.ends * m.cellW;
    g.fillStyle = "rgba(235,90,70,.30)";
    g.fillRect(left - 4, m.clothY, width + 8, y - m.clothY);
    g.strokeStyle = "#ff8a78";
    g.lineWidth = 2;
    g.setLineDash([6, 4]);
    g.beginPath(); g.moveTo(left - 8, y); g.lineTo(left + width + 8, y); g.stroke();
    g.setLineDash([]);
    const label = `Unweave ${hoverRow} pick${hoverRow > 1 ? "s" : ""}`;
    g.textAlign = "left";
    const labelWidth = g.measureText(label).width + 14;
    g.fillStyle = "rgba(20,20,22,.88)";
    roundedRect(g, left + 6, y - 26, labelWidth, 20, 5);
    g.fill();
    g.fillStyle = "#ffd0c8";
    g.fillText(label, left + 13, y - 16);
  }

  #paintDimensions({ g, m, loom, bed }) {
    g.strokeStyle = INK;
    g.fillStyle = INK;
    g.lineWidth = 1;
    const left = m.x0;
    const right = left + m.ends * m.cellW;
    const y = 14;
    g.beginPath();
    g.moveTo(left, y); g.lineTo(right, y);
    g.moveTo(left, y - 4); g.lineTo(left, y + 4);
    g.moveTo(right, y - 4); g.lineTo(right, y + 4);
    g.stroke();
    this.#label(g, `${(m.ends / loom.epi).toFixed(1)} in`, (left + right) / 2, y, bed);

    if (m.rows > 0) {
      const x = left - 16;
      const top = m.clothY;
      const bottom = m.clothY + m.rows * m.cellH;
      g.beginPath();
      g.moveTo(x, top); g.lineTo(x, bottom);
      g.moveTo(x - 4, top); g.lineTo(x + 4, top);
      g.moveTo(x - 4, bottom); g.lineTo(x + 4, bottom);
      g.stroke();
      const text = `${(m.rows / loom.ppi).toFixed(1)} in`;
      if (bottom - top > g.measureText(text).width + 16) {
        g.save();
        g.translate(x - 10, (top + bottom) / 2);
        g.rotate(-Math.PI / 2);
        this.#label(g, text, 0, 0, bed);
        g.restore();
      }
    }
  }

  #label(g, text, x, y, background) {
    g.textAlign = "center";
    const width = g.measureText(text).width + 10;
    g.fillStyle = background;
    g.fillRect(x - width / 2, y - 8, width, 16);
    g.fillStyle = INK;
    g.fillText(text, x, y);
  }

  /* ---- pointer ---- */

  // Which woven pick is under the pointer: 0 is the newest, or -1 for none.
  rowAt(clientX, clientY) {
    const m = this.metrics;
    if (!m || !this.#frame) return -1;
    const rect = this.#canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    if (x < m.x0 - 6 || x > m.x0 + m.ends * m.cellW + 6 || y < m.clothY) return -1;
    const row = Math.floor((y - m.clothY) / m.cellH) - (this.#frame.pending ? 1 : 0);
    return row >= 0 && row < this.#frame.picks ? row : -1;
  }
}
