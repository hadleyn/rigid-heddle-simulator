import { Controller } from "../../vendor/stimulus.js";

// Base class for controllers that talk to the Studio. It gives them the studio and design,
// and cleans up their subscriptions when Stimulus disconnects them.
export default class StudioController extends Controller {
  #unsubscribers = [];

  get studio() { return this.application.studio; }
  get design() { return this.studio.design; }

  subscribe(scopes, handler) {
    this.#unsubscribers.push(this.studio.subscribe(scopes, handler));
  }

  disconnect() {
    this.#unsubscribers.forEach((off) => off());
    this.#unsubscribers = [];
  }
}
