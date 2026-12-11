import { HEDDLE_UP } from "../models/loom.js";
import StudioController from "./studio_controller.js";

// The weaving toolbar: choose a weft yarn, throw picks, undo and redo, run the weft sequence.
export default class extends StudioController {
  static targets = [
    "stats", "brush", "brushTemplate", "count", "same", "nextShed",
    "undo", "undo10", "redo", "clear", "play", "finish", "stop", "length", "speed", "speedOut",
  ];

  connect() {
    this.subscribe(["cloth", "weaver", "warp", "loom", "view", "length", "brush", "yarns"], ({ scope, structure }) => {
      if (scope === "design" || scope === "brush" || structure) this.renderBrush();
      this.update();
    });
    this.renderBrush();
    this.update();
  }

  /* ---- showing state ---- */

  renderBrush() {
    const { palette, activeYarn } = this.design;
    const chips = palette.yarns.map((yarn) => {
      const chip = this.brushTemplateTarget.content.firstElementChild.cloneNode(true);
      chip.dataset.chipYarnIdValue = yarn.id;
      chip.dataset.weavingYarnParam = yarn.id;
      chip.setAttribute("aria-pressed", String(yarn.id === activeYarn));
      return chip;
    });
    this.brushTarget.replaceChildren(...chips);
  }

  update() {
    const { design, studio } = this;
    const { cloth, view } = design;
    const busy = studio.weaver.busy;
    const running = studio.weaver.running;

    this.statsTarget.textContent =
      `${design.warpThreads.length} ends · ${design.warpWidth.toFixed(1)} in wide · ` +
      `${cloth.length} picks · ${design.clothLength.toFixed(1)} in long`;
    this.nextShedTarget.textContent =
      `Next: ${studio.nextShed === HEDDLE_UP ? "heddle up, holes raised" : "heddle down, slots raised"}`;

    this.undoTarget.disabled = !cloth.length && !busy;
    this.undo10Target.disabled = !cloth.length;
    this.clearTarget.disabled = !cloth.length && !busy;
    this.redoTarget.disabled = !cloth.redoStack.length;
    this.stopTarget.disabled = !busy;
    this.finishTarget.disabled = !busy;
    this.playTarget.textContent = running ? "Pause" : busy ? "Resume" : "Weave sequence";

    this.sameTarget.checked = studio.repeatShed;
    this.speedOutTarget.textContent = view.instant ? "instant" : `${view.speed} picks/s`;
    if (document.activeElement !== this.lengthTarget) this.lengthTarget.value = design.length;
    if (document.activeElement !== this.speedTarget) this.speedTarget.value = view.speed;
  }

  /* ---- actions ---- */

  pickBrush({ params: { yarn } }) { this.studio.setActiveYarn(yarn); }
  setSame({ target }) { this.studio.setRepeatShed(target.checked); }
  throw() { this.studio.throwPicks(this.countTarget.value); }

  undo() { this.studio.undo(1); }
  undoTen() { this.studio.undo(10); }
  redo() { this.studio.redo(1); }
  clear() { this.studio.unweaveAll(); }

  play() { this.studio.togglePlay(); }
  finish() { this.studio.finish(); }
  stop() { this.studio.stop(); }

  setLength({ target }) { this.studio.setLength(target.value); }
  setSpeed({ target }) { this.studio.setView({ speed: target.value }); }

  // Ctrl or Cmd+Z undoes a pick, with Shift (or Ctrl+Y) it redoes. Typing fields keep their own undo.
  shortcut(event) {
    if (event.target.closest("input, select, textarea")) return;
    if (!(event.ctrlKey || event.metaKey)) return;
    const key = event.key.toLowerCase();
    if (key === "z") {
      event.preventDefault();
      if (event.shiftKey) this.studio.redo(1); else this.studio.undo(1);
    } else if (key === "y") {
      event.preventDefault();
      this.studio.redo(1);
    }
  }
}
