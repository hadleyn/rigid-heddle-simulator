import { toNumber } from "../lib/color.js";
import { stripGradient } from "../lib/strip.js";
import { MAX_ENDS } from "../models/limits.js";
import StudioController from "./studio_controller.js";

// Editor for a warp or weft sequence. One controller per sequence; `kind` says which.
//
// Sections and stripes are cloned from the templates in index.html. Every action button carries
// its position as Stimulus params (data-sequence-section-param, data-sequence-stripe-param),
// so the handlers below never have to search the DOM for "which one was clicked".
export default class extends StudioController {
  static targets = ["sections", "times", "mirror", "fitInches", "strip", "total"];
  static values = { kind: String };

  connect() {
    this.subscribe([this.kindValue, "yarns", "loom"], ({ scope, structure }) => {
      if (structure || scope === "design") this.render();
      else this.refresh();
    });
    this.render();
  }

  get sequence() { return this.design[this.kindValue]; }
  get unit() { return this.kindValue === "warp" ? "ends" : "picks"; }

  /* ---- drawing the editor ---- */

  render() {
    const sectionTemplate = document.getElementById("seq-section-template");
    const stripeTemplate = document.getElementById("seq-stripe-template");
    const { sections } = this.sequence;
    const nodes = sections.map((section, si) => {
      const el = sectionTemplate.content.firstElementChild.cloneNode(true);
      el.querySelector("[data-role=repeat]").value = section.rep;
      el.querySelector("[data-role=repeat]").setAttribute("aria-label", `${this.kindValue} section ${si + 1} repeats`);
      el.querySelector("[data-role=up]").disabled = si === 0;
      el.querySelector("[data-role=down]").disabled = si === sections.length - 1;
      this.#setParams(el, { section: si });

      const stripes = el.querySelector("[data-role=stripes]");
      const addButton = stripes.firstElementChild;
      section.stripes.forEach((stripe, ti) => {
        const node = stripeTemplate.content.firstElementChild.cloneNode(true);
        node.querySelector("[data-controller~=chip]").dataset.chipYarnIdValue = stripe.y;
        const count = node.querySelector("[data-role=count]");
        count.value = stripe.n;
        count.setAttribute("aria-label", `${this.kindValue} section ${si + 1} stripe ${ti + 1} ${this.unit}`);
        this.#setParams(node, { section: si, stripe: ti });
        stripes.insertBefore(node, addButton);
      });
      return el;
    });
    if (nodes.length) {
      this.sectionsTarget.replaceChildren(...nodes);
    } else {
      const empty = document.createElement("p");
      empty.className = "muted small-text spaced";
      empty.textContent = "No sections yet.";
      this.sectionsTarget.replaceChildren(empty);
    }
    this.refresh();
  }

  // Updates the numbers and previews without touching inputs the person may be typing in.
  refresh() {
    const { design, sequence, unit } = this;
    this.sectionsTarget.querySelectorAll("[data-role=count-label]").forEach((el, si) => {
      el.textContent = `${sequence.sectionLength(si)} ${unit}`;
    });
    const threads = this.kindValue === "warp" ? design.warpThreads : design.weftThreads;
    this.stripTarget.style.background = stripGradient(threads, (id) => design.palette.colorOf(id));
    this.totalTarget.textContent = this.#summary(threads.length);
    if (this.hasTimesTarget && document.activeElement !== this.timesTarget) this.timesTarget.value = sequence.times;
    if (this.hasMirrorTarget) this.mirrorTarget.checked = sequence.mirror;
  }

  #summary(count) {
    const { design } = this;
    if (this.kindValue === "warp") {
      if (!count) return "The warp is empty.";
      const limit = design.warpTruncated ? ` Limited to ${MAX_ENDS} ends.` : "";
      return `${count} ends, ${design.warpWidth.toFixed(1)} in wide at ${design.loom.epi} ends per inch.${limit}`;
    }
    if (!count) return "The weft sequence is empty.";
    return `${count} picks per loop, ${(count / design.loom.ppi).toFixed(1)} in at ${design.loom.ppi} picks per inch.`;
  }

  #setParams(root, params) {
    for (const el of root.querySelectorAll("[data-action]")) {
      for (const [name, value] of Object.entries(params)) {
        el.setAttribute(`data-sequence-${name}-param`, value);
      }
    }
  }

  #edit(change, structure = false) {
    this.studio.editSequence(this.kindValue, change, { structure });
  }

  /* ---- adding sections ---- */

  addBlock() { this.#edit((s) => s.addBlock(this.design.activeYarn), true); }

  addRepeat() {
    const { palette, activeYarn } = this.design;
    const other = palette.yarns.find((y) => y.id !== activeYarn) ?? palette.first;
    this.#edit((s) => s.addRepeat(activeYarn, other.id), true);
  }

  copyFromWarp() { this.studio.copyWarpToWeft(); }

  /* ---- editing a section ---- */

  setRepeat({ params: { section }, target }) { this.#edit((s) => s.setRepeat(section, target.value)); }
  moveUp({ params: { section } }) { this.#edit((s) => s.moveSection(section, -1), true); }
  moveDown({ params: { section } }) { this.#edit((s) => s.moveSection(section, 1), true); }
  duplicate({ params: { section } }) { this.#edit((s) => s.duplicateSection(section), true); }
  remove({ params: { section } }) { this.#edit((s) => s.removeSection(section), true); }
  addStripe({ params: { section } }) { this.#edit((s) => s.addStripe(section, this.design.activeYarn), true); }

  /* ---- editing a stripe ---- */

  setCount({ params: { section, stripe }, target }) { this.#edit((s) => s.setCount(section, stripe, target.value)); }
  removeStripe({ params: { section, stripe } }) { this.#edit((s) => s.removeStripe(section, stripe), true); }

  pickYarn({ params: { section, stripe }, currentTarget }) {
    const current = this.sequence.sections[section]?.stripes[stripe]?.y;
    this.dispatch("open", {
      prefix: "picker",
      target: window,
      detail: {
        anchor: currentTarget,
        current,
        onPick: (id) => this.#edit((s) => s.setYarn(section, stripe, id), true),
      },
    });
  }

  /* ---- whole-sequence options ---- */

  setTimes({ target }) { this.#edit((s) => s.setTimes(target.value)); }
  setMirror({ target }) { this.#edit((s) => { s.mirror = target.checked; }); }

  fit() {
    if (!this.sequence.passLength) {
      this.studio.say("Add warp stripes first.");
      return;
    }
    const inches = toNumber(this.fitInchesTarget.value, 1, 60, 8);
    this.#edit((s) => s.fitTo(inches * this.design.loom.epi, MAX_ENDS));
  }
}
