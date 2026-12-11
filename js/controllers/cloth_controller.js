import { ClothRenderer } from "../render/cloth-renderer.js";
import StudioController from "./studio_controller.js";

// The cloth canvas. It redraws whenever the design, the weaving or the window size changes,
// and turns pointer movement into the "unweave back to this row" interaction.
export default class extends StudioController {
  static targets = ["canvas"];

  #renderer = null;
  #hoverRow = -1;
  #drawQueued = false;
  #resizeObserver = null;

  connect() {
    this.#renderer = new ClothRenderer(this.canvasTarget, this.element);
    this.subscribe(["yarns", "warp", "weft", "loom", "view", "cloth", "weaver"], () => this.#schedule());
    this.#resizeObserver = new ResizeObserver(() => this.#schedule());
    this.#resizeObserver.observe(this.element);
    document.fonts?.ready.then(() => this.#schedule());
    this.#draw();
  }

  disconnect() {
    this.#resizeObserver?.disconnect();
    super.disconnect();
  }

  // Several changes in one frame cost one redraw.
  #schedule() {
    if (this.#drawQueued) return;
    this.#drawQueued = true;
    requestAnimationFrame(() => {
      this.#drawQueued = false;
      this.#draw();
    });
  }

  #draw() {
    const { studio, design } = this;
    const metrics = this.#renderer.render({
      design,
      pending: studio.weaver.current,
      nextShed: studio.nextShed,
      hoverRow: this.#hoverRow,
    });
    if (metrics.scale !== studio.measuredScale) studio.reportScale(metrics.scale);
  }

  hover(event) {
    const row = this.#renderer.rowAt(event.clientX, event.clientY);
    if (row === this.#hoverRow) return;
    this.#hoverRow = row;
    this.canvasTarget.style.cursor = row > 0 ? "pointer" : "default";
    this.#schedule();
  }

  leave() {
    if (this.#hoverRow === -1) return;
    this.#hoverRow = -1;
    this.#schedule();
  }

  click(event) {
    const row = this.#renderer.rowAt(event.clientX, event.clientY);
    if (row <= 0) return;
    this.#hoverRow = -1;
    this.studio.unweaveNewest(row);
  }
}
