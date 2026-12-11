import StudioController from "./studio_controller.js";

// The yarn list: one row per yarn with a color picker and a remove button.
export default class extends StudioController {
  static targets = ["list", "row"];

  connect() {
    this.subscribe("yarns", ({ scope, structure }) => {
      if (structure || scope === "design") this.render();
      else this.updateReadouts();
    });
    this.render();
  }

  render() {
    const { palette } = this.design;
    const rows = palette.yarns.map((yarn) => {
      const row = this.rowTarget.content.firstElementChild.cloneNode(true);
      const letter = palette.letterOf(yarn.id);
      row.dataset.yarnId = yarn.id;
      row.querySelector("[data-role=letter]").textContent = letter;
      const input = row.querySelector("input");
      input.value = yarn.color;
      input.setAttribute("aria-label", `Color of yarn ${letter}`);
      input.dataset.yarnsIdParam = yarn.id;
      const remove = row.querySelector("button");
      remove.dataset.yarnsIdParam = yarn.id;
      remove.setAttribute("aria-label", `Remove yarn ${letter}`);
      remove.disabled = palette.size <= 1;
      row.querySelector("[data-role=hex]").textContent = yarn.color;
      return row;
    });
    this.listTarget.replaceChildren(...rows);
  }

  // Colors changed but the list did not: update text without rebuilding, so the open color picker stays open.
  updateReadouts() {
    const { palette } = this.design;
    for (const row of this.listTarget.children) {
      row.querySelector("[data-role=hex]").textContent = palette.colorOf(Number(row.dataset.yarnId));
    }
  }

  add() { this.studio.addYarn(); }

  recolor({ params: { id }, target }) { this.studio.setYarnColor(id, target.value); }

  remove({ params: { id } }) { this.studio.removeYarn(id); }
}
