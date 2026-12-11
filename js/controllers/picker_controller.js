import StudioController from "./studio_controller.js";

// A small popover for choosing a yarn. Other controllers open it by dispatching
// `picker:open` with { anchor, current, onPick }.
export default class extends StudioController {
  static targets = ["grid", "chip"];

  #anchor = null;
  #onPick = null;

  open({ detail: { anchor, current, onPick } }) {
    this.close();
    this.#anchor = anchor;
    this.#onPick = onPick;
    const { palette } = this.design;
    const chips = palette.yarns.map((yarn) => {
      const chip = this.chipTarget.content.firstElementChild.cloneNode(true);
      chip.dataset.chipYarnIdValue = yarn.id;
      chip.dataset.pickerYarnParam = yarn.id;
      chip.setAttribute("aria-pressed", String(yarn.id === current));
      return chip;
    });
    this.gridTarget.replaceChildren(...chips);
    this.element.hidden = false;
    this.#position(anchor);
    (this.gridTarget.querySelector("[aria-pressed=true]") ?? this.gridTarget.querySelector("button"))?.focus();
  }

  choose({ params: { yarn } }) {
    const callback = this.#onPick;
    this.close();
    callback?.(yarn);
  }

  newYarn() {
    const callback = this.#onPick;
    this.close();
    callback?.(this.studio.addYarn().id);
  }

  close() {
    this.element.hidden = true;
    this.#onPick = null;
  }

  // Close on a press outside the popover, or on Escape (returning focus to where it came from).
  outside(event) {
    if (this.element.hidden) return;
    if (!this.element.contains(event.target) && !this.#anchor?.contains(event.target)) this.close();
  }

  key(event) {
    if (this.element.hidden || event.key !== "Escape") return;
    const anchor = this.#anchor;
    this.close();
    anchor?.focus();
  }

  #position(anchor) {
    const rect = anchor.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = this.element;
    const left = Math.min(Math.max(rect.left, 8), window.innerWidth - width - 8);
    const below = rect.bottom + 6;
    const top = below + height > window.innerHeight ? Math.max(8, rect.top - height - 6) : below;
    this.element.style.left = `${left}px`;
    this.element.style.top = `${top}px`;
  }
}
