import { PRESETS } from "../data/presets.js";
import StudioController from "./studio_controller.js";

// The row of example designs. Each button comes from the item template.
export default class extends StudioController {
  static targets = ["item"];

  connect() {
    PRESETS.forEach((preset, index) => {
      const button = this.itemTarget.content.firstElementChild.cloneNode(true);
      button.textContent = preset.name;
      button.dataset.presetsIndexParam = index;
      this.element.append(button);
    });
  }

  load({ params: { index } }) {
    this.studio.loadPreset(PRESETS[index]);
  }
}
