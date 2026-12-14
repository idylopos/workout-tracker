import test from "node:test";
import assert from "node:assert/strict";
import { WEEK_PLAN, EXERCISE_ALTERNATIVES, exercisesForSavedWorkout, findExerciseHistory, progressExerciseOptions, summarizeExercise } from "../lib.js";
import { loadGuidance } from "../load-guidance.js";

const exercises = WEEK_PLAN.saturday.exercises;
const ez = "ez-bar-pullover";
const db = "db-pullover";
const record = (date, slot, weight, variantId) => ({
  date, exercises: { [slot]: { ...(variantId ? { variantId } : {}), measurement: "weight_reps",
    sets: [{ completed: true, weight, reps: 12 }] } },
});

test("Saturday defaults to the EZ bar but reopens saved and draft dumbbell slots intact", () => {
  const planned = exercisesForSavedWorkout(exercises, null).find(exercise => exercise.id === ez);
  const [alternative] = EXERCISE_ALTERNATIVES[ez];
  assert.equal(planned.rest, 90);
  assert.equal(planned.sets, 2);
  assert.equal(planned.prescription, "2 × 10–15");
  assert.equal(alternative.id, db);
  assert.equal(alternative.prescription, planned.prescription);
  assert.match(loadGuidance(planned), /including the bar/);
  assert.match(loadGuidance({ ...planned, variantId: db }), /single dumbbell/);

  const old = record("2026-12-05", db, 12.5);
  const snapshot = structuredClone(old);
  const current = record("2026-12-12", ez, 15, db);
  const slots = workout => exercisesForSavedWorkout(exercises, workout).map(exercise => exercise.id);
  assert.equal(slots(old)[exercises.indexOf(planned)], db);
  assert.ok(!slots(old).includes(ez));
  assert.ok(slots(current).includes(ez));
  assert.deepEqual(old, snapshot);
  assert.equal(exercisesForSavedWorkout(exercises, old, "custom"), exercises);
});

test("Use Last and Progress match the performed pullover, not the default slot", () => {
  const logs = {
    old: record("2026-12-05", db, 12.5),
    ez: record("2026-12-12", ez, 20),
    new: record("2026-12-19", ez, 15, db),
  };
  const drafts = { ez: record("2026-12-26", db, 22.5, ez) };
  const weights = (slot, variant) => findExerciseHistory(logs, slot, "2027-01-02", "form-flow", drafts, variant)
    .map(exercise => exercise.sets[0].weight);
  for (const slot of [ez, db]) {
    assert.deepEqual(weights(slot, db), [15, 12.5]);
    assert.deepEqual(weights(slot, ez), [22.5, 20]);
  }
  assert.equal(summarizeExercise(logs, ez).sessions, 1);
  assert.equal(summarizeExercise(logs, db).sessions, 2);
  assert.deepEqual(new Set(progressExerciseOptions(exercises, logs).logged.map(exercise => exercise.id)), new Set([ez, db]));
});
