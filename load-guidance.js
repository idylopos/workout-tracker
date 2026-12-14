const HISTORY_NOTE = "Older entries stay unchanged; compare only loads recorded with the same convention.";

const DUMBBELL_IDS = new Set([
  "neutral-db-bench", "neutral-incline-db-press", "hammer-curl", "chest-supported-db-row",
]);

const CABLE_IDS = new Set([
  "one-arm-cable-row", "cable-scaption", "cable-lateral-raise", "cross-body-triceps",
  "cable-external-rotation", "cable-chest-fly", "face-pull", "rope-pressdown",
  "cable-curl", "kneeling-cable-crunch", "pallof-press",
]);

const MACHINE_IDS = new Set(["seated-leg-curl", "seated-or-lying-leg-curl"]);
const LANDMINE_IDS = new Set(["half-kneeling-landmine-press", "one-arm-landmine-press"]);
const BARBELL_IDS = new Set(["trap-bar-deadlift", "barbell-hip-thrust", "ez-bar-pullover"]);

/** Explain future load entries without interpreting or rewriting historical values. */
export function loadGuidance(exercise = {}, { builtIn = true } = {}) {
  const measurement = exercise?.measurement;
  if (!["weight_reps", "weight_distance", "assisted_reps"].includes(measurement)) return "";

  let instruction;
  if (measurement === "assisted_reps") {
    instruction = "Record assistance in kg using the same equipment and setup. More assistance makes the exercise easier.";
  } else {
    // A selected variant replaces the base exercise's equipment assumptions.
    const id = builtIn ? exercise.variantId || exercise.id : null;
    if (DUMBBELL_IDS.has(id)) {
      instruction = "Record kg per dumbbell: two 12.5 kg dumbbells are logged as 12.5, not 25.";
    } else if (id === "bulgarian-split-squat") {
      instruction = "With two dumbbells, record kg per dumbbell. With other equipment, note what the load includes and keep that convention.";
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
  }
  return `${instruction} ${HISTORY_NOTE}`;
}
