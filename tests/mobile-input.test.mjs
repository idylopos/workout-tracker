import test from "node:test";
import assert from "node:assert/strict";
import { viewportBottomInset, setEntryAction } from "../mobile-input.js";

test("input actions stay above a keyboard when only the visual viewport shrinks or pans", () => {
  assert.equal(viewportBottomInset(844, { height: 500, offsetTop: 0, scale: 1 }), 344);
  assert.equal(viewportBottomInset(844, { height: 440, offsetTop: 60, scale: 1 }), 344);
  assert.equal(viewportBottomInset(500, { height: 500, offsetTop: 0, scale: 1 }), 0);
});

test("closing the keyboard, browser chrome changes, and rotation do not leave a stale gap", () => {
  assert.equal(viewportBottomInset(844, { height: 844, offsetTop: 0, scale: 1 }), 0);
  assert.equal(viewportBottomInset(780, { height: 844, offsetTop: 0, scale: 1 }), 0);
  assert.equal(viewportBottomInset(390, { height: 260, offsetTop: 0, scale: 1 }), 130);
  assert.equal(viewportBottomInset(844, null), 0);
});

test("pinch zoom does not shift fixed controls up as though a keyboard opened", () => {
  assert.equal(viewportBottomInset(844, { height: 422, offsetTop: 90, scale: 2 }), 0);
});

test("weight and reps lead to RIR, then an explicit completion action", () => {
  const fields = ["weight", "reps", "rir"];
  assert.deepEqual(setEntryAction("weight", fields, false), { label: "Next", next: "reps" });
  assert.deepEqual(setEntryAction("reps", fields, false), { label: "Next", next: "rir" });
  assert.deepEqual(setEntryAction("rir", fields, false), { label: "Complete set", next: null });
});

test("editing a completed set ends without toggling completion or restarting rest", () => {
  assert.deepEqual(setEntryAction("rir", ["weight", "reps", "rir"], true), { label: "Done", next: null });
});

test("cardio can advance to its effort picker and optional fields without cycling to the start", () => {
  assert.equal(setEntryAction("seconds", ["minutes", "seconds", "effort"], false).next, "effort");
  assert.equal(setEntryAction("rpm", ["minutes", "effort", "rpm", "heart-rate"], false).next, "heart-rate");
  assert.equal(setEntryAction("removed", ["minutes"], true).next, null);
});
