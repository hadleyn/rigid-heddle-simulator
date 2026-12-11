import { MAX_PICKS } from "./limits.js";

// Throws weft picks into the cloth, one at a time, either instantly or paced like a weaver.
//
// Picks wait in `queue`. The one being thrown is `current`:
//   { spec: { y, same?, si? }, shed, progress: 0..1, direction: 1 | -1 }
// When progress reaches 1 the pick is committed to the cloth.
//
// The scheduler is injected ({ request, cancel, now }) so the engine runs the same in a
// browser frame loop and in a test with a fake clock.
export class Weaver extends EventTarget {
  queue = [];
  current = null;
  running = false;

  #frameId = 0;
  #lastTime = 0;

  constructor({ design, scheduler }) {
    super();
    this.design = design;
    this.scheduler = scheduler;
  }

  get cloth() { return this.design.cloth; }
  get busy() { return this.current !== null || this.queue.length > 0; }
  get pendingCount() { return this.cloth.length + this.queue.length + (this.current ? 1 : 0); }

  /* ---- queueing ---- */

  // Adds picks to the queue, up to the cloth's pick limit. Returns how many were added.
  enqueue(specs) {
    const room = MAX_PICKS - this.pendingCount;
    if (room <= 0) return 0;
    const added = specs.slice(0, room);
    this.queue.push(...added);
    return added.length;
  }

  // Queues enough picks from the weft sequence to reach the design's target length.
  // Returns { added, reason } where reason explains a zero: "empty", "reached" or "full".
  enqueueSequence() {
    const weft = this.design.weftThreads;
    if (!weft.length) return { added: 0, reason: "empty" };
    const need = this.design.targetPicks - this.pendingCount;
    if (need <= 0) return { added: 0, reason: "reached" };
    let position = this.#nextSequencePosition(weft.length);
    const specs = [];
    for (let k = 0; k < need; k++) {
      specs.push({ y: weft[position], si: position });
      position = (position + 1) % weft.length;
    }
    const added = this.enqueue(specs);
    return { added, reason: added ? null : "full" };
  }

  #nextSequencePosition(length) {
    for (let q = this.queue.length - 1; q >= 0; q--) {
      if (this.queue[q].si !== undefined) return (this.queue[q].si + 1) % length;
    }
    if (this.current?.spec.si !== undefined) return (this.current.spec.si + 1) % length;
    const last = this.cloth.lastSequenceIndex();
    return last === undefined ? 0 : (last + 1) % length;
  }

  /* ---- control ---- */

  start() {
    if (this.running) return;
    this.running = true;
    this.#lastTime = this.scheduler.now();
    this.#frameId = this.scheduler.request(this.#frame);
    this.#notify();
  }

  pause() {
    this.#cancelFrame();
    this.running = false;
    this.#notify();
  }

  // Drops everything not yet woven, including the pick in the shuttle.
  stop() {
    this.queue = [];
    this.current = null;
    this.pause();
  }

  // Weaves everything queued right now.
  flush() {
    let guard = MAX_PICKS + 5;
    while ((this.current || this.queue.length) && guard-- > 0) {
      if (!this.current && !this.#startNext()) break;
      this.#commit();
    }
    this.#cancelFrame();
    this.running = false;
    this.#notify();
  }

  // Advances the shuttle by `dt` seconds. Called by the frame loop; tests call it directly.
  step(dt) {
    if (!this.running) return;
    const { view } = this.design;
    if (view.instant) {
      this.flush();
      return;
    }
    if (!this.current) this.#startNext();
    if (this.current) {
      this.current.progress += dt * view.speed;
      let guard = 300;
      while (this.current && this.current.progress >= 1 && guard-- > 0) {
        const carry = this.current.progress - 1;
        this.#commit();
        if (this.#startNext()) this.current.progress = carry;
      }
    }
    if (!this.current && !this.queue.length) this.running = false;
  }

  /* ---- internals ---- */

  #startNext() {
    const spec = this.queue.shift();
    if (!spec) { this.current = null; return false; }
    this.current = {
      spec,
      shed: this.cloth.nextShed({ same: Boolean(spec.same) }),
      progress: 0,
      direction: this.cloth.length % 2 === 0 ? 1 : -1,   // the shuttle alternates sides
    };
    return true;
  }

  #commit() {
    if (!this.current) return;
    const { spec, shed } = this.current;
    this.cloth.append({ y: spec.y, shed, si: spec.si });
    this.current = null;
  }

  #frame = (time) => {
    this.#frameId = 0;
    if (!this.running) return;
    const dt = Math.min(0.1, (time - this.#lastTime) / 1000);
    this.#lastTime = time;
    this.step(dt);
    this.#notify();
    if (this.running) this.#frameId = this.scheduler.request(this.#frame);
  };

  #cancelFrame() {
    if (this.#frameId) this.scheduler.cancel(this.#frameId);
    this.#frameId = 0;
  }

  #notify() { this.dispatchEvent(new Event("change")); }
}
