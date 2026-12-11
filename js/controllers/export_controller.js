import { ClothRenderer } from "../render/cloth-renderer.js";
import StudioController from "./studio_controller.js";

const FILE_NAME = "rigid-heddle-cloth.png";

// Exports the woven cloth as a PNG: save it as a file, or copy it to the clipboard.
// Both show a preview, so the image can still be saved by hand where the page is not allowed to
// start a download (an embedded viewer, for example).
export default class extends StudioController {
  static targets = ["size", "loom", "preview", "image", "hint"];

  #previewUrl = null;

  disconnect() {
    this.#revokePreview();
    super.disconnect();
  }

  async save() {
    const made = await this.#make();
    if (!made) return;
    const link = document.createElement("a");
    link.href = this.#previewUrl;
    link.download = FILE_NAME;
    document.body.append(link);
    link.click();
    link.remove();
    this.studio.say(`Exported ${FILE_NAME}, ${made.width} × ${made.height} px.`);
  }

  async copy() {
    const made = await this.#make();
    if (!made) return;
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": made.blob })]);
      this.studio.say("Copied the image. Paste it into a document or message.");
    } catch {
      this.studio.say("This page cannot use the clipboard here. Right-click or long-press the preview to save the image.");
    }
  }

  async #make() {
    const renderer = new ClothRenderer(document.createElement("canvas"), null);
    const out = renderer.exportImage(this.design, {
      pxPerInch: Number(this.sizeTarget.value),
      withLoom: this.loomTarget.checked,
    });
    if (!out) {
      this.studio.say("Weave some picks first, then export.");
      return null;
    }
    const blob = await new Promise((resolve) => out.canvas.toBlob(resolve, "image/png"));
    if (!blob) {
      this.studio.say("The browser could not make that image. Try a smaller size.");
      return null;
    }
    const made = { blob, width: out.canvas.width, height: out.canvas.height };
    this.#showPreview(blob, out, made);
    return made;
  }

  #showPreview(blob, out, { width, height }) {
    this.#revokePreview();
    this.#previewUrl = URL.createObjectURL(blob);
    this.imageTarget.src = this.#previewUrl;
    this.imageTarget.alt = `Exported cloth, ${width} by ${height} pixels`;
    this.hintTarget.textContent =
      `${width} × ${height} px at ${Math.round(out.pxPerInch)} px per inch.` +
      (out.reduced ? " Reduced from the size you chose to stay within browser limits." : "");
    this.previewTarget.hidden = false;
  }

  #revokePreview() {
    if (this.#previewUrl) URL.revokeObjectURL(this.#previewUrl);
    this.#previewUrl = null;
  }
}
