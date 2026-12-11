import StudioController from "./studio_controller.js";

// Zoom, fit-to-window and yarn texture.
export default class extends StudioController {
  static targets = ["fit", "texture", "zoom", "zoomOut"];

  connect() {
    this.subscribe(["view", "scale"], () => this.sync());
    this.sync();
  }

  sync() {
    const { view } = this.design;
    const shown = Math.round(view.fit ? this.studio.measuredScale || view.zoom : view.zoom);
    this.fitTarget.checked = view.fit;
    this.textureTarget.checked = view.texture;
    this.zoomTarget.disabled = view.fit;
    this.zoomTarget.value = shown;
    this.zoomOutTarget.textContent = `${shown} px/in`;
  }

  // Turning fit off keeps the zoom the cloth was just shown at, so nothing jumps.
  setFit({ target }) {
    const patch = { fit: target.checked };
    if (!target.checked && this.studio.measuredScale) patch.zoom = Math.round(this.studio.measuredScale);
    this.studio.setView(patch);
  }

  setZoom({ target }) { this.studio.setView({ zoom: target.value }); }
  setTexture({ target }) { this.studio.setView({ texture: target.checked }); }
}
