import { toNumber } from "../lib/color.js";
import { Cloth } from "./cloth.js";
import { Loom } from "./loom.js";
import { MAX_ENDS, MAX_PICKS } from "./limits.js";
import { Palette } from "./palette.js";
import { Sequence } from "./sequence.js";
import { ViewSettings } from "./view-settings.js";

const FORMAT_VERSION = 2;

// Everything that makes up one piece of cloth on the loom: yarns, warp, weft sequence,
// loom settings, the picks woven so far, and the view preferences.
export class Design {
  #warpThreads = null;
  #weftThreads = null;

  constructor({ palette, warp, weft, loom, cloth, view, length = 8, activeYarn } = {}) {
    this.palette = palette ?? new Palette(["#efe9dc", "#2c5b8f"]);
    this.warp = warp ?? new Sequence();
    this.weft = weft ?? new Sequence();
    this.loom = loom ?? new Loom();
    this.cloth = cloth ?? new Cloth(this.loom);
    this.view = view ?? new ViewSettings();
    this.length = toNumber(length, 0.5, 200, 8);   // target cloth length in inches
    this.activeYarn = activeYarn ?? this.palette.first.id;
    this.sanitize();
  }

  /* ---- derived data ---- */

  // Call after editing the warp or weft so the expanded thread lists are rebuilt.
  invalidate() { this.#warpThreads = null; this.#weftThreads = null; }

  get warpThreads() { return this.#warpThreads ??= this.warp.expand(MAX_ENDS, { useTimes: true }); }
  get weftThreads() { return this.#weftThreads ??= this.weft.expand(MAX_PICKS); }
  get warpTruncated() { return this.warp.rawLength({ useTimes: true }) > MAX_ENDS; }
  get warpWidth() { return this.warpThreads.length / this.loom.epi; }
  get clothLength() { return this.cloth.length / this.loom.ppi; }
  get targetPicks() { return Math.round(this.length * this.loom.ppi); }

  /* ---- yarns ---- */

  // Removes a yarn and points everything that used it at the first remaining yarn.
  // Returns how many stripes and picks changed, or null if it was the last yarn.
  removeYarn(id) {
    const fallback = this.palette.remove(id);
    if (fallback === null) return null;
    const uses = this.warp.replaceYarn(id, fallback) + this.weft.replaceYarn(id, fallback) + this.cloth.replaceYarn(id, fallback);
    if (this.activeYarn === id) this.activeYarn = fallback;
    this.invalidate();
    return uses;
  }

  // Repairs references to yarns that no longer exist, so a bad save cannot break the page.
  sanitize() {
    const ids = new Set(this.palette.yarns.map((y) => y.id));
    const fallback = this.palette.first.id;
    this.warp.repair(ids, fallback);
    this.weft.repair(ids, fallback);
    this.cloth.repair(ids, fallback);
    if (!ids.has(this.activeYarn)) this.activeYarn = fallback;
    this.invalidate();
  }

  // Swaps this design's contents for another's, keeping the same Design object alive.
  replaceWith(other) {
    Object.assign(this, {
      palette: other.palette, warp: other.warp, weft: other.weft, loom: other.loom,
      cloth: other.cloth, view: other.view, length: other.length, activeYarn: other.activeYarn,
    });
    this.invalidate();
  }

  /* ---- building and saving ---- */

  static fromPreset(preset) {
    const palette = new Palette(preset.yarns);
    const ids = palette.yarns.map((y) => y.id);
    const sequence = (s) => new Sequence({
      times: s.times ?? 1,
      mirror: s.mirror ?? false,
      sections: s.sections.map(([rep, stripes]) => ({ rep, stripes: stripes.map(([y, n]) => ({ y: ids[y], n })) })),
    });
    const loom = new Loom({ epi: preset.epi, ppi: preset.ppi });
    return new Design({
      palette, warp: sequence(preset.warp), weft: sequence(preset.weft), loom,
      cloth: new Cloth(loom), length: preset.length, activeYarn: ids[0],
    });
  }

  toJSON() {
    return {
      v: FORMAT_VERSION,
      palette: this.palette, warp: this.warp, weft: this.weft, loom: this.loom, view: this.view,
      length: this.length, activeYarn: this.activeYarn, cloth: this.cloth,
    };
  }

  static fromJSON(data) {
    if (data?.v !== FORMAT_VERSION) throw new Error("unsupported design format");
    const loom = new Loom(data.loom ?? {});
    return new Design({
      palette: Palette.fromJSON(data.palette),
      warp: new Sequence(data.warp ?? {}),
      weft: new Sequence(data.weft ?? {}),
      loom,
      cloth: Cloth.fromJSON(loom, data.cloth, MAX_PICKS),
      view: new ViewSettings(data.view ?? {}),
      length: data.length,
      activeYarn: data.activeYarn,
    });
  }

  // Reads the first published version of this app, which kept everything in one flat object.
  static fromLegacy(data) {
    const s = data?.state;
    if (data?.v !== 1 || !s) throw new Error("unsupported legacy design");
    const palette = Palette.fromJSON({ yarns: s.yarns, next: 0 });
    const loom = new Loom({
      epi: s.epi, ppi: s.ppi, warpFill: s.warpFill, weftFill: s.weftFill,
      firstThread: s.firstThread, firstShed: s.firstShed,
    });
    const convert = (p) => ({ y: p.y, shed: p.s, si: p.si });
    const cloth = Cloth.fromJSON(loom, {
      picks: (data.picks ?? []).map(convert),
      redo: (data.redo ?? []).map(convert),
    }, MAX_PICKS);
    return new Design({
      palette, loom, cloth,
      warp: new Sequence(s.warp ?? {}),
      weft: new Sequence(s.weft ?? {}),
      view: new ViewSettings({ fit: s.fit, zoom: s.zoom, texture: s.texture, speed: s.speed }),
      length: s.length,
      activeYarn: s.active,
    });
  }
}
