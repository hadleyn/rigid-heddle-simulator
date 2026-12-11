import assert from "node:assert/strict";
import { test } from "node:test";

import { PRESETS } from "../js/data/presets.js";
import { Cloth } from "../js/models/cloth.js";
import { Design } from "../js/models/design.js";
import { DesignStore } from "../js/models/design-store.js";
import { HEDDLE_DOWN, HEDDLE_UP, Loom } from "../js/models/loom.js";
import { Palette } from "../js/models/palette.js";
import { Sequence } from "../js/models/sequence.js";
import { Weaver } from "../js/models/weaver.js";

/* ---- Palette ---- */

test("palette gives yarns stable ids and letters by position", () => {
  const p = new Palette(["#111111", "#222222", "#333333"]);
  assert.deepEqual(p.yarns.map((y) => p.letterOf(y.id)), ["A", "B", "C"]);
  const removed = p.yarns[0].id;
  assert.equal(p.remove(removed), p.first.id);
  assert.equal(p.letterOf(p.first.id), "A");   // letters follow position, ids do not change
  assert.equal(p.has(removed), false);
});

test("palette refuses to remove its last yarn", () => {
  const p = new Palette(["#111111"]);
  assert.equal(p.remove(p.first.id), null);
  assert.equal(p.size, 1);
});

test("palette round-trips through JSON and keeps issuing fresh ids", () => {
  const p = new Palette(["#111111", "#222222"]);
  const copy = Palette.fromJSON(JSON.parse(JSON.stringify(p)));
  const fresh = copy.add("#444444");
  assert.ok(!p.yarns.some((y) => y.id === fresh.id));
});

/* ---- Sequence ---- */

const seq = (sections, extra = {}) => new Sequence({ sections, ...extra });

test("sequence expands repeats in order", () => {
  const s = seq([{ rep: 2, stripes: [{ y: 1, n: 2 }, { y: 2, n: 1 }] }]);
  assert.deepEqual(s.expand(100), [1, 1, 2, 1, 1, 2]);
  assert.equal(s.baseLength, 6);
});

test("sequence mirror reverses the whole pass and times repeats it", () => {
  const s = seq([{ rep: 1, stripes: [{ y: 1, n: 1 }, { y: 2, n: 2 }] }], { mirror: true, times: 2 });
  assert.deepEqual(s.expand(100, { useTimes: true }), [1, 2, 2, 2, 2, 1, 1, 2, 2, 2, 2, 1]);
  assert.equal(s.rawLength({ useTimes: true }), 12);
  assert.deepEqual(s.expand(100), [1, 2, 2, 2, 2, 1]);   // weft ignores times
});

test("sequence expand stops at the cap", () => {
  const s = seq([{ rep: 99, stripes: [{ y: 1, n: 999 }] }]);
  assert.equal(s.expand(50).length, 50);
});

test("sequence fitTo picks repeats near a target width and respects the cap", () => {
  const s = seq([{ rep: 1, stripes: [{ y: 1, n: 8 }, { y: 2, n: 8 }] }]);
  assert.equal(s.fitTo(80, 1200), 5);
  assert.equal(s.fitTo(100000, 1200), 75);
  assert.equal(s.fitTo(1, 1200), 1);
});

test("sequence editing clamps values and removes empty sections", () => {
  const s = seq([{ rep: 1, stripes: [{ y: 1, n: 4 }] }]);
  s.setRepeat(0, 500);
  s.setCount(0, 0, -3);
  assert.equal(s.sections[0].rep, 99);
  assert.equal(s.sections[0].stripes[0].n, 1);
  s.removeStripe(0, 0);
  assert.equal(s.sections.length, 0);
});

test("sequence moves and duplicates sections", () => {
  const s = seq([{ rep: 1, stripes: [{ y: 1, n: 1 }] }, { rep: 2, stripes: [{ y: 2, n: 1 }] }]);
  assert.equal(s.moveSection(0, -1), false);
  assert.equal(s.moveSection(0, 1), true);
  assert.deepEqual(s.sections.map((x) => x.rep), [2, 1]);
  s.duplicateSection(0);
  assert.equal(s.sections.length, 3);
  s.sections[1].rep = 7;
  assert.equal(s.sections[0].rep, 2);   // the copy is independent
});

/* ---- Loom ---- */

test("loom alternates holes and slots and flips with the first thread", () => {
  const loom = new Loom();
  assert.deepEqual([0, 1, 2, 3].map((i) => loom.isHole(i)), [true, false, true, false]);
  loom.update({ firstThread: "slot" });
  assert.deepEqual([0, 1, 2, 3].map((i) => loom.isHole(i)), [false, true, false, true]);
});

test("heddle up raises holes, heddle down raises slots", () => {
  const loom = new Loom();
  assert.equal(loom.warpOver(0, HEDDLE_UP), true);
  assert.equal(loom.warpOver(1, HEDDLE_UP), false);
  assert.equal(loom.warpOver(0, HEDDLE_DOWN), false);
  assert.equal(loom.warpOver(1, HEDDLE_DOWN), true);
});

