// The weft picks woven so far, plus the picks that undo has set aside.
// A pick is { y: yarnId, shed: 0 | 1, si?: position in the weft sequence }.
export class Cloth {
  picks = [];
  redoStack = [];

  constructor(loom) { this.loom = loom; }

  get length() { return this.picks.length; }
  get last() { return this.picks[this.picks.length - 1]; }

  // The shed the next pick would use. `same` repeats the last shed, which makes a float.
  nextShed({ same = false } = {}) {
    const last = this.last;
    if (!last) return this.loom.startShed;
    return same ? last.shed : 1 - last.shed;
  }

  append(pick) {
    this.picks.push({ y: pick.y, shed: pick.shed, ...(pick.si === undefined ? {} : { si: pick.si }) });
    this.redoStack.length = 0;
  }

  // Sets the last `count` picks aside, newest first. Returns how many moved.
  undo(count = 1) {
    let moved = 0;
    while (moved < count && this.picks.length) {
      this.redoStack.push(this.picks.pop());
      moved++;
    }
    return moved;
  }

  redo(count = 1) {
    let moved = 0;
    while (moved < count && this.redoStack.length) {
      this.picks.push(this.redoStack.pop());
      moved++;
    }
    return moved;
  }

  clear() { return this.undo(this.picks.length); }

  // Called when the first shed setting changes, so the cloth keeps its look.
  flipSheds() {
    for (const p of this.picks) p.shed ^= 1;
    for (const p of this.redoStack) p.shed ^= 1;
  }

  replaceYarn(oldId, newId) {
    let changed = 0;
    for (const p of [...this.picks, ...this.redoStack]) if (p.y === oldId) { p.y = newId; changed++; }
    return changed;
  }

  repair(validIds, fallbackId) {
    for (const p of [...this.picks, ...this.redoStack]) if (!validIds.has(p.y)) p.y = fallbackId;
  }

  // Where the weft sequence continues after the woven picks, or 0 if none came from it.
  lastSequenceIndex() {
    for (let k = this.picks.length - 1; k >= 0; k--) if (this.picks[k].si !== undefined) return this.picks[k].si;
    return undefined;
  }

  toJSON(redoLimit = 400) {
    return { picks: this.picks, redo: this.redoStack.slice(-redoLimit) };
  }

  static fromJSON(loom, data, maxPicks) {
    const cloth = new Cloth(loom);
    const valid = (p) => p && Number.isInteger(p.y) && (p.shed === 0 || p.shed === 1);
    cloth.picks = (data?.picks ?? []).filter(valid).slice(0, maxPicks)
      .map((p) => ({ y: p.y, shed: p.shed, ...(Number.isInteger(p.si) ? { si: p.si } : {}) }));
    cloth.redoStack = (data?.redo ?? []).filter(valid)
      .map((p) => ({ y: p.y, shed: p.shed, ...(Number.isInteger(p.si) ? { si: p.si } : {}) }));
    return cloth;
  }
}
