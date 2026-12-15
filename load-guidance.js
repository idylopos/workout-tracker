import { EQUIPMENT_OPTIONS, usesTwoDumbbells } from "./lib.js";

const HISTORY_NOTE = "Older entries stay unchanged; compare only loads recorded with the same convention.";
const EQUIPMENT = new Map(Object.values(EQUIPMENT_OPTIONS).flat().map(option => [option.id, option]));

const ONE_ARM_CABLES = new Set([
  "one-arm-cable-row", "cable-scaption", "cable-lateral-raise", "cross-body-triceps",
  "cable-external-rotation",
]);
const CABLE_IDS = new Set([
  ...ONE_ARM_CABLES, "cable-chest-fly", "face-pull", "rope-pressdown", "cable-curl",
  "kneeling-cable-crunch", "pallof-press",
]);

const MACHINE_IDS = new Set(["seated-leg-curl", "seated-or-lying-leg-curl"]);
const LANDMINE_IDS = new Set(["half-kneeling-landmine-press", "one-arm-landmine-press"]);
const BARBELL_IDS = new Set(["trap-bar-deadlift", "barbell-hip-thrust", "ez-bar-pullover"]);

export function recordingLabels(id) {
  if (id === "hammer-curl") return { weight: "Each DB", reps: "Reps / arm" };
  if (id === "bulgarian-split-squat-two-db") return { weight: "Each DB", reps: "Reps / leg" };
  if (usesTwoDumbbells(id) && !EQUIPMENT.has(id)) return { weight: "Each DB" };
  if (ONE_ARM_CABLES.has(id)) return { weight: "Stack", reps: "Reps / arm" };
  return EQUIPMENT.get(id)?.labels || {};
}

/** Explain future load entries without interpreting or rewriting historical values. */
export function loadGuidance(exercise = {}, { builtIn = true } = {}) {
  const measurement = exercise?.measurement;
  if (!["weight_reps", "weight_distance", "assisted_reps"].includes(measurement)) return "";

  let instruction;
  if (measurement === "assisted_reps") {
    instruction = "Record assistance in kg using the same equipment and setup. More assistance makes the exercise easier.";
  } else {
    // A selected variant replaces the base exercise's equipment assumptions.
    const id = builtIn ? exercise.variantId || exercise.recordingId || exercise.id : null;
    if (EQUIPMENT.has(id)) {
      instruction = EQUIPMENT.get(id).recordingCue;
    } else if (usesTwoDumbbells(id)) {
      instruction = "Record kg per dumbbell: two 12.5 kg dumbbells are logged as 12.5, not 25.";
    } else if (id === "bulgarian-split-squat") {
      instruction = "With two dumbbells, choose the two-dumbbell alternative and record kg per dumbbell. For other equipment, record the total load and reps per leg.";
    } else if (CABLE_IDS.has(id)) {
      instruction = "Record the kg shown on the working cable's stack, without adding both stacks together. Keep the same machine and setup.";
    } else if (MACHINE_IDS.has(id)) {
      instruction = "Record the machine's displayed kg. Keep the same machine and setup when comparing sessions.";
    } else if (LANDMINE_IDS.has(id)) {
      instruction = "Record the plates added to the loaded end in kg, excluding the bar. Keep the same bar and setup.";
    } else if (BARBELL_IDS.has(id)) {
      instruction = "Record total kg including the bar when its weight is known. If unknown, keep the same bar and note that your number excludes it.";
    } else if (id === "suitcase-carry" || id === "db-pullover" || id === "kettlebell-swing") {
      instruction = "Record the weight of the single dumbbell or kettlebell in kg. Keep the same equipment and setup.";
    } else {
      instruction = "Keep the same equipment and load convention, such as kg per hand or total kg. Note what your number includes before comparing sessions.";
    }
    if (usesTwoDumbbells(id) && measurement === "weight_reps") {
      instruction += " Progress combines both dumbbells for total work only.";
    }
    if (ONE_ARM_CABLES.has(id) || id === "hammer-curl") {
      instruction += " Record reps per arm, even when alternating. Ten on each side is 10 reps in one set. Note any difference between sides.";
    }
  }
  return `${instruction} ${HISTORY_NOTE}`;
}