test("loom clamps settings", () => {
  const loom = new Loom({ epi: 999, ppi: 1, warpFill: 5, weftFill: 0 });
  assert.deepEqual([loom.epi, loom.ppi, loom.warpFill, loom.weftFill], [40, 4, 1, 0.4]);
});

/* ---- Cloth ---- */

test("cloth alternates sheds, and same-shed makes a float", () => {
  const cloth = new Cloth(new Loom());
  assert.equal(cloth.nextShed(), HEDDLE_UP);
  cloth.append({ y: 1, shed: cloth.nextShed() });
  assert.equal(cloth.nextShed(), HEDDLE_DOWN);
  assert.equal(cloth.nextShed({ same: true }), HEDDLE_UP);
});

test("cloth undo and redo move picks between stacks in order", () => {
  const cloth = new Cloth(new Loom());
  for (let k = 0; k < 5; k++) cloth.append({ y: k, shed: k % 2 });
  assert.equal(cloth.undo(2), 2);
  assert.deepEqual(cloth.picks.map((p) => p.y), [0, 1, 2]);
  assert.equal(cloth.redo(1), 1);
  assert.deepEqual(cloth.picks.map((p) => p.y), [0, 1, 2, 3]);
  cloth.append({ y: 9, shed: 0 });
  assert.equal(cloth.redoStack.length, 0);   // weaving anew drops the redo history
});

test("cloth clear is undoable", () => {
  const cloth = new Cloth(new Loom());
  for (let k = 0; k < 3; k++) cloth.append({ y: k, shed: k % 2 });
  cloth.clear();
  assert.equal(cloth.length, 0);
  cloth.redo(3);
  assert.deepEqual(cloth.picks.map((p) => p.y), [0, 1, 2]);
});

/* ---- Weaver ---- */

function fakeScheduler() {
  let now = 0;
  const pending = new Map();
  let id = 0;
  return {
    request: (cb) => { pending.set(++id, cb); return id; },
    cancel: (n) => pending.delete(n),
    now: () => now,
    // Runs queued frame callbacks, advancing the clock by `ms`.
    tick(ms) {
      now += ms;
      const batch = [...pending.entries()];
      pending.clear();
      for (const [, cb] of batch) cb(now);
    },
    get waiting() { return pending.size; },
  };
}

function plainDesign() {
  const design = Design.fromPreset(PRESETS[0]);   // gingham, 8 in at 10 ppi = 80 picks
  design.view.update({ speed: 10 });
  return design;
}

test("weaver queues the sequence up to the target length", () => {
  const design = plainDesign();
  const weaver = new Weaver({ design, scheduler: fakeScheduler() });
  const { added } = weaver.enqueueSequence();
  assert.equal(added, 80);
  assert.equal(weaver.enqueueSequence().reason, "reached");
  weaver.flush();
  assert.equal(design.cloth.length, 80);
  assert.equal(weaver.busy, false);
});

test("weaver follows the weft sequence in order and alternates sheds", () => {
  const design = plainDesign();
  const weaver = new Weaver({ design, scheduler: fakeScheduler() });
  weaver.enqueueSequence();
  weaver.flush();
  const weft = design.weftThreads;
  design.cloth.picks.forEach((pick, k) => {
    assert.equal(pick.y, weft[k % weft.length]);
    assert.equal(pick.shed, k % 2);
  });
});

test("weaver paces picks by speed and commits as time passes", () => {
  const design = plainDesign();            // 10 picks per second
  const clock = fakeScheduler();
  const weaver = new Weaver({ design, scheduler: clock });
  weaver.enqueue([{ y: design.activeYarn }, { y: design.activeYarn }, { y: design.activeYarn }]);
  weaver.start();
  clock.tick(50);                           // half a pick
  assert.equal(design.cloth.length, 0);
  assert.ok(weaver.current.progress > 0.4 && weaver.current.progress < 0.6);
  clock.tick(100);
  assert.equal(design.cloth.length, 1);
  clock.tick(100); clock.tick(100);
  assert.equal(design.cloth.length, 3);
  assert.equal(weaver.running, false);
  assert.equal(clock.waiting, 0);           // no frame left scheduled once idle
});

test("weaver pause keeps the queue and resume continues it", () => {
  const design = plainDesign();
  const clock = fakeScheduler();
  const weaver = new Weaver({ design, scheduler: clock });
  weaver.enqueue(Array.from({ length: 5 }, () => ({ y: design.activeYarn })));
  weaver.start();
  clock.tick(100); clock.tick(100);
  weaver.pause();
  const woven = design.cloth.length;
  clock.tick(500);
  assert.equal(design.cloth.length, woven);
  assert.equal(weaver.busy, true);
  weaver.start();
  clock.tick(100); clock.tick(100); clock.tick(100); clock.tick(100);
  assert.equal(design.cloth.length, 5);
});

test("weaver stop drops the queue and the pick in the shuttle", () => {
  const design = plainDesign();
  const clock = fakeScheduler();
  const weaver = new Weaver({ design, scheduler: clock });
  weaver.enqueue(Array.from({ length: 4 }, () => ({ y: design.activeYarn })));
  weaver.start();
  clock.tick(150);
  weaver.stop();
  assert.equal(weaver.busy, false);
  assert.equal(design.cloth.length, 1);
});

