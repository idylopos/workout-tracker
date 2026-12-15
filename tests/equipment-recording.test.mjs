import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  EQUIPMENT_OPTIONS, EXERCISE_ALTERNATIVES, WEEK_PLAN, equipmentChoices, findExerciseHistory,
  getAllExercises, matchingSessionExercises, normalizeState, progressExerciseOptions, summarizeExercise,
} from "../lib.js";
import { loadGuidance, recordingLabels } from "../load-guidance.js";
import { renderWorkoutPlanMarkdown } from "../scripts/sync-plan-markdown.mjs";

const slots = getAllExercises().filter(e => e.recordingId);
const arms = ["cable-lateral-raise", "cable-external-rotation", "cable-scaption",
  "cross-body-triceps", "one-arm-cable-row", "hammer-curl"];

test("equipment chooses fields without changing the planned training dose", () => {
  assert.equal(slots.length, 5);
  const all = Object.values(EQUIPMENT_OPTIONS).flat();
  assert.equal(new Set(all.map(option => option.id)).size, all.length);
  for (const slot of slots) {
    const [primary, ...alternatives] = equipmentChoices(slot);
    assert.equal(slot.recordingId, primary.id);
    assert.notEqual(slot.id, primary.id);
    assert.deepEqual(alternatives, EXERCISE_ALTERNATIVES[slot.id]);
    assert.equal(slot.measurement, ["hip-abduction", "seated-calf-raise"].includes(slot.id) ? "weight_reps" : "reps");
    for (const option of [primary, ...alternatives]) {
      assert.equal(option.sets, 2);
      assert.equal(option.rest, slot.rest);
      assert.equal(option.prescription.split(" /")[0].split(" ·")[0], slot.prescription.split(" /")[0].split(" ·")[0]);
      if (option.equipment === "Bodyweight") {
        assert.equal(option.measurement, "reps");
        assert.equal(loadGuidance(option), "");
      } else {
        assert.equal(option.measurement, "weight_reps");
        assert.match(loadGuidance(option), /kg|plates/);
        assert.doesNotMatch(loadGuidance(option), /such as kg per hand/);
      }
    }
  }
});

test("plate totals, stack settings and per-limb counts match the active equipment", () => {
  const [stack, shared, separate] = EQUIPMENT_OPTIONS["seated-calf-raise"];
  assert.equal(recordingLabels(stack.id).weight, "Stack");
  assert.match(loadGuidance(shared), /Two 10 kg plates = 20 kg/);
  assert.match(loadGuidance(separate), /each lever = 10 kg/);
  assert.deepEqual(recordingLabels(separate.id), { weight: "Plates / side", reps: "Reps / leg" });
  assert.deepEqual(recordingLabels("hip-abduction-cable"), { weight: "Stack", reps: "Reps / leg" });
  assert.deepEqual(recordingLabels("controlled-step-down-two-db"), { weight: "Each DB", reps: "Reps / leg" });
  for (const id of arms) {
    const exercise = getAllExercises().find(e => e.id === id);
    assert.match(exercise.prescription, /\/ side/);
    assert.equal(recordingLabels(id).reps, "Reps / arm");
    assert.match(loadGuidance(exercise), /Ten on each side is 10 reps in one set/);
    assert.doesNotMatch(loadGuidance(exercise, { builtIn: false }), /per arm/);
  }
});

test("old entries, new default, and cable history stay separate in drafts, fill, and Progress", () => {
  const slot = slots.find(e => e.id === "hip-abduction");
  const [machine, cable] = equipmentChoices(slot);
  const entry = (date, weight, option) => ({ date, exercises: { [slot.id]: {
    name: option?.name || "Machine or cable hip abduction", measurement: "weight_reps",
    ...(option && { variantId: option.id, variantName: option.name, equipment: option.equipment }),
    sets: [{ completed: true, weight, reps: 12 }],
  } } });
  const old = entry("2026-12-07", 15);
  const original = structuredClone(old);
  const saved = old.exercises[slot.id];
  const [unknown] = equipmentChoices(slot, saved);
  assert.equal(unknown.id, slot.id);
  assert.equal(unknown.measurement, saved.measurement);
  assert.match(unknown.equipment, /Unspecified/);
  const state = normalizeState({ workoutLogs: { old, cable: entry("2026-12-14", 5, cable) },
    workoutDrafts: { draft: entry("2026-12-17", 7.5, cable) } });
  const { workoutLogs: logs, workoutDrafts: drafts } = state;
  assert.deepEqual(logs.old, original);
  const history = id => findExerciseHistory(logs, slot.id, "2026-12-21", "form-flow", drafts, id)
    .map(e => e.sets[0].weight);
  assert.deepEqual(history(machine.id), []);
  logs.machine = entry("2026-12-10", 25, machine);
  assert.deepEqual(history(machine.id), [25]);
  assert.deepEqual(history(cable.id), [7.5, 5]);
  assert.deepEqual(history(slot.id), [15]);
  assert.deepEqual(matchingSessionExercises(logs.cable, slot.id, machine.id), []);
  assert.equal(summarizeExercise(logs, machine.id).volume, "300");
  assert.equal(summarizeExercise(logs, cable.id).volume, "60");
  assert.equal(summarizeExercise(logs, slot.id).volume, "180");
  const choices = progressExerciseOptions([slot], logs);
  assert.equal(choices.logged.length, 3);
  assert.equal(choices.logged.find(e => e.id === slot.id).name, saved.name);
  assert.deepEqual(choices.unlogged, []);
});

test("web, generated plan, and native snapshot agree for all affected days and equipment", () => {
  const plan = renderWorkoutPlanMarkdown();
  const native = JSON.parse(readFileSync(new URL(
    "../packages/FormFlowCore/Sources/FormFlowCore/Resources/built-in-source-v1.json", import.meta.url)));
  for (const [day, value] of Object.entries(WEEK_PLAN)) {
    for (const e of value.exercises.filter(e => e.recordingId || arms.includes(e.id))) {
      const source = native.week[day].exercises.find(v => v.id === e.id);
      for (const field of ["name", "prescription", "measurement", "equipment", "sets", "rest"]) {
        assert.equal(source[field], e[field], day + " " + e.id + " " + field);
      }
      assert.ok(plan.includes(e.prescription));
      if (!e.recordingId) continue;
      const options = EXERCISE_ALTERNATIVES[e.id];
      assert.deepEqual(native.alternatives[e.id], options.map(({ id, name, prescription, sets, measurement, equipment }) =>
        ({ id, name, prescription, sets, measurement, equipment })));
      for (const option of options) assert.ok(plan.includes(option.prescription));
    }
  }
});
