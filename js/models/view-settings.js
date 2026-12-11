import { toInt } from "../lib/color.js";
import { INSTANT } from "./limits.js";

// How the cloth is shown and how fast it is woven. These are preferences, not part of the weaving.
export class ViewSettings {
  fit = true;       // scale the cloth to the window width
  zoom = 60;        // pixels per inch when not fitting
  texture = true;   // draw yarn twist
  speed = 14;       // picks per second, or INSTANT

  constructor(settings = {}) { this.update(settings); }

  update(patch) {
    if ("fit" in patch) this.fit = Boolean(patch.fit);
    if ("texture" in patch) this.texture = Boolean(patch.texture);
    if ("zoom" in patch) this.zoom = toInt(patch.zoom, 12, 260, this.zoom);
    if ("speed" in patch) this.speed = toInt(patch.speed, 1, INSTANT, this.speed);
    return this;
  }

  get instant() { return this.speed >= INSTANT; }

  toJSON() {
    const { fit, zoom, texture, speed } = this;
    return { fit, zoom, texture, speed };
  }
}
