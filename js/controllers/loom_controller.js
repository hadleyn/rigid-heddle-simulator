import StudioController from "./studio_controller.js";

// Heddle and cloth settings: ends per inch, beat, yarn thickness, and how the loom is threaded.
export default class extends StudioController {
  static targets = [
    "epi", "ppi", "ppiOut", "warpFill", "warpFillOut", "weftFill", "weftFillOut", "firstThread", "firstShed",
  ];

  connect() {
    this.subscribe("loom", () => this.sync());
    this.sync();
  }

  // Copies the model into the controls, leaving alone a control the person is typing in.
  sync() {
    const loom = this.design.loom;
    this.#set(this.epiTarget, loom.epi);
    this.#set(this.ppiTarget, loom.ppi);
    this.#set(this.warpFillTarget, Math.round(loom.warpFill * 100));
    this.#set(this.weftFillTarget, Math.round(loom.weftFill * 100));
    this.#set(this.firstThreadTarget, loom.firstThread);
    this.#set(this.firstShedTarget, loom.firstShed);
    this.ppiOutTarget.textContent = `${loom.ppi} picks/in`;
    this.warpFillOutTarget.textContent = `${Math.round(loom.warpFill * 100)}%`;
    this.weftFillOutTarget.textContent = `${Math.round(loom.weftFill * 100)}%`;
  }

  #set(input, value) {
    if (document.activeElement !== input) input.value = value;
  }

  setEpi({ target }) { this.studio.setLoom({ epi: target.value }); }
  setPpi({ target }) { this.studio.setLoom({ ppi: target.value }); }
  setWarpFill({ target }) { this.studio.setLoom({ warpFill: target.value / 100 }); }
  setWeftFill({ target }) { this.studio.setLoom({ weftFill: target.value / 100 }); }
  setFirstThread({ target }) { this.studio.setLoom({ firstThread: target.value }); }
  setFirstShed({ target }) { this.studio.setFirstShed(target.value); }
}
