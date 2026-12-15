import test from "node:test";
import assert from "node:assert/strict";
import {
  completedSetCount, findOutstandingRecoveryLogs, preparePreviousSets, progressExerciseOptions,
  summarizeCardioRange, summarizeExercise, summarizeProgressOverview, workoutRecordKind,
} from "../lib.js";

const completed = { weight: 12.5, reps: 10, completed: true };
const pending = { ...completed, completed: false };
function workout(slot, variantId, sets = [completed], date = "2026-12-08") {
  return { date, exercises: { [slot]: { variantId, measurement: "weight_reps", sets } } };
}

test("one of three copied sets counts both dumbbells once and keeps per-dumbbell performance", () => {
  const slot = "neutral-db-bench";
  const logs = {
    trained: workout(slot, undefined, [completed, pending, pending]),
    unperformed: workout(slot, undefined, [{ ...pending, weight: 100 }, { weight: 80, reps: 15 }], "2026-12-15"),
  };
  const before = structuredClone(logs);
  const summary = summarizeExercise(logs, slot);
  assert.equal(summary.sessions, 1);
  assert.equal(summary.volume, "250");
  assert.match(summary.metric.totalLabel, /Both dumbbells/);
  assert.match(summary.metric.note, /125 kg × reps/);
  assert.equal(summary.latest, "12.5 kg × 10");
  assert.equal(summary.best, summary.latest);
  assert.deepEqual(summary.points, [{ date: "2026-12-08", value: 12.5 * (1 + 10 / 30), label: summary.latest }]);
  const [option] = progressExerciseOptions([], logs).logged;
  assert.equal(option.sessions, 1);
  assert.equal(option.latestDate, logs.trained.date);
  assert.equal(preparePreviousSets(logs.trained.exercises[slot].sets, 1, "weight_reps")[0].weight, 12.5);
  assert.deepEqual(logs, before);
});

test("only paired built-in movements combine dumbbell weights, using the performed variation", () => {
  for (const [slot, variantId] of [
    ["neutral-incline-db-press"], ["hammer-curl"], ["chest-supported-row", "chest-supported-db-row"],
    ["standing-calf-raise", "standing-calf-raise-two-db"], ["controlled-step-down", "controlled-step-down-two-db"],
    ["bulgarian-split-squat", "bulgarian-split-squat-two-db"],
  ]) {
    const log = workout(slot, variantId);
    const id = variantId || slot;
    assert.equal(summarizeExercise({ log }, id).volume, "250", id);
    assert.equal(summarizeExercise({ log: { ...log, planId: "custom" } }, id).volume, "125", id);
  }
  for (const [slot, variantId] of [
    ["ez-bar-pullover", "db-pullover"], ["standing-calf-raise", "standing-calf-raise-one-db"],
    ["standing-calf-raise"], ["controlled-step-down"], ["bulgarian-split-squat"], ["chest-supported-row"],
    ["one-arm-cable-row"], ["assisted-nordic", "seated-or-lying-leg-curl"],
  ]) {
    const log = workout(slot, variantId);
    assert.equal(summarizeExercise({ log }, variantId || slot).volume, "125", variantId || slot);
  }
  const bar = workout("barbell-hip-thrust", undefined, [{ ...completed, weight: 40 }]);
  assert.equal(summarizeExercise({ bar }, "barbell-hip-thrust").volume, "400");
});

test("unchecked fields cannot create a result or inflate other exercise measurements", () => {
  for (const [measurement, fields, volume] of [
    ["weight_reps", { weight: 40, reps: 5 }, "200"], ["weight_distance", { weight: 12, distance: 30 }, "360"],
    ["assisted_reps", { reps: 4 }, "4"], ["reps", { reps: 5 }, "5"], ["duration", { seconds: 10 }, "10"],
    ["duration_calories", { minutes: 2, calories: 20 }, "120"], ["distance_time", { distance: 2, minutes: 15 }, "2"],
    ["distance", { distance: 3 }, "3"], ["completion", {}, "1"],
  ]) {
    const inflated = { completed: false, weight: 200, reps: 99, distance: 20, minutes: 80, calories: 900 };
    const entry = { measurement, sets: [inflated] };
    const logs = { day: { date: "2026-12-10", exercises: { test: entry } } };
    assert.equal(summarizeExercise(logs, "test").sessions, 0, measurement);
    assert.deepEqual(progressExerciseOptions([], logs).logged, []);
    entry.sets.push({ completed: true, ...fields });
    const stats = summarizeExercise(logs, "test");
    assert.equal(stats.volume, volume, measurement);
    if (measurement === "completion") assert.equal(stats.latest, "1 / 2 rounds");
    if (measurement === "duration_calories") assert.equal(stats.latest, "2:00 · 20 kcal");
    if (measurement === "weight_reps") assert.equal(stats.best, "40 kg × 5");
  }
});

test("planned and extra cardio, workout days and recovery checks ignore unfinished sets", () => {
  const bike = { measurement: "duration", sets: [
    { completed: true, minutes: 20, distance: 6, calories: 100, rpe: 3 },
    { completed: false, minutes: 30, distance: 10, calories: 300, rpe: 9 },
  ] };
  const unstarted = { measurement: "duration", sets: [bike.sets[1]] };
  const extra = { measurement: "distance_time", sets: [{ completed: true, minutes: 10, distance: 2, rpe: 5 }] };
  const logs = {
    ride: { date: "2026-12-11", exercises: { bike }, extraActivities: [unstarted] },
    run: { date: "2026-12-12", exercises: {}, extraActivities: [extra] },
    prep: { date: "2026-12-13", warmup: [true], exercises: { bike: unstarted }, extraActivities: [unstarted] },
    old: { date: "2026-11-10", exercises: { bike: unstarted } },
  };
  assert.equal(workoutRecordKind(logs.prep), "workout");
  assert.equal(completedSetCount(logs.prep), 0);
  assert.equal(completedSetCount(logs.ride), 1);
  assert.deepEqual(summarizeCardioRange(logs, "2026-12-07", "2026-12-14", ["bike"]), {
    seconds: 1800, minutes: 30, distance: 8, calories: 100, sessions: 2, extraSessions: 1, averageRpe: 4,
  });
  const progress = summarizeProgressOverview(logs, [], "2026-12-14");
  assert.equal(progress.workouts, 2);
  assert.equal(progress.previousWorkouts, 0);
  assert.equal(progress.activeWeeks, 1);
  assert.deepEqual(findOutstandingRecoveryLogs(logs, "2026-12-14").map(item => item.key), ["run"]);
});
