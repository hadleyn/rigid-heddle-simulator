import { inkOn } from "../lib/color.js";
import StudioController from "./studio_controller.js";

// A small square swatch for one yarn. It repaints itself when the yarn changes color.
//
//   <button data-controller="chip" data-chip-yarn-id-value="3" data-chip-label-value="Yarn {letter}">
//     <span data-chip-target="letter"></span>
//   </button>
export default class extends StudioController {
  static targets = ["letter"];
  static values = { yarnId: Number, label: { type: String, default: "Yarn {letter}" } };

  connect() {
    this.subscribe("yarns", () => this.paint());
    this.paint();
  }

  yarnIdValueChanged() { this.paint(); }

  paint() {
    const { palette } = this.design;
    const id = this.yarnIdValue;
    const color = palette.colorOf(id);
    const letter = palette.letterOf(id);
    this.element.style.background = color;
    this.element.style.color = inkOn(color);
    this.element.setAttribute("aria-label", this.labelValue.replace("{letter}", letter));
    if (this.hasLetterTarget) this.letterTarget.textContent = letter;
  }
}
