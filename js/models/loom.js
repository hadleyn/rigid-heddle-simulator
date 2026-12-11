import { toInt, toNumber } from "../lib/color.js";

// Two sheds, as on a rigid heddle: lifting the heddle raises the threads in its holes,
// lowering it raises the threads in its slots.
export const HEDDLE_UP = 0;
export const HEDDLE_DOWN = 1;

// The loom and cloth settings that decide how a design is drawn.
export class Loom {
  epi = 10;            // ends per inch (the heddle's dent count when every slot and hole is threaded)
  ppi = 10;            // picks per inch (how hard the weaver beats)
  warpFill = 0.9;      // warp yarn thickness as a share of the space between ends
  weftFill = 0.9;      // weft yarn thickness as a share of the space between picks
  firstThread = "hole"; // whether the first end is in a hole or a slot
  firstShed = "up";     // which shed the first pick uses

  constructor(settings = {}) { this.update(settings); }

  update(patch) {
    if ("epi" in patch) this.epi = toNumber(patch.epi, 3, 40, this.epi);
    if ("ppi" in patch) this.ppi = toInt(patch.ppi, 4, 32, this.ppi);
    if ("warpFill" in patch) this.warpFill = toNumber(patch.warpFill, 0.4, 1, this.warpFill);
    if ("weftFill" in patch) this.weftFill = toNumber(patch.weftFill, 0.4, 1, this.weftFill);
    if (patch.firstThread === "hole" || patch.firstThread === "slot") this.firstThread = patch.firstThread;
    if (patch.firstShed === "up" || patch.firstShed === "down") this.firstShed = patch.firstShed;
    return this;
  }

  get startShed() { return this.firstShed === "up" ? HEDDLE_UP : HEDDLE_DOWN; }

  isHole(i) { return (i % 2 === 0) === (this.firstThread === "hole"); }

  // True when end `i` is raised in this shed, so the weft passes under it.
  warpOver(i, shed) {
    return shed === HEDDLE_UP ? this.isHole(i) : !this.isHole(i);
  }

  toJSON() {
    const { epi, ppi, warpFill, weftFill, firstThread, firstShed } = this;
    return { epi, ppi, warpFill, weftFill, firstThread, firstShed };
  }
}
