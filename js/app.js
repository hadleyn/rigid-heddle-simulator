import { Application } from "../vendor/stimulus.js";
import ChipController from "./controllers/chip_controller.js";
import ClothController from "./controllers/cloth_controller.js";
import ExportController from "./controllers/export_controller.js";
import LoomController from "./controllers/loom_controller.js";
import PickerController from "./controllers/picker_controller.js";
import PresetsController from "./controllers/presets_controller.js";
import SequenceController from "./controllers/sequence_controller.js";
import StatusController from "./controllers/status_controller.js";
import ViewController from "./controllers/view_controller.js";
import WeavingController from "./controllers/weaving_controller.js";
import YarnsController from "./controllers/yarns_controller.js";
import { DesignStore } from "./models/design-store.js";
import { Studio } from "./studio.js";

const scheduler = {
  request: (callback) => requestAnimationFrame(callback),
  cancel: (id) => cancelAnimationFrame(id),
  now: () => performance.now(),
};

const application = new Application();
application.studio = new Studio({ store: new DesignStore(), scheduler });

application.register("chip", ChipController);
application.register("cloth", ClothController);
application.register("export", ExportController);
application.register("loom", LoomController);
application.register("picker", PickerController);
application.register("presets", PresetsController);
application.register("sequence", SequenceController);
application.register("status", StatusController);
application.register("view", ViewController);
application.register("weaving", WeavingController);
application.register("yarns", YarnsController);

window.addEventListener("pagehide", () => application.studio.saveNow());
application.start();
