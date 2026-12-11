import { clamp, toInt } from "../lib/color.js";

export const LIMITS = { repeat: 99, count: 999, times: 99 };

// An ordered list of yarn colors, written the way weavers write them:
// sections that repeat a run of stripes, optionally mirrored and repeated as a whole.
//
//   sections: [{ rep: 4, stripes: [{ y: yarnId, n: threads }, ...] }, ...]
//
// A warp uses `times` to repeat the whole sequence. A weft loops forever instead.
export class Sequence {
  constructor({ sections = [], times = 1, mirror = false } = {}) {
    this.sections = sections.map((s) => ({
      rep: toInt(s.rep, 1, LIMITS.repeat, 1),
      stripes: (s.stripes ?? []).map((t) => ({ y: t.y, n: toInt(t.n, 1, LIMITS.count, 1) })),
    }));
    this.times = toInt(times, 1, LIMITS.times, 1);
    this.mirror = Boolean(mirror);
  }

  /* ---- editing ---- */

  addBlock(yarnId, count = 8) {
    this.sections.push({ rep: 1, stripes: [{ y: yarnId, n: count }] });
  }

  addRepeat(yarnA, yarnB) {
    this.sections.push({ rep: 4, stripes: [{ y: yarnA, n: 2 }, { y: yarnB, n: 2 }] });
  }

  removeSection(si) { this.sections.splice(si, 1); }

  duplicateSection(si) {
    if (this.sections[si]) this.sections.splice(si + 1, 0, structuredClone(this.sections[si]));
  }

  moveSection(si, delta) {
    const to = si + delta;
    if (!this.sections[si] || to < 0 || to >= this.sections.length) return false;
    [this.sections[si], this.sections[to]] = [this.sections[to], this.sections[si]];
    return true;
  }

  setRepeat(si, value) {
    const s = this.sections[si];
    if (s) s.rep = toInt(value, 1, LIMITS.repeat, s.rep);
  }

  addStripe(si, fallbackYarn, count = 4) {
    const s = this.sections[si];
    if (!s) return;
    const last = s.stripes[s.stripes.length - 1];
    s.stripes.push({ y: last ? last.y : fallbackYarn, n: count });
  }

  removeStripe(si, ti) {
    const s = this.sections[si];
    if (!s) return;
    s.stripes.splice(ti, 1);
    if (!s.stripes.length) this.removeSection(si);
  }

  setCount(si, ti, value) {
    const t = this.sections[si]?.stripes[ti];
    if (t) t.n = toInt(value, 1, LIMITS.count, t.n);
  }

  setYarn(si, ti, yarnId) {
    const t = this.sections[si]?.stripes[ti];
    if (t) t.y = yarnId;
  }

  setTimes(value) { this.times = toInt(value, 1, LIMITS.times, this.times); }

  copyFrom(other) {
    this.sections = structuredClone(other.sections);
    this.mirror = other.mirror;
  }

  // Swaps every use of one yarn for another. Returns how many stripes changed.
  replaceYarn(oldId, newId) {
    let changed = 0;
    for (const s of this.sections) for (const t of s.stripes) if (t.y === oldId) { t.y = newId; changed++; }
    return changed;
  }

  // Points any stripe whose yarn no longer exists at a fallback yarn.
  repair(validIds, fallbackId) {
    for (const s of this.sections) for (const t of s.stripes) if (!validIds.has(t.y)) t.y = fallbackId;
  }

  /* ---- measuring and expanding ---- */

  sectionLength(si) {
    const s = this.sections[si];
    return s ? s.rep * s.stripes.reduce((sum, t) => sum + t.n, 0) : 0;
  }

  get baseLength() {
    return this.sections.reduce((sum, _s, i) => sum + this.sectionLength(i), 0);
  }

  // Length of one pass including the mirror, before `times` is applied.
  get passLength() { return this.baseLength * (this.mirror ? 2 : 1); }

  rawLength({ useTimes = false } = {}) { return this.passLength * (useTimes ? this.times : 1); }

  // Picks `times` so the sequence is close to `targetLength` threads, never past `cap`.
  fitTo(targetLength, cap) {
    const pass = this.passLength;
    if (!pass) return this.times;
    const most = Math.max(1, Math.min(LIMITS.times, Math.floor(cap / pass)));
    this.times = clamp(Math.round(targetLength / pass), 1, most);
    return this.times;
  }

  // The flat list of yarn ids, one per thread. Stops at `cap` entries.
  expand(cap, { useTimes = false } = {}) {
    const base = [];
    outer: for (const sec of this.sections) {
      for (let r = 0; r < sec.rep; r++) {
        for (const st of sec.stripes) {
          for (let k = 0; k < st.n; k++) {
            base.push(st.y);
            if (base.length >= cap) break outer;
          }
        }
      }
    }
    let pass = this.mirror ? base.concat([...base].reverse()) : base;
    const times = useTimes ? this.times : 1;
    if (times > 1 && pass.length) {
      const all = [];
      for (let t = 0; t < times && all.length < cap; t++) {
        for (const id of pass) {
          all.push(id);
          if (all.length >= cap) break;
        }
      }
      pass = all;
    }
    return pass.length > cap ? pass.slice(0, cap) : pass;
  }

  toJSON() {
    return { sections: this.sections, times: this.times, mirror: this.mirror };
  }
}
