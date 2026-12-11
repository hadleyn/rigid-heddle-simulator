import { Design } from "./design.js";

// Saves and restores a design in the browser's local storage. Every call is safe to make
// when storage is missing or full: it quietly does nothing.
export class DesignStore {
  constructor({ key = "rigid-heddle-sim-v2", legacyKey = "rigid-heddle-sim-v1", storage } = {}) {
    this.key = key;
    this.legacyKey = legacyKey;
    this.storage = storage ?? DesignStore.#browserStorage();
  }

  static #browserStorage() {
    try { return globalThis.localStorage ?? null; } catch { return null; }
  }

  load() {
    if (!this.storage) return null;
    try {
      const current = this.storage.getItem(this.key);
      if (current) return Design.fromJSON(JSON.parse(current));
      const legacy = this.storage.getItem(this.legacyKey);
      if (legacy) return Design.fromLegacy(JSON.parse(legacy));
    } catch { /* fall through to a fresh design */ }
    return null;
  }

  save(design) {
    if (!this.storage) return false;
    try {
      this.storage.setItem(this.key, JSON.stringify(design));
      return true;
    } catch {
      return false;
    }
  }
}