test("instant speed weaves everything on the first frame", () => {
  const design = plainDesign();
  design.view.update({ speed: 61 });
  const clock = fakeScheduler();
  const weaver = new Weaver({ design, scheduler: clock });
  weaver.enqueueSequence();
  weaver.start();
  clock.tick(16);
  assert.equal(design.cloth.length, 80);
  assert.equal(weaver.running, false);
});

test("sequence weaving resumes where the woven picks left off after an undo", () => {
  const design = plainDesign();
  design.length = 3;                          // 30 picks
  const weaver = new Weaver({ design, scheduler: fakeScheduler() });
  weaver.enqueueSequence();
  weaver.flush();
  design.cloth.undo(5);
  design.length = 8;
  weaver.enqueueSequence();
  weaver.flush();
  const weft = design.weftThreads;
  assert.equal(design.cloth.length, 80);
  design.cloth.picks.forEach((pick, k) => assert.equal(pick.y, weft[k % weft.length]));
});

test("same-shed picks repeat the previous shed", () => {
  const design = plainDesign();
  const weaver = new Weaver({ design, scheduler: fakeScheduler() });
  weaver.enqueue([{ y: 1 }, { y: 1, same: true }, { y: 1 }]);
  weaver.flush();
  assert.deepEqual(design.cloth.picks.map((p) => p.shed), [0, 0, 1]);
});

/* ---- Design and storage ---- */

test("removing a yarn re-points warp, weft and picks at the first yarn", () => {
  const design = Design.fromPreset(PRESETS[4]);   // plaid, four yarns
  const weaver = new Weaver({ design, scheduler: fakeScheduler() });
  weaver.enqueueSequence();
  weaver.flush();
  const doomed = design.palette.yarns[2].id;
  const uses = design.removeYarn(doomed);
  assert.ok(uses > 0);
  assert.equal(design.palette.has(doomed), false);
  const ids = new Set(design.palette.yarns.map((y) => y.id));
  assert.ok(design.warpThreads.every((id) => ids.has(id)));
  assert.ok(design.cloth.picks.every((p) => ids.has(p.y)));
});

test("design survives a JSON round trip", () => {
  const design = Design.fromPreset(PRESETS[1]);
  const weaver = new Weaver({ design, scheduler: fakeScheduler() });
  weaver.enqueueSequence();
  weaver.flush();
  design.cloth.undo(3);
  const copy = Design.fromJSON(JSON.parse(JSON.stringify(design)));
  assert.deepEqual(copy.warpThreads, design.warpThreads);
  assert.deepEqual(copy.cloth.picks, design.cloth.picks);
  assert.equal(copy.cloth.redoStack.length, 3);
  assert.equal(copy.loom.epi, design.loom.epi);
});

test("store saves, loads and ignores corrupt data", () => {
  const memory = new Map();
  const storage = { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, v) };
  const store = new DesignStore({ storage });
  assert.equal(store.load(), null);
  const design = Design.fromPreset(PRESETS[2]);
  assert.equal(store.save(design), true);
  assert.deepEqual(store.load().warpThreads, design.warpThreads);
  memory.set("rigid-heddle-sim-v2", "{not json");
  assert.equal(store.load(), null);
});

test("store reads a design saved by the first version of the page", () => {
  const legacy = {
    v: 1,
    state: {
      yarns: [{ id: 1, color: "#efe9dc" }, { id: 2, color: "#2c5b8f" }],
      warp: { sections: [{ rep: 1, stripes: [{ y: 1, n: 4 }, { y: 2, n: 4 }] }], times: 3, mirror: false },
      weft: { sections: [{ rep: 1, stripes: [{ y: 2, n: 1 }] }], times: 1, mirror: false },
      epi: 12, ppi: 12, warpFill: 0.8, weftFill: 0.8, firstThread: "slot", firstShed: "down",
      length: 4, speed: 20, texture: false, fit: false, zoom: 80, active: 2,
    },
    picks: [{ y: 2, s: 1, si: 0 }, { y: 2, s: 0, si: 0 }],
    redo: [],
  };
  const memory = new Map([["rigid-heddle-sim-v1", JSON.stringify(legacy)]]);
  const store = new DesignStore({ storage: { getItem: (k) => memory.get(k) ?? null, setItem() {} } });
  const design = store.load();
  assert.equal(design.warpThreads.length, 24);
  assert.equal(design.loom.epi, 12);
  assert.equal(design.loom.firstThread, "slot");
  assert.equal(design.view.texture, false);
  assert.deepEqual(design.cloth.picks.map((p) => p.shed), [1, 0]);
  assert.equal(design.activeYarn, 2);
});

test("a design with dangling yarn references is repaired on load", () => {
  const design = Design.fromPreset(PRESETS[0]);
  const json = JSON.parse(JSON.stringify(design));
  json.warp.sections[0].stripes[0].y = 999;
  const loaded = Design.fromJSON(json);
  const ids = new Set(loaded.palette.yarns.map((y) => y.id));
  assert.ok(loaded.warpThreads.every((id) => ids.has(id)));
});
