import StudioController from "./studio_controller.js";

const HINT = "Click any row in the cloth to unweave back to it.";

// The live status line under the toolbar. It shows a message for a few seconds, then the hint.
export default class extends StudioController {
  #timer = 0;

  connect() {
    this.element.textContent = HINT;
    this.subscribe("message", ({ message }) => {
      this.element.textContent = message;
      clearTimeout(this.#timer);
      this.#timer = setTimeout(() => { this.element.textContent = HINT; }, 7000);
    });
  }

  disconnect() {
    clearTimeout(this.#timer);
    super.disconnect();
  }
}
