import { toInt, toNumber } from "./lib/color.js";
import { PRESETS } from "./data/presets.js";
import { Design } from "./models/design.js";
import { Weaver } from "./models/weaver.js";

const DONT_SAVE = new Set(["message", "scale"]);

// The application layer. It owns the design and the weaver, runs the commands the UI
// triggers (throw picks, undo, load an example...), and tells the controllers what changed.
//
// Controllers listen with studio.subscribe(scopes, handler). The scopes are:
//   design   everything was replaced (a preset or saved design loaded)
//   yarns    the palette changed; detail.structure is true when yarns were added or removed
//   warp, weft   a sequence changed; detail.structure is true when sections or stripes moved
//   loom     loom or cloth settings changed
//   view     view preferences changed
//   brush    the yarn used for thrown picks changed
//   length   the target length changed
//   cloth    picks were woven or unwoven
//   weaver   the shuttle moved or started or stopped
//   scale    the renderer measured a new zoom
//   message  there is a status message to show
export class Studio extends EventTarget {
  repeatShed = false;      // the next thrown pick reuses the last shed
  measuredScale = 0;       // pixels per inch the renderer last used
  message = "";

  #saveTimer = 0;

  constructor({ store, scheduler }) {
    super();
    this.store = store;
    const saved = store.load();
    this.design = saved ?? Design.fromPreset(PRESETS[0]);
    this.weaver = new Weaver({ design: this.design, scheduler });
    this.weaver.addEventListener("change", () => {
      this.emit("weaver");
      this.emit("cloth");
    });
    if (!saved) this.#weaveSequenceNow();
  }

  /* ---- change notification ---- */

  emit(scope, detail = {}) {
    this.dispatchEvent(new CustomEvent("change", { detail: { ...detail, scope } }));
    if (!DONT_SAVE.has(scope)) this.#scheduleSave();
  }

  subscribe(scopes, handler) {
    const wanted = [].concat(scopes);
    const listener = (event) => {
      const { scope } = event.detail;
      if (scope === "design" || wanted.includes(scope)) handler(event.detail);
    };
    this.addEventListener("change", listener);
    return () => this.removeEventListener("change", listener);
  }

  say(message) {
    this.message = message;
    this.emit("message", { message });
  }

  /* ---- saving ---- */

  #scheduleSave() {
    clearTimeout(this.#saveTimer);
    this.#saveTimer = setTimeout(() => this.saveNow(), 500);
  }

  saveNow() {
    clearTimeout(this.#saveTimer);
    this.store.save(this.design);
  }

  /* ---- designs ---- */

  loadPreset(preset) {
    this.weaver.stop();
    this.design.replaceWith(Design.fromPreset(preset));
    this.repeatShed = false;
    this.#weaveSequenceNow();
    this.emit("design");
    this.say(`Loaded ${preset.name}.`);
  }

  #weaveSequenceNow() {
    this.weaver.enqueueSequence();
    this.weaver.flush();
  }

  /* ---- yarns ---- */

  addYarn() {
    const yarn = this.design.palette.add();
    this.emit("yarns", { structure: true });
    return yarn;
  }

  removeYarn(id) {
    const uses = this.design.removeYarn(id);
    if (uses === null) return;
    this.weaver.stop();
    this.emit("design");
    if (uses) {
      const letter = this.design.palette.letterOf(this.design.palette.first.id);
      this.say(`Removed yarn. Its ${uses} use${uses > 1 ? "s" : ""} now show yarn ${letter}.`);
    }
  }

  setYarnColor(id, color) {
    this.design.palette.setColor(id, color);
    this.emit("yarns", { structure: false });
  }

  setActiveYarn(id) {
    this.design.activeYarn = id;
    this.emit("brush");
  }

  /* ---- sequences ---- */

  // Run `edit` on the warp or weft, then announce it. Use structure: true when sections or
  // stripes were added, removed or moved, so the editor rebuilds instead of just updating numbers.
  editSequence(kind, edit, { structure = false } = {}) {
    edit(this.design[kind]);
    this.design.invalidate();
    this.emit(kind, { structure });
  }

  copyWarpToWeft() {
    this.editSequence("weft", (weft) => weft.copyFrom(this.design.warp), { structure: true });
    this.say("Weft sequence copied from the warp.");
  }

  /* ---- loom, view and length ---- */

  setLoom(patch) {
    this.design.loom.update(patch);
    this.emit("loom");
  }

  setFirstShed(value) {
    const { loom, cloth } = this.design;
    if (value === loom.firstShed) return;
    cloth.flipSheds();
    loom.update({ firstShed: value });
    this.emit("loom");
    this.emit("cloth");
  }

  setView(patch) {
    this.design.view.update(patch);
    this.emit("view");
  }

  setLength(inches) {
    this.design.length = toNumber(inches, 0.5, 200, this.design.length);
    this.emit("length");
  }

  setRepeatShed(on) {
    this.repeatShed = Boolean(on);
    this.emit("weaver");
  }

  reportScale(scale) {
    this.measuredScale = scale;
    this.emit("scale", { scale });
  }

  /* ---- weaving ---- */

  throwPicks(count) {
    const n = toInt(count, 1, 200, 1);
    const specs = Array.from({ length: n }, (_, k) => ({
      y: this.design.activeYarn,
      same: k === 0 && this.repeatShed,
    }));
    this.repeatShed = false;
    if (this.weaver.enqueue(specs)) this.weaver.start();
    else this.say("The cloth is at the 4,000 pick limit.");
    this.emit("weaver");
  }

  weaveSequence() {
    const { added, reason } = this.weaver.enqueueSequence();
    if (added) { this.weaver.start(); return; }
    if (reason === "empty") this.say("Add stripes to the weft sequence first.");
    else if (reason === "reached") this.say(`The cloth already reaches ${this.design.length} in. Raise the length to keep weaving.`);
    else this.say("The cloth is at the 4,000 pick limit.");
  }

  togglePlay() {
    if (this.weaver.running) this.weaver.pause();
    else if (this.weaver.busy) this.weaver.start();
    else this.weaveSequence();
  }

  finish() { this.weaver.flush(); }

  stop() {
    this.weaver.stop();
    this.say("Stopped. Picks already woven stay in the cloth.");
  }

  undo(count = 1) {
    const wasBusy = this.weaver.busy;
    this.weaver.stop();
    const moved = this.design.cloth.undo(count);
    this.emit("cloth");
    if (moved) this.say(`Removed ${moved} pick${moved > 1 ? "s" : ""}. Redo puts them back.`);
    else if (wasBusy) this.say("Stopped weaving.");
  }

  redo(count = 1) {
    this.weaver.stop();
    this.design.cloth.redo(count);
    this.emit("cloth");
  }

  unweaveAll() {
    const count = this.design.cloth.length;
    this.undo(count);
    if (count) this.say(`Unwove ${count} picks. Redo restores them one at a time.`);
  }

  // Unweaves the `rows` newest picks (row 0 is the newest pick, nearest the heddle).
  unweaveNewest(rows) { this.undo(rows); }

  /* ---- what the next pick will do ---- */

  get nextShed() {
    return this.weaver.current?.shed ?? this.design.cloth.nextShed({ same: this.repeatShed });
  }
}
