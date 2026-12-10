import test from "node:test";
import assert from "node:assert/strict";
import { loadGuidance } from "../load-guidance.js";

test("dumbbell guidance explains a per-hand load without rewriting prior entries", () => {
  const exercise = {
    id: "neutral-db-bench", name: "Neutral-grip dumbbell bench press", measurement: "weight_reps",
    sets: [{ completed: true, weight: 25, reps: 8 }],
  };
  const before = structuredClone(exercise);
  assert.match(loadGuidance(exercise), /kg per dumbbell/);
  assert.match(loadGuidance(exercise), /12\.5, not 25/);
  assert.match(loadGuidance(exercise), /Older entries stay unchanged/);
  assert.deepEqual(exercise, before);
});

test("selected variants take priority over the original exercise equipment", () => {
  const base = { id: "trap-bar-deadlift", measurement: "weight_reps" };
  assert.match(loadGuidance(base), /including the bar/);
  assert.match(loadGuidance({ ...base, variantId: "seated-leg-curl" }), /machine's displayed kg/);
  assert.doesNotMatch(loadGuidance({ ...base, variantId: "seated-leg-curl" }), /including the bar/);
  assert.match(loadGuidance({ id: "chest-supported-row", variantId: "chest-supported-db-row", measurement: "weight_reps" }), /kg per dumbbell/);
  assert.match(loadGuidance({ ...base, variantId: "custom-variant" }), /Note what your number includes/);
  assert.doesNotMatch(loadGuidance({ ...base, variantId: "custom-variant" }), /including the bar/);
});

test("ambiguous equipment and custom plans retain neutral guidance", () => {
  const metadata = { id: "neutral-db-bench", name: "A custom exercise", measurement: "weight_reps" };
  assert.match(loadGuidance(metadata, { builtIn: false }), /such as kg per hand or total kg/);
  assert.doesNotMatch(loadGuidance(metadata, { builtIn: false }), /two 12\.5/);
  assert.match(loadGuidance({ id: "chest-supported-row", measurement: "weight_reps" }), /Note what your number includes/);
  assert.match(loadGuidance({ id: "bulgarian-split-squat", measurement: "weight_reps" }), /With two dumbbells/);
});

test("assistance and non-load measurements do not inherit weight instructions", () => {
  const assisted = loadGuidance({ id: "pull-up-progression", measurement: "assisted_reps" });
  assert.match(assisted, /More assistance makes the exercise easier/);
  for (const measurement of ["reps", "duration", "completion", "distance_time", undefined]) {
    assert.equal(loadGuidance({ id: "neutral-db-bench", measurement }), "");
  }
  assert.equal(loadGuidance(null), "");
});

test("cable, landmine, and single-weight entries specify distinct conventions", () => {
  assert.match(loadGuidance({ id: "one-arm-cable-row", measurement: "weight_reps" }), /without adding both stacks/);
  assert.match(loadGuidance({ id: "half-kneeling-landmine-press", measurement: "weight_reps" }), /plates added.*excluding the bar/);
  assert.match(loadGuidance({ id: "suitcase-carry", measurement: "weight_distance" }), /single dumbbell or kettlebell/);
});
