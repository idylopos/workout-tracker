import { normalizeReviews, normalizeReviewProfile, normalizeReviewConsent, validateStoredReviews } from "./review-storage.js";

export const APP_VERSION = 1;
export const STORAGE_KEY = "formflow.training.v1";

export const EXTRA_ACTIVITY_TYPES = ["walking", "cycling", "elliptical", "swimming", "running", "hiit", "custom"];
export const EXTRA_ACTIVITY_MEASUREMENTS = ["duration", "duration_calories", "distance_time", "distance"];

export const STRENGTH_PROGRESSION = {
  effort: "Finish compound working sets with 2–3 RIR and isolation working sets with 1–3 RIR. Stop earlier or reduce load when sets reach 0–1 RIR instead of the compound target; do not chase failure. Power, mobility, cardio, and pull-up work follow their own prescriptions. End jumps and swings before speed or landing quality deteriorates.",
  load: "Build repetitions at the same load first: after a complete session with clean technique, the target RIR, and normal following-morning recovery, try one more total rep across the working sets. For example, 8/8/8 becomes 9/8/8, then 9/9/8. Stop sooner if the extra rep would use up your prescribed reserve. When every planned working set reaches the top of its rep range at the target RIR with stable technique and symptoms in two sessions, add the smallest available load and restart near the lower end of the range.",
  volume: "A full week includes about 12–13 fractional chest sets, 7 row and pullover sets plus two pull-up sessions, and 3 cable-crunch sets. Do not add volume while establishing consistent effort and recovery. For new chest or abdominal work, start with 2 sets on the first two exposures.",
};

export const OPTIONAL_RECOVERY_RULE = {
  sleepHours: 7,
  copy: "Keep optional work off by default until weekly average sleep is at least 7 hours and your joints, legs and energy feel normal the morning after training for two stable weeks. Add only one optional item at a time. Monday HIIT is optional in Block 1, at least 6 hours after lifting. In Block 2, Thursday tempo or intervals replace Monday HIIT. Record sleep, run effort and morning recovery. Check both weeks yourself because missing entries do not establish recovery. If sleep falls short, hold volume steady and make more time for sleep. If performance repeatedly drops or recovery lags, take an easier week. Cut strength sets by one-third to one-half, keep runs easy, skip optional work and pause progression. These are coaching guidelines.",
};

export const RUN_QUALITY_PROGRESSION = {
  base: "Tempo—10 min easy, 3 × 6 min at RPE 6–7 with 2 min easy, then 5–10 min easy; Intervals—10 min easy, 6 × 2 min at RPE 8 with 2 min easy, then 8–10 min easy",
  progression: "Complete each workout twice with stable form, joints, and following-morning recovery before adding work. Then progress tempo 3 × 6 → 3 × 7 → 3 × 8 min and intervals 6 × 2 → 5 × 3 → 4 × 4 min. Change duration rather than deliberately increasing pace, and use an easy Thursday when accumulated fatigue is above normal.",
};

export const MEASUREMENT_TYPES = {
  completion: {
    label: "Check-off only",
    short: "Done",
    fields: [],
  },
  weight_reps: {
    label: "Weight × reps",
    short: "Load",
    fields: [
      { key: "weight", label: "Weight", unit: "kg", min: 0, step: 0.5 },
      { key: "reps", label: "Reps", unit: "", min: 0, step: 1 },
      { key: "rir", label: "RIR", unit: "", min: 0, max: 10, step: 1 },
    ],
  },
  weight_distance: {
    label: "Weight + distance",
    short: "Carry",
    fields: [
      { key: "weight", label: "Weight", unit: "kg", min: 0, step: 0.5 },
      { key: "distance", label: "Distance", unit: "m", min: 0, step: 1 },
      { key: "rir", label: "RIR", unit: "", min: 0, max: 10, step: 1 },
    ],
  },
  reps: {
    label: "Reps only",
    short: "Reps",
    fields: [
      { key: "reps", label: "Reps", unit: "", min: 0, step: 1 },
      { key: "rir", label: "RIR", unit: "", min: 0, max: 10, step: 1 },
    ],
  },
  assisted_reps: {
    label: "Assistance × reps",
    short: "Assisted",
    fields: [
      { key: "assistance", label: "Assistance", unit: "kg", min: 0, step: 0.5 },
      { key: "reps", label: "Reps", unit: "", min: 0, step: 1 },
      { key: "rir", label: "RIR", unit: "", min: 0, max: 10, step: 1 },
    ],
  },
  duration: {
    label: "Time",
    short: "Time",
    fields: [
      { key: "minutes", label: "Minutes", unit: "min", min: 0, step: 1 },
      { key: "seconds", label: "Seconds", unit: "sec", min: 0, max: 59, step: 1 },
      { key: "rpe", label: "RPE", unit: "", min: 0, max: 10, step: 1 },
    ],
  },
  duration_calories: {
    label: "Time + calories",
    short: "Time + kcal",
    fields: [
      { key: "minutes", label: "Minutes", unit: "min", min: 0, step: 1 },
      { key: "seconds", label: "Seconds", unit: "sec", min: 0, max: 59, step: 1 },
      { key: "calories", label: "Calories", unit: "kcal", min: 0, step: 1 },
      { key: "rpe", label: "RPE", unit: "", min: 0, max: 10, step: 1 },
    ],
  },
  distance_time: {
    label: "Distance + time",
    short: "Distance",
    fields: [
      { key: "distance", label: "Distance", unit: "km", min: 0, step: 0.1 },
      { key: "minutes", label: "Minutes", unit: "min", min: 0, step: 1 },
      { key: "seconds", label: "Seconds", unit: "sec", min: 0, max: 59, step: 1 },
      { key: "rpe", label: "RPE", unit: "", min: 0, max: 10, step: 1 },
    ],
  },
  distance: {
    label: "Distance",
    short: "Distance",
    fields: [
      { key: "distance", label: "Distance", unit: "km", min: 0, step: 0.1 },
      { key: "rpe", label: "RPE", unit: "", min: 0, max: 10, step: 1 },
    ],
  },
};

const CARDIO_METRIC_FIELDS = [
  { key: "distance", label: "Distance", unit: "km", min: 0, step: 0.01 },
  { key: "minutes", label: "Minutes", unit: "min", min: 0, step: 1 },
  { key: "seconds", label: "Seconds", unit: "sec", min: 0, max: 59, step: 1 },
  { key: "calories", label: "Calories", unit: "kcal", min: 0, step: 1 },
  { key: "averageRpm", label: "Avg RPM", unit: "rpm", min: 0, step: 0.1 },
  { key: "averageHeartRate", label: "Avg heart rate", unit: "bpm", min: 0, step: 1 },
];

export function optionalCardioFields(measurement) {
  if (!EXTRA_ACTIVITY_MEASUREMENTS.includes(measurement)) return [];
  const primaryKeys = new Set(MEASUREMENT_TYPES[measurement].fields.map((field) => field.key));
  return CARDIO_METRIC_FIELDS.filter((field) => !primaryKeys.has(field.key));
}

export function measurementFields(measurement) {
  return [...(MEASUREMENT_TYPES[measurement]?.fields || []), ...optionalCardioFields(measurement)];
}

const setMeasurementKeys = [...new Set([
  ...Object.values(MEASUREMENT_TYPES).flatMap(({ fields }) => fields.map(({ key }) => key)),
  ...CARDIO_METRIC_FIELDS.map(({ key }) => key),
])];

export function hasSetContent(set) {
  return set?.completed === true || setMeasurementKeys.some((key) => {
    const value = set?.[key];
    return (typeof value === "number" || (typeof value === "string" && value.trim() !== "")) &&
      Number.isFinite(Number(value));
  });
}

// Save partial entries for editing, but count only explicitly finished sets.
function isCompleted(set) {
  return set?.completed === true;
}

export function completedSetCount(log) {
  const entries = [...Object.values(log?.exercises || {}), ...(log?.extraActivities || [])];
  return entries.reduce((total, entry) => total + (entry?.sets?.filter(isCompleted).length || 0), 0);
}

export function workoutRecordKind(log) {
  if (!log) return "empty";
  const activities = [...Object.values(log.exercises || {}), ...(log.extraActivities || [])];
  if ((Array.isArray(log.warmup) && log.warmup.includes(true)) ||
    activities.some((entry) => entry?.sets?.some(hasSetContent))) return "workout";
  const response = log.response || {};
  if ((typeof response.notes === "string" && response.notes.trim()) ||
    ["yes", "no", "unknown"].includes(response.readiness) ||
    ["painDuring", "painLater", "painNext"].some((key) => normalizeResponseRating(response[key], response.scaleVersion) !== "")) return "note";
  return "empty";
}

export function changeSetMeasurement(currentSets, fromMeasurement, toMeasurement) {
  const targetFields = new Map(measurementFields(toMeasurement).map((field) => [field.key, field]));
  const sourceFields = measurementFields(fromMeasurement);
  const sourceHasWeight = sourceFields.some((field) => field.key === "weight");
  const removedFields = new Set();
  const sets = currentSets.map((current) => {
    const set = { completed: current.completed };
    const weight = measurementValue(sourceHasWeight ? current.weight : current.retainedWeight);
    if (weight !== null) set[targetFields.has("weight") ? "weight" : "retainedWeight"] = weight;
    for (const field of sourceFields) {
      if (field.key === "weight") continue;
      const value = current[field.key];
      if (value === "" || value == null) continue;
      const target = targetFields.get(field.key);
      if (!target) {
        removedFields.add(field.label);
      } else if (field.key === "distance" && field.unit !== target.unit) {
        // Carries are recorded in metres and cardio distances in kilometres.
        const distance = field.unit === "m" ? value / 1000 : value * 1000;
        set.distance = Number(distance.toPrecision(15));
      } else {
        set[field.key] = value;
      }
    }
    return set;
  });
  return { sets, removedFields: [...removedFields] };
}

export function summarizeCardioSet(set) {
  const recorded = (key) => set[key] !== "" && set[key] !== null && set[key] !== undefined && Number.isFinite(Number(set[key]));
  const parts = [];
  if (recorded("minutes") || recorded("seconds")) parts.push(formatDuration(numeric(set.minutes) * 60 + numeric(set.seconds)));
  if (recorded("distance")) parts.push(`${set.distance} km`);
  if (recorded("calories")) parts.push(`${set.calories} kcal`);
  if (recorded("averageRpm")) parts.push(`${set.averageRpm} rpm avg`);
  if (recorded("averageHeartRate")) parts.push(`${set.averageHeartRate} bpm avg`);
  if (recorded("rpe")) parts.push(`RPE ${set.rpe}`);
  return parts.join(" · ") || "No metrics recorded";
}

export function preparePreviousSets(previousSets, targetCount, measurement) {
  const sources = Array.isArray(previousSets) ? previousSets : [];
  const count = Math.max(1, Number.parseInt(targetCount, 10) || 1);
  const reusableFields = (MEASUREMENT_TYPES[measurement]?.fields || [])
    .map((field) => field.key)
    .filter((key) => key !== "rir" && key !== "rpe");

  const source = sources.findLast((set) =>
    reusableFields.some((key) => set?.[key] !== undefined && set[key] !== null && set[key] !== ""),
  ) || {};

  return Array.from({ length: count }, () => {
    const nextSet = { completed: false };
    reusableFields.forEach((key) => {
      if (source[key] !== undefined && source[key] !== null && source[key] !== "") {
        nextSet[key] = source[key];
      }
    });
    return nextSet;
  });
}

export function shouldShowRestTimer(view, running, finished) {
  return view === "today" || Boolean(running) || Boolean(finished);
}

export function shouldCollapseExerciseByDefault(exercise, savedExercise, compactViewport) {
  return Boolean(compactViewport && exercise?.optional && !savedExercise);
}

export const PULL_UP_STEPS = [
  {
    id: 1,
    short: "Base",
    label: "Step 1 · Assisted base",
    title: "Assisted neutral-grip pull-up",
    prescription: "3 × 5 · choose assistance that leaves about 2 reps in reserve",
    sets: 3,
    measurement: "assisted_reps",
    target: "Complete all 3 × 5 with smooth, full-range reps.",
    next: "After 2 successful sessions, keep the same assistance and move to Step 2.",
  },
  {
    id: 2,
    short: "Build reps",
    label: "Step 2 · Build assisted reps",
    title: "Assisted neutral-grip pull-up",
    prescription: "3 × 6–8 · keep at least 1 rep in reserve",
    sets: 3,
    measurement: "assisted_reps",
    target: "Build to 3 × 8 without shortening the range or kicking.",
    next: "After 2 successful 3 × 8 sessions, move to Step 3.",
  },
  {
    id: 3,
    short: "Less help",
    label: "Step 3 · Reduce assistance",
    title: "Lightly assisted neutral-grip pull-up",
    prescription: "3 × 5–8 · reduce assistance by the smallest available step",
    sets: 3,
    measurement: "assisted_reps",
    target: "Rebuild from 3 × 5 toward 3 × 8 each time assistance is reduced.",
    next: "After 2 successful 3 × 8 sessions with low assistance, move to Step 4 only when a clean unassisted single is available with at least 1 rep in reserve. The lowest machine setting does not guarantee readiness; otherwise stay assisted.",
  },
  {
    id: 4,
    short: "Singles",
    label: "Step 4 · Clean singles",
    title: "Pull-up singles + assisted back-off sets",
    prescription: "1–3 unassisted singles, then 2 × 5–8 assisted back-off reps · at least 1 RIR throughout · rest 2–3 min · log 0 assistance for unassisted reps; remove unused single rows",
    sets: 5,
    measurement: "assisted_reps",
    target: "Complete 3 clean unassisted singles and both assisted back-off sets with at least 1 RIR and stable technique. An all-out single is 0 RIR; stay assisted if that is your only available rep.",
    next: "After 2 qualified sessions, move to Step 5 and use assistance for doubles until unassisted doubles meet the reserve target.",
  },
  {
    id: 5,
    short: "Doubles",
    label: "Step 5 · Repeatable doubles",
    title: "Pull-up doubles · assisted as needed",
    prescription: "4 × 2 · use enough assistance to keep at least 1 RIR · gradually reduce assistance; log 0 only for unassisted sets",
    sets: 4,
    measurement: "assisted_reps",
    target: "Complete all 4 × 2 unassisted with at least 1 RIR and the same controlled range and tempo. Assisted doubles build capacity but do not qualify for advancement.",
    next: "After 2 qualified unassisted sessions, move to Step 6. Keep using assistance until every double meets the target.",
  },
  {
    id: 6,
    short: "5 reps",
    label: "Step 6 · Build to five",
    title: "Unassisted pull-up",
    prescription: "3 sets · aim for 3–5 clean reps · stop with at least 1 rep in reserve",
    sets: 3,
    measurement: "reps",
    target: "Build the first set to five continuous, clean repetitions.",
    next: "Five clean reps completes the 0 → 5 roadmap. Stay here and add total reps gradually.",
  },
];

export const RESPONSE_SCALE = [
  {
    value: 0,
    face: "😄",
    label: "Comfortable",
    description: "No meaningful pain; at your normal baseline or better.",
  },
  {
    value: 1,
    face: "🙂",
    label: "Mild",
    description: "Noticeable but stable; movement and technique stayed normal.",
  },
  {
    value: 2,
    face: "😐",
    label: "Adjust",
    description: "Clearly rising or more noticeable; reduce load, range, or volume next time.",
  },
  {
    value: 3,
    face: "🙁",
    label: "Stop",
    description: "Sharp, limiting, or changed your movement; stop the provoking exercise.",
  },
  {
    value: 4,
    face: "😧",
    label: "Red flag",
    description: "Swelling, locking, giving way, night pain, or persistent worsening—seek assessment.",
  },
];

const guidance = (setup, action, watch, option = "") => ({ setup, action, watch, option });

export const EXERCISE_GUIDANCE = {
  "squat-jump": guidance(
    "Stand about hip-width apart with a stable foot tripod.",
    "Dip only slightly, jump vertically, and land softly in the same stance. Reset before every rep.",
    "Keep the landing quiet and knees tracking over the feet. Stop if knee symptoms rise.",
  ),
  "box-squat": guidance(
    "Set the box at a depth you can control. Brace, keep the whole foot planted, and sit back toward it.",
    "Touch down under control without relaxing, then drive the floor away to stand.",
    "Do not drop onto the box or let the knees collapse inward. Shorten the range if symptoms increase.",
  ),
  "bulgarian-split-squat": guidance(
    "Place the rear foot on a low bench and keep enough distance for the front heel to stay down.",
    "Lower mostly through the front leg, then push through the whole front foot to rise.",
    "Use support for balance. Keep the front knee tracking with the toes and use a comfortable depth.",
    "Use the two-dumbbell alternative to record kg per dumbbell and reps per leg.",
  ),
  "assisted-nordic": guidance(
    "Kneel on padding with the ankles firmly anchored; use a band or hands for assistance.",
    "Keep hips extended and lower the body as one line as slowly as possible, then assist the return.",
    "Start with a short range. Stop for hamstring cramping, sharp pain, or loss of hip position.",
    "No ankle anchor or band: use bridge hamstring walkouts for 2 × 6–10. If available, use slider or stability-ball leg curls for 2 × 8–12, or a seated/lying leg-curl machine for 2 × 8–12. Move slowly; these preserve knee-flexion hamstring work but are not identical to Nordic eccentric exposure.",
  ),
  "hip-abduction": guidance(
    "On the machine, place both thighs against the pads. For a cable, attach the ankle cuff and use a support.",
    "Move outward without leaning, pause briefly, and return slowly. On a cable, finish both sides before checking the set.",
    "Use a range that comes from the hip rather than twisting the pelvis or turning the toes far outward.",
  ),
  "standing-calf-raise": guidance(
    "Stand tall with the balls of both feet secure. Use light hand support when available.",
    "Rise onto the toes, pause at the top, then lower under control through a comfortable stretch.",
    "Keep the ankle tracking straight; do not bounce or roll onto the outer edge of the foot.",
  ),
  "seated-calf-raise": guidance(
    "Sit with knees bent about 90° and the balls of the feet secure on the platform.",
    "Lift the heels, pause, and lower slowly through a comfortable range.",
    "Avoid bouncing or letting the feet roll inward or outward.",
  ),
  "tibialis-raise": guidance(
    "Lean against a wall with heels on the floor and feet slightly forward.",
    "Lift the forefeet and toes toward the shins, pause, then lower slowly.",
    "Keep the heels planted and shorten the stance if the front of the shin cramps.",
  ),
  "tibialis-raise-plates": guidance(
    "For a shared plate-loaded tib bar, sit with the feet supported by the bar and room to move the ankles.",
    "Lift both forefeet toward the shins together and lower slowly. Count one lift and return as one rep.",
    "Use the same bar when comparing the plates added across sessions.",
  ),
  "copenhagen-plank": guidance(
    "Lie side-on with the top knee supported on a bench and the lower knee bent beneath you.",
    "Lift the hips into a straight shoulder-to-knee line and breathe normally.",
    "Stop if you feel groin pain rather than muscular effort. Use more bench support to make it easier.",
  ),
  "bicycle-hiit": guidance(
    "Adjust the saddle so the knee remains slightly bent at the bottom of the pedal stroke.",
    "Warm up fully, ride each hard minute at RPE 8–9, and make every recovery genuinely easy.",
    "Hard does not mean all-out. Keep cadence controlled and stop for chest pain, dizziness, or unusual breathlessness.",
  ),
  "half-kneeling-landmine-press": guidance(
    "Kneel with the leg opposite the pressing arm forward. Hold the bar end near the shoulder and brace gently.",
    "Press up and forward along the bar path while allowing the shoulder blade to rotate, then lower slowly.",
    "Do not lean back, shrug, or force a pinching range. Keep about two reps in reserve.",
  ),
  "neutral-db-bench": guidance(
    "Lie with feet planted and hold the dumbbells with palms facing each other.",
    "Lower with elbows roughly 30–45° from the torso, then press without bouncing.",
    "Stop the descent before shoulder discomfort and keep the shoulder blades comfortably supported.",
  ),
  "cable-lateral-raise": guidance(
    "Stand tall with the cable low and the arm slightly in front of the body.",
    "Lead with the elbow and raise only through a comfortable range, then lower for about two seconds.",
    "Use light weight; do not shrug, swing, or push through shoulder discomfort.",
  ),
  "rope-pressdown": guidance(
    "Stand tall with elbows close to the ribs and shoulders relaxed.",
    "Extend the elbows, separate the rope slightly at the bottom, and return without moving the upper arms.",
    "Avoid leaning your body onto the cable or letting the shoulders roll forward.",
  ),
  "cable-external-rotation": guidance(
    "Set a light cable at elbow height and keep the elbow gently against the side, bent 90°.",
    "Rotate the forearm outward while the upper arm stays still, then return slowly.",
    "Use a small, painless range. Do not twist the torso or chase heavier loads.",
  ),
  "easy-run": guidance(
    "Begin with 5–10 minutes very easy and use a relaxed, natural stride.",
    "Keep the effort conversational at RPE 2–4: you should be able to speak comfortably in full sentences. Slow down or take walk breaks when needed.",
    "Reduce duration or pace if knee symptoms rise during the run or are worse the following morning.",
  ),
  "pelvic-floor": guidance(
    "Breathe normally and imagine gently lifting around the urethra and anus without moving the pelvis.",
    "Use a submaximal contraction, then fully release for at least as long as each hold.",
    "Do not hold your breath, bear down, or keep the muscles clenched between reps.",
  ),
  "pull-up-progression": guidance(
    "Use a neutral grip, begin with controlled shoulder blades, and select the assistance shown in your current step.",
    "Pull the chest toward the handles without kicking, then lower to the step’s full controlled range.",
    "Stop before grinding or shoulder pain. Advance only after the performance checks shown below.",
  ),
  "chest-supported-row": guidance(
    "Set the bench so the chest stays supported and use a neutral grip.",
    "Pull the elbows back toward the hips, pause, and lower until the shoulder blades move naturally forward.",
    "Do not lift the chest off the pad, shrug, or jerk the weight.",
  ),
  "chest-supported-db-row": guidance(
    "Lie chest-down on an incline bench and hold one dumbbell in each hand with a neutral grip. Record the weight of one dumbbell, not the combined weight.",
    "Pull the elbows back toward the hips, pause, and lower the dumbbells with control.",
    "Keep the chest supported and avoid shrugging, jerking the weights, or pulling through shoulder discomfort.",
  ),
  "face-pull": guidance(
    "Set the rope around upper-chest to face height and step back into light tension.",
    "Pull toward the nose or forehead with elbows comfortably out, then return slowly.",
    "Keep the ribs down and shoulders away from the ears; use a painless path.",
  ),
  "hammer-curl": guidance(
    "Stand tall with palms facing each other and elbows near the ribs. Record kg per dumbbell.",
    "Curl without moving the upper arms, then lower under control. Ten curls on each arm count as 10 reps, even when alternating.",
    "Avoid swinging, leaning back, or letting the shoulders roll forward.",
  ),
  "kneeling-cable-crunch": guidance(
    "Kneel facing the cable with the rope beside the head and hips mostly still.",
    "Exhale and curl the ribs toward the pelvis, then return under control.",
    "Do not pull with the arms, sit the hips backward, or hold your breath.",
  ),
  "pallof-press": guidance(
    "Set a cable at chest height. Stand side-on, hold the handle at the sternum with both hands, and place the feet hip-width apart.",
    "Press the handle straight out until the arms are extended, hold for two seconds, then return under control.",
    "Keep the hips and shoulders square. Do not let the cable rotate the torso. Reduce the load if the ribs flare or you hold your breath.",
  ),
  "mobility-a-cat-cow": guidance(
    "Start on hands and knees with hands under shoulders and knees under hips.",
    "Move slowly between a comfortable rounded and gently extended spine for six controlled cycles.",
    "Spread the movement across the spine; do not force the neck or lower back into end range.",
  ),
  "mobility-a-frog": guidance(
    "On padding, place both knees comfortably wide with the lower legs supported and keep the spine neutral.",
    "Rock the hips backward and forward through a mild inner-thigh stretch for eight slow repetitions.",
    "Use a narrower knee position if needed; stop before groin, hip, or knee pain.",
  ),
  "mobility-a-lateral-lunge": guidance(
    "Half-kneel on padding, place the other foot out to the side, and keep that whole foot planted.",
    "Shift gently toward the planted foot for six controlled repetitions, keeping its knee aligned with the toes.",
    "Use a shallow range and support the hands on a bench if balance or the knee feels uncertain.",
  ),
  "mobility-a-bridge-march": guidance(
    "Lie on your back with knees bent, feet planted, and lift into a comfortable glute bridge.",
    "Keep both knees bent. With the pelvis level, lift one foot a few centimetres off the floor, place it back down gently, then alternate. Repeat six times per side; do not straighten the raised leg.",
    "This is a stability drill, not a stretch; lower the hips if the back arches or hamstrings cramp.",
  ),
  "mobility-a-seated-good-morning": guidance(
    "Sit near the front of a bench with feet comfortably wide, whole feet planted, and hands across the chest.",
    "Keep a long spine and hinge forward from the hips for eight slow, unloaded repetitions.",
    "Stop at a mild posterior-chain stretch; do not round forcefully, bounce, or add weight.",
  ),
  "zone-2-cycle": guidance(
    "Use a comfortable saddle height and begin with several easy minutes.",
    "Ride steadily at RPE 2–3, where full sentences remain easy.",
    "This is optional recovery volume; skip it when sleep, legs, running, or joints are not normal.",
    "Choose one alternative: incline treadmill walking, StairMaster, or elliptical. Use the same easy effort and recovery gate.",
  ),
  "zone-2-incline-walk": guidance(
    "Start at an easy walking speed and a gentle incline.",
    "Adjust speed and incline to keep full sentences easy.",
    "Lower the incline or stop if you cannot keep the effort easy.",
  ),
  "zone-2-stairmaster": guidance(
    "Start at a low step rate.",
    "Keep the pace easy enough to speak in full sentences.",
    "Choose another option if the lowest pace is too demanding.",
  ),
  "zone-2-elliptical": guidance(
    "Start with low resistance and a comfortable stride.",
    "Keep the pace easy enough to speak in full sentences.",
    "Reduce resistance if the effort creeps up.",
  ),
  "kettlebell-swing": guidance(
    "Place the bell slightly ahead, hinge to grip it, and hike it back between the thighs.",
    "Snap the hips to float the bell, then let it return into the next hinge.",
    "Stop the set if hip speed drops, the back rounds or the bell pulls the shoulders.",
  ),
  "trap-bar-deadlift": guidance(
    "Stand centered in the bar, brace, and take the handles with the whole foot planted.",
    "Push the floor away and stand tall, then hinge and bend the knees to return the bar under control.",
    "Keep the load close and your spine steady. If stiffness builds during warm-up sets, reduce the load. Skip the lift if discomfort keeps increasing or spreads down a leg.",
    "If your back still feels stiff, choose Seated leg curl in Alternatives for 2 × 8–12 easy, controlled reps. Skip kettlebell hinges, swings and trap-bar warm-up sets that evening. Keep hip thrusts only if comfortable.",
  ),
  "seated-leg-curl": guidance(
    "Adjust the backrest so the machine pivot lines up with your knee. Secure the thigh pad and place the roller just above your heels.",
    "Try a few easy reps. Keep your pelvis against the seat as you bend your knees, then return slowly. Use a comfortable range and leave at least 3 reps in reserve.",
    "Skip this exercise if sitting or curling increases back symptoms or brings on leg pain or tingling. Check how you feel the next morning.",
  ),
  "barbell-hip-thrust": guidance(
    "Place the upper back on a bench, pad the bar, and set feet so the shins are near vertical at the top.",
    "Drive through the whole foot, finish by squeezing the glutes, and lower under control.",
    "Do not overarch the lower back or throw the head backward.",
  ),
  "controlled-step-down": guidance(
    "Stand on a low step with the working foot fully supported and use a rail if needed.",
    "Lower the free heel toward the floor for about three seconds, lightly touch, then rise.",
    "Keep the pelvis level and knee tracking over the foot. Reduce step height if symptoms increase.",
  ),
  "run-2": guidance(
    "Complete the prescribed easy warm-up before any faster work.",
    "Follow the current block’s effort and recovery exactly; keep fast reps controlled rather than maximal.",
    "End the quality portion if form deteriorates or knee symptoms rise, and monitor the following morning.",
  ),
  "neutral-incline-db-press": guidance(
    "Use a low incline, plant the feet, and hold the dumbbells with palms facing each other.",
    "Lower with elbows in a comfortable 30–45° path, then press smoothly.",
    "Use the lowest comfortable incline and stop the descent before pinching or clicking becomes uncomfortable.",
  ),
  "cable-chest-fly": guidance(
    "Set two cable handles around mid-chest height, use a split stance, and begin with the elbows softly bent and the hands only slightly behind the torso.",
    "Bring the upper arms inward in a wide hugging arc, pause when the hands meet, then return slowly through a comfortable chest stretch.",
    "Keep the shoulders down and ribs stacked. Do not chase a deep stretch, let the elbows drift far behind the body, or continue through front-of-shoulder discomfort.",
    "Use a neutral-grip machine chest press for 2 × 10–15 if the fly path is not completely comfortable.",
  ),
  "one-arm-landmine-press": guidance(
    "Stand in a split stance with the bar near the working shoulder and ribs stacked over the pelvis.",
    "Press up and forward while allowing the shoulder blade to move, then lower slowly.",
    "Do not twist, lean back, shrug, or force an uncomfortable endpoint.",
  ),
  "cable-scaption": guidance(
    "This is simply a one-arm cable scaption raise: set a cable pulley at its lowest position with a very light load. Stand sideways with the working arm farther from the machine and hold the handle with a slight elbow bend.",
    "Set the arm 20–30° forward of directly sideways—like a wide V when viewed from above—with the thumb up or slightly forward. Raise slowly to the highest completely comfortable point (shoulder height is a ceiling, not a requirement), then lower for about two seconds. This trains the side deltoid to help build shoulder width.",
    "First reduce the load or range and stop before discomfort. If the shoulder still feels uncomfortable, do not force the exercise.",
    "Use a supported machine lateral raise for 2–3 × 12–20 in a comfortable path. If that also feels uncomfortable, omit Friday’s raise and keep the landmine presses.",
  ),
  "cross-body-triceps": guidance(
    "Set the cable above shoulder height and hold it with the opposite hand across the body.",
    "Keep the upper arm quiet while straightening the elbow down and across, then return slowly.",
    "Use a shoulder position that feels natural; do not pull the shoulder forward.",
  ),
  "supine-heel-slide": guidance(
    "Lie on your back with knees bent, feet on the floor, and arms relaxed. Find a comfortable neutral lower-back position and gently brace.",
    "Exhale as you slowly slide one heel away along the floor, then return and alternate. Keep the pelvis still; log repetitions per side.",
    "Use a short range without arching or curling the back. Breathe normally and stop if back pain worsens, tingling appears, or pain spreads down the leg. Progress range only after symptom-stable sessions and following mornings.",
  ),
  "bird-dog": guidance(
    "Start on hands and knees, hands under shoulders and knees under hips. Keep a comfortable neutral spine.",
    "Gently brace and reach one arm and the opposite leg only as far as the trunk stays still. Hold 3–5 seconds, return, and alternate; log reps per side.",
    "Do not arch or rotate the back. Use a leg-only reach if needed. Stop for worsening back pain or spreading leg symptoms.",
    "If supporting your weight on your hands bothers your shoulders, choose supine heel slides in Alternatives. Do 2 × 6–8 per side in place of Bird Dog. Supine bracing is also available.",
  ),
  "supine-abdominal-bracing": guidance(
    "Lie on your back with knees bent and feet supported. Keep your back in a comfortable position.",
    "Gently tighten the abdominal wall, breathe normally for 5–10 seconds, then relax fully. Log one hold as one repetition.",
    "Do not strain, hold your breath, or force the back flat. Stop for worsening back pain or spreading leg symptoms.",
  ),
  "reverse-crunch": guidance(
    "Lie on your back with hips and knees bent and arms supported beside you.",
    "Exhale, gently roll the pelvis toward the ribs, and lift the tailbone slightly before lowering slowly.",
    "Do not swing the legs, throw the hips overhead, or hold your breath.",
  ),
  "suitcase-carry": guidance(
    "Hold one kettlebell or dumbbell at the side. Stand tall with the shoulders level and the free arm relaxed.",
    "Walk with short, controlled steps for the set distance, then switch sides.",
    "Do not lean away from the weight or let the hip drop. Stop the set if grip fails before the trunk does, and note it in the log.",
  ),
  "mobility-b-chest": guidance(
    "Place the forearm on a doorway with the elbow below shoulder height.",
    "Step or turn away gently until the chest feels a mild stretch.",
    "Do not force the shoulder forward or continue if the front of the shoulder pinches.",
  ),
  "mobility-b-shoulder": guidance(
    "Bring one arm across the chest and support it above the elbow with the other arm.",
    "Draw it gently closer while keeping the shoulder down and relaxed.",
    "The stretch should be behind the shoulder, not a pinch at the front or top.",
  ),
  "mobility-b-adductor": guidance(
    "This is not the adductor machine. Put both hands on a bench, keep one knee under the hip, and extend the other leg to the side with its foot flat.",
    "Keep the spine neutral and slowly send the hips backward until the inner thigh feels a gentle stretch.",
    "Use the bench for support and stop before groin, hip, or knee pain.",
  ),
  "long-run": guidance(
    "Compare the target with your longest run in the past 30 days. After a break, start from a comfortable recent distance, even below Stage 1. Start the first 5–10 minutes very easily.",
    "Stay conversational and use planned or unplanned walk breaks to keep the effort easy.",
    "Repeat rather than advance the progression if joint symptoms or usual energy are not back to baseline the next morning.",
  ),
  "easy-swim": guidance(
    "Begin with relaxed technique lengths and choose strokes that feel comfortable at the shoulder.",
    "Keep the effort at RPE 2–3 with generous rest as needed.",
    "Avoid paddles, hard butterfly, or fatigued overhead work; stop any stroke that provokes shoulder discomfort.",
  ),
  "one-arm-cable-row": guidance(
    "Stand or sit square to the cable with the arm reaching forward under control.",
    "Pull the elbow toward the hip without rotating the torso, then return slowly.",
    "Keep the shoulder away from the ear and use a comfortable reach.",
  ),
  "ez-bar-pullover": guidance(
    "Lie supported on a bench. Hold a light EZ bar over your chest with both hands and keep a small elbow bend.",
    "Lower slowly in a comfortable arc, then bring the bar back over your chest without changing the elbow bend.",
    "Keep your ribs down. Stop before shoulder pain or painful clicking. Log total kg including the EZ bar and any plates.",
    "No EZ bar? Use the Dumbbell Pullover alternative and record the weight of the single dumbbell.",
  ),
  "db-pullover": guidance(
    "Lie supported on a bench, hold one light dumbbell over the chest, and keep a small elbow bend.",
    "Lower only until the shoulders remain comfortable, then bring the weight back over the chest.",
    "Keep the ribs down and do not chase a deep overhead stretch or painful clicking.",
  ),
  "cable-curl": guidance(
    "Stand tall with elbows near the ribs and wrists neutral.",
    "Curl without moving the upper arms, then lower slowly.",
    "Avoid swinging, leaning back, or allowing the shoulders to roll forward.",
  ),
};

const lift = (id, name, prescription, sets, rest = 90, measurement = "weight_reps", options = {}) => ({
  id,
  name,
  prescription,
  sets,
  rest,
  measurement,
  category: "Strength",
  ...options,
});

// Keep the plan slot stable. Even the default gets its own recording ID so
// earlier entries without equipment never become a machine or bodyweight log.
function equipmentOptions(id, name, target, rest, choices) {
  return choices.map(([key, equipment, cue, perLeg = false]) => {
    const labels = {};
    if (perLeg || id === "controlled-step-down") labels.reps = "Reps / leg";
    if (["stack", "machine", "cable"].includes(key)) labels.weight = "Stack";
    if (key === "two-db") labels.weight = "Each DB";
    if (key === "shared" || key === "plates") labels.weight = "All plates";
    if (key === "independent") labels.weight = "Plates / side";
    return lift(`${id}-${key}`, `${name} · ${equipment}`, `${target}${perLeg ? " / leg" : ""} · ${cue}`,
      2, rest, key === "bodyweight" ? "reps" : "weight_reps", { equipment, recordingCue: cue, labels });
  });
}

export const EQUIPMENT_OPTIONS = {
  "hip-abduction": equipmentOptions("hip-abduction", "Hip abduction", "2 × 12–20", 75, [
    ["machine", "Machine stack", "Log the displayed kg once. Both legs together count as one rep."],
    ["cable", "Single cable", "Log the working stack in kg and reps per leg. Finish both legs for one set.", true],
  ]),
  "standing-calf-raise": equipmentOptions("standing-calf-raise", "Standing calf raise", "2 × 8–15", 75, [
    ["bodyweight", "Bodyweight", "Log reps only. Raise both heels together for one rep."],
    ["one-db", "One dumbbell", "Log the single dumbbell in kg. Count both heels together as one rep."],
    ["two-db", "Two dumbbells", "Log kg per dumbbell. Count both heels together as one rep."],
    ["machine", "Machine stack", "Log the displayed kg once. Count both heels together as one rep."],
  ]),
  "seated-calf-raise": equipmentOptions("seated-calf-raise", "Seated calf raise", "2 × 10–15", 75, [
    ["stack", "Machine stack", "Log the displayed kg once."],
    ["shared", "Shared lever", "Add all plates on the shared lever. Two 10 kg plates = 20 kg. Exclude the machine."],
    ["independent", "Separate levers", "Log plates per side. 10 kg on each lever = 10 kg. Exclude the machine.", true],
  ]),
  "tibialis-raise": equipmentOptions("tibialis-raise", "Tibialis raise", "2 × 12–20", 60, [
    ["bodyweight", "Bodyweight", "Log reps only. Lift both forefeet together for one rep."],
    ["plates", "Plate-loaded", "Log the sum of plates added to the shared tib bar. Exclude the bar."],
  ]),
  "controlled-step-down": equipmentOptions("controlled-step-down", "Controlled step-down", "2 × 6–10 / leg · 3-sec lowering", 90, [
    ["bodyweight", "Bodyweight", "Log reps per leg only. Finish both legs for one set."],
    ["one-db", "One dumbbell", "Log the single dumbbell in kg and reps per leg."],
    ["two-db", "Two dumbbells", "Log kg per dumbbell and reps per leg."],
    ["vest", "Weighted vest", "Log the vest's added kg only and reps per leg. Exclude body weight."],
  ]),
};

function equipmentLift(id) {
  const [primary] = EQUIPMENT_OPTIONS[id];
  return { ...primary, id, recordingId: primary.id };
}

export function equipmentChoices(exercise, saved) {
  const choices = EQUIPMENT_OPTIONS[exercise.id];
  if (!choices || !saved?.measurement || saved.variantId) return choices;
  // An older entry can be edited as recorded, without guessing its equipment.
  return [{
    id: exercise.id, name: saved.name || exercise.id, equipment: "Unspecified (older log)",
    prescription: "Equipment was not recorded. Keep the original convention for this entry.",
    sets: saved.sets?.length || exercise.sets, measurement: saved.measurement,
  }, ...choices];
}

const birdDog = lift("bird-dog", "Bird Dog", "2 × 5–6 / side · 3–5-sec holds · log reps per side", 2, 60, "reps");
const heelSlide = lift("supine-heel-slide", "Supine heel slide with abdominal bracing", "2 × 6–8 / side · slow, short-range slides · log reps per side", 2, 60, "reps");
const supineBracing = lift("supine-abdominal-bracing", "Supine abdominal bracing", "2 × 5 holds · 5–10 sec each · breathe normally; log holds as reps", 2, 60, "reps");

const ezBarPullover = lift("ez-bar-pullover", "EZ Bar Pullover", "2 × 10–15", 2, 90);
const dumbbellPullover = lift("db-pullover", "Dumbbell Pullover", "2 × 10–15", 2, 90);

// The entered load and progression target are always for one dumbbell here.
// A generic split squat or an older, unspecified equipment slot has no such guarantee.
const pairedDumbbellIds = new Set([
  "neutral-db-bench", "neutral-incline-db-press", "hammer-curl", "chest-supported-db-row",
  "standing-calf-raise-two-db", "controlled-step-down-two-db", "bulgarian-split-squat-two-db",
]);

export function usesTwoDumbbells(id) {
  return pairedDumbbellIds.has(id);
}

export const EXERCISE_ALTERNATIVES = {
  ...Object.fromEntries(Object.entries(EQUIPMENT_OPTIONS).map(([id, variants]) => [id, variants.slice(1)])),
  [ezBarPullover.id]: [dumbbellPullover],
  // Reopened legacy workouts retain their original slot and dumbbell default.
  [dumbbellPullover.id]: [ezBarPullover],
  "zone-2-cycle": [
    ["zone-2-incline-walk", "Incline treadmill walk"],
    ["zone-2-stairmaster", "StairMaster"],
    ["zone-2-elliptical", "Elliptical"],
  ].map(([id, name]) => ({
    id,
    name: `Optional Zone 2 · ${name}`,
    prescription: "25–40 min at RPE 2–3 · only after the optional-session recovery gate is met",
    sets: 1,
    measurement: "duration",
  })),
  "chest-supported-row": [
    { id: "chest-supported-db-row", name: "Chest-supported neutral-grip dumbbell row", prescription: "3 × 6–10 · log kg per dumbbell (12.5 kg each = 12.5 kg)", sets: 3, measurement: "weight_reps" },
  ],
  "bulgarian-split-squat": [
    { id: "bulgarian-split-squat-two-db", name: "Bulgarian split squat · Two dumbbells", prescription: "2 × 8–10 / leg · log kg per dumbbell", sets: 2, measurement: "weight_reps" },
  ],
  "trap-bar-deadlift": [
    { id: "seated-leg-curl", name: "Seated leg curl", prescription: "2 × 8–12 · controlled return · at least 3 reps in reserve", sets: 2, measurement: "weight_reps" },
  ],
  "bird-dog": [heelSlide, supineBracing],
  // Older workouts stored the selected variant under the heel-slide slot.
  "supine-heel-slide": [birdDog, supineBracing],
  "assisted-nordic": [
    {
      id: "seated-or-lying-leg-curl",
      name: "Seated or lying leg curl",
      prescription: "2 × 8–12 · slow, controlled lowering",
      sets: 2,
      measurement: "weight_reps",
    },
    {
      id: "slider-or-ball-leg-curl",
      name: "Slider or stability-ball leg curl",
      prescription: "2 × 8–12 · keep hips lifted",
      sets: 2,
      measurement: "reps",
    },
    {
      id: "bridge-hamstring-walkout",
      name: "Bridge hamstring walkout",
      prescription: "2 × 6–10 · controlled steps out and back",
      sets: 2,
      measurement: "reps",
    },
  ],
};

export function normalizeResponseRating(value, scaleVersion = 1) {
  if (value === "" || value === null || value === undefined) return "";
  const rating = Number(value);
  if (!Number.isFinite(rating)) return "";
  if (Number(scaleVersion) >= 2) return Math.max(0, Math.min(4, Math.round(rating)));
  if (rating <= 0) return 0;
  if (rating <= 3) return 1;
  if (rating <= 5) return 2;
  if (rating <= 7) return 3;
  return 4;
}

export function longRunTargetDistance(target) {
  const match = String(target || "").match(/\d+(?:\.\d+)?/);
  return match ? Number(match[0]) : 0;
}

export function recoveryReadiness(response = {}) {
  const rating = normalizeResponseRating(response.painNext, response.scaleVersion);
  if (rating !== "" && rating > 1) return "no";
  if (["yes", "no", "unknown"].includes(response.readiness)) return response.readiness;
  return rating === "" ? "unknown" : "yes";
}

// Legacy logs can have a next-morning rating without a check-in timestamp.
export function morningReadiness(log, today) {
  const checked = log.response?.readinessCheckedOn;
  if (log.date >= today || (checked && (checked <= log.date || checked > today))) return "unknown";
  return recoveryReadiness(log.response || {});
}

export function easyRunEffort(completedSets, conversational) {
  const efforts = completedSets.map((set) => measurementValue(set.rpe));
  if (conversational === "no" || efforts.some((rpe) => rpe > 4)) return "hard";
  if (!efforts.length || (conversational !== "yes" && efforts.includes(null))) return "unknown";
  return "easy";
}

export function evaluateLongRunProgress(log, target, exerciseId = "long-run", today = toIsoDate()) {
  const exercise = log?.exercises?.[exerciseId];
  const sets = Array.isArray(exercise?.sets) ? exercise.sets : [];
  const entered = sets.filter((set) => measurementValue(set?.distance) > 0);
  if (!entered.length) {
    return {
      status: "not-started",
      label: "Not logged yet",
      reason: "Complete this stage’s long run before advancing.",
      distance: 0,
      rpe: null,
    };
  }

  const completed = sets.filter((set) => set?.completed);
  const finishedRuns = entered.filter((set) => set.completed);
  const attempts = finishedRuns.length ? finishedRuns : entered;
  const bestSet = attempts.reduce((best, set) => (Number(set.distance) > Number(best.distance) ? set : best));
  const distance = Number(bestSet.distance);
  const targetDistance = longRunTargetDistance(target);
  const rpe = measurementValue(bestSet.rpe);
  const response = log?.response || {};
  const symptoms = ["painDuring", "painLater", "painNext"]
    .map((key) => normalizeResponseRating(response[key], response.scaleVersion));
  if (symptoms.some((value) => value >= 3)) {
    return {
      status: "pending",
      label: "Pause the provoking exercise",
      reason: "Stop for sharp or limiting symptoms. Seek assessment for persistent worsening or red flags.",
      distance,
      rpe,
    };
  }
  if (!bestSet.completed) {
    return {
      status: "pending",
      label: "Run entered",
      reason: "Mark the long-run set complete to finish this attempt.",
      distance,
      rpe,
    };
  }
  const nextMorning = morningReadiness(log, today);
  if (nextMorning === "no" || symptoms.some((value) => value > 1) ||
    ["difficult", "no"].includes(exercise.coaching?.technique)) {
    return {
      status: "repeat",
      label: "Make the next run easier",
      reason: "Shorten the run or take walk breaks. Wait for normal movement and recovery before progressing.",
      distance,
      rpe,
    };
  }
  if (targetDistance && distance + 0.05 < targetDistance) {
    return {
      status: "repeat",
      label: "Repeat recommended",
      reason: `Logged ${distance} km; this stage targets ${target}.`,
      distance,
      rpe,
    };
  }
  const effort = easyRunEffort(completed, exercise.coaching?.conversational);
  if (effort === "hard") {
    return {
      status: "repeat",
      label: "Repeat recommended",
      reason: "Repeat at an easier pace until the full distance feels conversational.",
      distance,
      rpe,
    };
  }
  if (effort === "unknown") {
    return {
      status: "pending",
      label: "Effort needed",
      reason: "Add the missing RPE or confirm whether the run was conversational.",
      distance,
      rpe,
    };
  }

  if (nextMorning === "unknown") {
    return {
      status: "pending",
      label: "Morning check pending",
      reason: "Answer the recovery question at your next daily check-in.",
      distance,
      rpe,
    };
  }
  return {
    status: "ready",
    label: "Ready to advance",
    reason: "Target completed at easy effort with a stable following-morning response.",
    distance,
    rpe,
  };
}

export function countQualifiedLongRuns(workoutLogs, targetDistance = 10, exerciseId = "long-run", today = toIsoDate()) {
  return Object.values(workoutLogs || {}).filter(
    (log) => evaluateLongRunProgress(log, `${targetDistance} km`, exerciseId, today).status === "ready",
  ).length;
}

const activity = (id, name, prescription, measurement = "duration", options = {}) => ({
  id,
  name,
  prescription,
  sets: 1,
  rest: 0,
  measurement,
  category: "Cardio",
  ...options,
});

export const WEEK_PLAN = {
  monday: {
    label: "Monday",
    short: "MON",
    focus: "Legs A + optional HIIT",
    kicker: "Strength · power",
    estimate: "70–90 min + optional 36–38 min",
    tone: "lime",
    sequenceNote: "Block 1 only · Add bicycle HIIT at least 6 hours after lifting if recovery is stable and your legs feel fresh. Skip it if Tuesday’s easy run suffers. In Block 2, Thursday speed work replaces HIIT.",
    warmup: [
      "Easy bicycle · 3–5 min at RPE 2–3",
      "Ankle rocks · 8/side",
      "Bodyweight hip hinge · 8",
      "World's Greatest Stretch · 1 × 4/side · lunge, lower elbow toward instep, rotate chest toward lead leg, then rock hips back to gently straighten front leg. Use support if needed; keep all ranges pain-free.",
      "Bodyweight box squat · 8",
      "Low step-down · 5/side",
      "Glute bridge with breathing · 2 × 8",
      "Squat-jump practice · only on jump days after 2 symptom-stable weeks · 2 reps at 50–60%, then 2 at 70–80%",
      "Box-squat ramp · light × 8, 50% × 5, 70% × 3, optional 80–85% × 1",
    ],
    exercises: [
      lift("squat-jump", "Squat jump", "2 × 3 · only after 2 symptom-stable weeks · skip practice and sets if landings hurt", 2, 90, "reps", { optional: true }),
      lift("box-squat", "Box squat", "3 × 5–8 · If using a barbell, log total weight incl. bar", 3, 150),
      lift("bulgarian-split-squat", "Bulgarian split squat", "2 × 8–10 / leg", 2, 120),
      lift("assisted-nordic", "Assisted Nordic hamstring", "1–2 × 3–5", 2, 120, "reps"),
      equipmentLift("hip-abduction"),
      equipmentLift("standing-calf-raise"),
      equipmentLift("tibialis-raise"),
      lift("copenhagen-plank", "Short-lever Copenhagen plank", "2 × 15–25 sec / side", 2, 60, "duration"),
      activity(
        "bicycle-hiit",
        "Bicycle HIIT",
        "Block 1 only · after two stable weeks of sleep and recovery · ⌚ Start your cycling workout on Apple Watch before the warm-up. Warm up 10 min, ride 6 × 1 min at RPE 8–9 with 2 min easy after each, then cool down 8–10 min.",
        "duration",
        { section: "Later session", optional: true },
      ),
    ],
  },
  tuesday: {
    label: "Tuesday",
    short: "TUE",
    focus: "Push A + easy run",
    kicker: "Upper strength · aerobic base",
    estimate: "85–105 min total",
    tone: "blue",
    sequenceNote: "Keep the run conversational. Separate it from lifting when practical.",
    warmup: [
      "Easy bicycle or elliptical · 3 min",
      "Serratus wall slide · 1 × 8",
      "Very light cable external rotation · 1 × 10/side",
      "Slow arm circles · 5 each direction",
      "Landmine ramp · light × 8/side, 50% × 5/side, 70% × 3/side",
      "Dumbbell press · 1 lighter set × 5",
    ],
    exercises: [
      lift(
        "half-kneeling-landmine-press",
        "Half-kneeling 1-arm landmine press",
        "3 × 6–8 / side · keep 2 RIR · use a comfortable path · Log added plate weight only (5 kg plate = 5 kg; empty bar = 0 kg)",
        3,
        120,
      ),
      lift("neutral-db-bench", "Neutral-grip dumbbell bench press", "3 × 6–10", 3, 150),
      lift("cable-chest-fly", "Cable chest fly", "2 × 10–15 · comfortable shoulder range", 2, 90),
      lift("cable-lateral-raise", "Cable lateral raise", "3 × 12–20 / side · stop before shrugging", 3, 75),
      lift("rope-pressdown", "Rope triceps press-down", "2 × 10–15", 2, 75),
      lift("cable-external-rotation", "Cable external rotation", "2 × 12–20 / side", 2, 60),
      lift("kneeling-cable-crunch", "Kneeling cable crunch", "3 × 8–15 · controlled spinal flexion", 3, 90),
      activity("easy-run", "Easy run", "Block 1: 30 min, RPE 2–4 · Block 2: 30–40 min + 4 × 20-sec strides", "distance_time"),
      activity("pelvic-floor", "Pelvic-floor routine", "5 breaths; 8 × 5-sec holds with full relaxation; 8 quick contractions", "duration", {
        category: "Recovery",
      }),
    ],
  },
  wednesday: {
    label: "Wednesday",
    short: "WED",
    focus: "Pull A + Mobility A",
    kicker: "Pull-up skill · recovery",
    estimate: "60–80 min",
    tone: "orange",
    sequenceNote: "Optional Zone 2 cardio stays off by default until the sleep and following-morning recovery gate is met. Complete Mobility A last and keep it easy—not a second leg workout.",
    warmup: [
      "Easy bicycle · 3 min",
      "Serratus wall slide · 1 × 8",
      "Very light cable external rotation · 1 × 10/side",
      "Foot-assisted scapular pull-up · 1 × 5",
      "Highly assisted neutral-grip pull-up · 1 × 5",
      "Moderately assisted pull-up · 1 × 2–3",
    ],
    exercises: [
      lift(
        "pull-up-progression",
        "Pull-up progression",
        "Choose your current performance step below",
        3,
        150,
        "assisted_reps",
        { progression: "pullup" },
      ),
      lift("chest-supported-row", "Chest-supported neutral-grip row (machine / legacy)", "3 × 6–10 · log machine setting", 3, 120),
      lift("face-pull", "Face pull", "3 × 12–20 · controlled rear-delt focus", 3, 75),
      lift("hammer-curl", "Neutral-grip hammer curl", "2 × 8–15 / side · alternating or together, count reps per arm", 2, 75),
      lift(
        "pallof-press",
        "Pallof press",
        "2 × 8–10 / side · 2-sec hold at full extension",
        2,
        60,
      ),
      activity("zone-2-cycle", "Optional Zone 2 cycling", "25–40 min at RPE 2–3 · only after the optional-session recovery gate is met", "duration", {
        optional: true,
      }),
      lift("mobility-a-cat-cow", "Mobility A · Cat–cow", "1 round · 6 slow cycles", 1, 0, "completion", {
        category: "Mobility",
      }),
      lift("mobility-a-frog", "Mobility A · Dynamic frog rock-back", "1 round · 8 slow reps", 1, 0, "completion", {
        category: "Mobility",
      }),
      lift("mobility-a-lateral-lunge", "Mobility A · Half-kneeling lateral lunge", "1 round · 6 controlled reps / side", 1, 0, "completion", {
        category: "Mobility",
      }),
      lift("mobility-a-bridge-march", "Mobility A · Bridge leg lift", "1 round · 6 alternating reps / side · keep knee bent; lift foot a few cm", 1, 0, "completion", {
        category: "Mobility",
      }),
      lift("mobility-a-seated-good-morning", "Mobility A · Seated good morning", "1 round · 8 slow unloaded reps", 1, 0, "completion", {
        category: "Mobility",
      }),
    ],
  },
  thursday: {
    label: "Thursday",
    short: "THU",
    focus: "Morning run + evening Legs B",
    kicker: "Posterior chain · run quality",
    estimate: "75–100 min total",
    tone: "pink",
    sequenceNote: "Run in the morning and lift about 6 hours or more later. Keep Block 1 easy. In Block 2, alternate tempo and intervals in place of Monday HIIT. Start without swings and use 2 hip-thrust sets. Run easy if unusually tired. Progress either running or lower-body lifting at a time.",
    warmup: [
      "Evening lifting warm-up · easy bicycle for 3–5 min. If your back is stiff, use Seated leg curl under Trap-bar deadlift → Alternatives. Skip the kettlebell drills, working swings and trap-bar ramp. Warm up with a few light leg curls instead.",
      "Ankle rocks · 8/side",
      "Bodyweight hip hinge · 8",
      "World's Greatest Stretch · 1 × 4/side · lunge, lower elbow toward instep, rotate chest toward lead leg, then rock hips back to gently straighten front leg. Use support if needed; keep all ranges pain-free.",
      "Bodyweight box squat · 8",
      "Low step-down · 5/side",
      "Light kettlebell deadlift · 5",
      "Light kettlebell swing · 2 × 5 only when swings are planned and the hinge feels comfortable",
      "Trap-bar ramp · 40% × 6, 60% × 4, 75% × 2, optional 85% × 1",
    ],
    exercises: [
      activity(
        "run-2",
        "Run 2",
        `Block 1: 25–35 min easy at RPE 2–4 · Block 2 alternates completed quality sessions: ${RUN_QUALITY_PROGRESSION.base}`,
        "distance_time",
      ),
      lift("kettlebell-swing", "Kettlebell swing", "2 × 8–10 · stop when hip speed drops · Block 2: skip initially, then optional after recovery is stable", 2, 90),
      lift("trap-bar-deadlift", "Trap-bar deadlift", "3 × 4–6 · Log total weight incl. bar", 3, 180),
      lift("barbell-hip-thrust", "Barbell hip thrust", "Block 1: 3 × 8–12 · Block 2: 2 × 8–12 while adapting to quality running · Log total weight incl. bar", 3, 150),
      equipmentLift("controlled-step-down"),
      equipmentLift("hip-abduction"),
      equipmentLift("seated-calf-raise"),
      equipmentLift("tibialis-raise"),
      activity("pelvic-floor", "Pelvic-floor routine", "5 breaths; 8 × 5-sec holds; 8 quick contractions", "duration", {
        category: "Recovery",
      }),
    ],
  },
  friday: {
    label: "Friday",
    short: "FRI",
    focus: "Push B + Mobility B",
    kicker: "Upper hypertrophy · mobility",
    estimate: "75–95 min",
    tone: "purple",
    sequenceNote: "Use comfortable shoulder paths; do not force clicking or pinching.",
    warmup: [
      "Easy bicycle or elliptical · 3 min",
      "Serratus wall slide · 1 × 8",
      "Very light cable external rotation · 1 × 10/side",
      "Slow arm circles · 5 each direction",
      "Landmine ramp · light × 8/side, 50% × 5/side, 70% × 3/side",
      "Incline dumbbell press · 1 lighter set × 5",
    ],
    exercises: [
      lift("neutral-incline-db-press", "Neutral-grip incline dumbbell press", "3 × 8–12", 3, 150),
      lift("one-arm-landmine-press", "One-arm landmine press", "2 × 10–12 / side · Log added plate weight only (5 kg plate = 5 kg; empty bar = 0 kg)", 2, 120),
      lift("cable-chest-fly", "Cable chest fly", "2 × 10–15 · comfortable shoulder range", 2, 90),
      lift(
        "cable-scaption",
        "One-arm cable scaption raise (side delt)",
        "3 × 12–20 / side · use a comfortable range or the guide’s substitute",
        3,
        75,
      ),
      lift("cross-body-triceps", "Cross-body cable triceps extension", "2 × 10–15 / side", 2, 75),
      lift("cable-external-rotation", "Cable external rotation", "2 × 12–20 / side", 2, 60),
      lift(
        "suitcase-carry",
        "Suitcase carry",
        "2 × 20–30 m / side",
        2,
        60,
        "weight_distance",
      ),
      birdDog,
      lift("mobility-b-chest", "Mobility B · Doorway chest stretch", "2 rounds · 45 sec / side", 2, 0, "completion", {
        category: "Mobility",
      }),
      lift("mobility-b-shoulder", "Mobility B · Cross-body shoulder stretch", "2 rounds · 45 sec / side", 2, 0, "completion", {
        category: "Mobility",
      }),
      lift("mobility-b-adductor", "Mobility B · Adductor Rock Back", "2 rounds · 45 sec / side", 2, 0, "completion", {
        category: "Mobility",
      }),
    ],
  },
  saturday: {
    label: "Saturday",
    short: "SAT",
    focus: "Long run + Pull B + optional swim",
    kicker: "Endurance · technique",
    estimate: "105–155 min total",
    tone: "teal",
    sequenceNote: "Check the distance against your longest run in the past 30 days. Step back after a break. Separate the run and Pull B by at least 4 hours when practical. Swim only with comfortable shoulders and normal energy. Skip optional work when recovery is limited.",
    warmup: [
      "Long run · start with 5–10 min very easy",
      "Swim · only if swimming today, begin with relaxed technique lengths",
      "Pull B · 2–3 min easy movement",
      "Pull B · wall slide 1 × 6",
      "Pull B · highly assisted pull-up 1 × 5",
      "Pull B · light cable row 1 × 8",
    ],
    exercises: [
      activity("long-run", "Long run", "Block 1: use the 18-stage progression · Block 2: 8–10 km easy", "distance_time"),
      activity("easy-swim", "Optional technique-focused swim", "25–40 min at RPE 2–3 · only after the recovery gate is met, with comfortable shoulders and normal energy · no paddles or hard butterfly", "duration", { optional: true }),
      lift(
        "pull-up-progression",
        "Pull-up progression",
        "Repeat your current performance step · stop with the prescribed RIR",
        3,
        150,
        "assisted_reps",
        { progression: "pullup" },
      ),
      lift("one-arm-cable-row", "One-arm cable row", "2 × 10–15 / side", 2, 90),
      ezBarPullover,
      lift("face-pull", "Optional face pull", "2 × 12–20", 2, 75, "weight_reps", { optional: true }),
      lift("cable-curl", "Optional cable curl", "1–2 × 10–15", 2, 75, "weight_reps", { optional: true }),
      activity("pelvic-floor", "Pelvic-floor routine", "5 breaths; 8 × 5-sec holds; 8 quick contractions", "duration", {
        category: "Recovery",
      }),
    ],
  },
  sunday: {
    label: "Sunday",
    short: "SUN",
    focus: "Complete rest",
    kicker: "Recover · review · reset",
    estimate: "No training",
    tone: "rest",
    sequenceNote: "Ordinary relaxed movement is fine. Review sleep, load, pain, and next-morning responses.",
    warmup: [],
    exercises: [],
  },
};

// Keep the weekly view, workout cards and review snapshot on the same prescription.
export function dayForBlock(plan, dayKey, block, log) {
  const day = plan.days[dayKey];
  if (plan.id !== "form-flow" || Number(block) !== 2) return day;
  if (dayKey === "monday") {
    return {
      ...day,
      focus: "Legs A",
      estimate: "70–90 min",
      sequenceNote: "Thursday tempo or intervals replace Monday HIIT. Skip jumps until sleep and recovery have been stable for two weeks.",
      // Preserve the editable original exercise when reopening a Block 1 log or draft.
      exercises: day.exercises.filter((exercise) => exercise.id !== "bicycle-hiit" || log?.exercises?.[exercise.id]),
    };
  }
  if (dayKey === "thursday") {
    return {
      ...day,
      exercises: day.exercises.map((exercise) => {
        if (exercise.id === "barbell-hip-thrust") return { ...exercise, sets: 2 };
        if (exercise.id === "kettlebell-swing") return { ...exercise, optional: true };
        return exercise;
      }),
    };
  }
  return day;
}

export const LONG_RUNS = [
  "4.5 km",
  "4.8 km",
  "5.2 km",
  "4.5 km cutback",
  "5.6 km",
  "6.0 km",
  "6.5 km",
  "5.2 km cutback",
  "7.0 km",
  "7.6 km",
  "8.2 km",
  "6.5 km cutback",
  "8.8 km",
  "9.4 km",
  "10.0 km",
  "8.0 km cutback",
  "10.0 km repeat",
  "6–7 km recovery",
];

export const LONG_RUN_PHASES = [
  { id: 1, name: "Foundation", start: 1, end: 4 },
  { id: 2, name: "Build", start: 5, end: 8 },
  { id: 3, name: "Extend", start: 9, end: 12 },
  { id: 4, name: "10 km", start: 13, end: 18 },
];

export function createDefaultState() {
  return {
    version: APP_VERSION,
    settings: {
      block: 1,
      longRunWeek: 1,
      pullupStep: 1,
      weekOffset: 0,
      activePlanId: "form-flow",
      builtInPlanRevision: 3,
    },
    exerciseConfigs: {},
    workoutLogs: {},
    workoutDrafts: {},
    savedActivities: [],
    bodyLogs: [],
    sleepLogs: [],
    dailySleepLogs: [],
    dailyCheckIns: {},
    aiReviews: [],
    aiReviewProfile: normalizeReviewProfile(),
    aiReviewConsent: null,
  };
}

function isValidExtraActivity(activity, requireSets = false) {
  if (!activity || typeof activity !== "object" || Array.isArray(activity)) return false;
  if (
    typeof activity.id !== "string" ||
    !/^[a-z0-9][a-z0-9-]{0,95}$/.test(activity.id) ||
    typeof activity.name !== "string" ||
    !activity.name.trim() ||
    activity.name.length > 80 ||
    !EXTRA_ACTIVITY_TYPES.includes(activity.type) ||
    !EXTRA_ACTIVITY_MEASUREMENTS.includes(activity.measurement)
  ) {
    return false;
  }
  if (
    activity.reusableId !== undefined &&
    activity.reusableId !== "" &&
    (typeof activity.reusableId !== "string" || !/^[a-z0-9][a-z0-9-]{0,95}$/.test(activity.reusableId))
  ) {
    return false;
  }
  if (!requireSets) return activity.sets === undefined;
  return (
    Array.isArray(activity.sets) &&
    activity.sets.every((set) => set && typeof set === "object" && !Array.isArray(set))
  );
}

function migrateSuitcaseCarryLogs(records) {
  return Object.fromEntries(
    Object.entries(records || {}).map(([key, log]) => {
      const carry = log?.exercises?.["suitcase-carry"];
      if (carry?.measurement !== "weight_reps" || !Array.isArray(carry.sets)) return [key, log];
      return [
        key,
        {
          ...log,
          exercises: {
            ...log.exercises,
            "suitcase-carry": {
              ...carry,
              measurement: "weight_distance",
              sets: carry.sets.map(({ reps, ...set }) => ({
                ...set,
                ...(reps !== undefined && reps !== "" ? { distance: reps } : {}),
              })),
            },
          },
        },
      ];
    }),
  );
}

export function normalizeState(value) {
  const fallback = createDefaultState();
  if (!value || typeof value !== "object") return fallback;
  const previousBuiltInPlanRevision = Number(value.settings?.builtInPlanRevision) || 1;
  const settings = { ...fallback.settings, ...(value.settings || {}) };
  settings.block = Number(settings.block) === 2 ? 2 : 1;
  settings.longRunWeek = Math.max(1, Math.min(52, Number(settings.longRunWeek) || 1));
  settings.pullupStep = Math.max(1, Math.min(PULL_UP_STEPS.length, Number(settings.pullupStep) || 1));
  settings.builtInPlanRevision = Math.max(previousBuiltInPlanRevision, fallback.settings.builtInPlanRevision);
  const exerciseConfigs =
    value.exerciseConfigs && typeof value.exerciseConfigs === "object" ? { ...value.exerciseConfigs } : {};
  if (previousBuiltInPlanRevision < 2 && exerciseConfigs["suitcase-carry"] === "weight_reps") {
    delete exerciseConfigs["suitcase-carry"];
  }
  // Older versions could save the machine leg curl's measurement on the Nordic slot.
  // Reset just that inherited default once, leaving saved workouts and drafts intact.
  if (previousBuiltInPlanRevision < 3 && exerciseConfigs["assisted-nordic"] === "weight_reps") {
    delete exerciseConfigs["assisted-nordic"];
  }
  const sourceWorkoutLogs = value.workoutLogs && typeof value.workoutLogs === "object" ? value.workoutLogs : {};
  const sourceWorkoutDrafts =
    value.workoutDrafts && typeof value.workoutDrafts === "object" && !Array.isArray(value.workoutDrafts)
      ? value.workoutDrafts
      : {};
  const workoutLogs = previousBuiltInPlanRevision < 2 ? migrateSuitcaseCarryLogs(sourceWorkoutLogs) : sourceWorkoutLogs;
  const workoutDrafts =
    previousBuiltInPlanRevision < 2 ? migrateSuitcaseCarryLogs(sourceWorkoutDrafts) : sourceWorkoutDrafts;
  return {
    version: APP_VERSION,
    settings,
    exerciseConfigs,
    workoutLogs,
    workoutDrafts,
    savedActivities: Array.isArray(value.savedActivities)
      ? value.savedActivities.filter((activity) => isValidExtraActivity(activity))
      : [],
    bodyLogs: Array.isArray(value.bodyLogs) ? value.bodyLogs : [],
    sleepLogs: Array.isArray(value.sleepLogs) ? value.sleepLogs : [],
    aiReviews: normalizeReviews(value.aiReviews),
    aiReviewProfile: normalizeReviewProfile(value.aiReviewProfile),
    aiReviewConsent: normalizeReviewConsent(value.aiReviewConsent),
    dailySleepLogs: Array.isArray(value.dailySleepLogs) ? value.dailySleepLogs : [],
    dailyCheckIns:
      value.dailyCheckIns && typeof value.dailyCheckIns === "object" && !Array.isArray(value.dailyCheckIns)
        ? value.dailyCheckIns
        : {},
  };
}

function missingMeasurement(value) {
  return value === undefined || value === null || (typeof value === "string" && value.trim() === "");
}

function measurementValue(value) {
  if (missingMeasurement(value) || !["number", "string"].includes(typeof value)) return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
}

export { measurementValue as bodyMeasurementValue };

export function mergeBodyMeasurement(existing, entry) {
  const provided = ["weight", "waist"].filter((field) => !missingMeasurement(entry[field]));
  if (!provided.length || provided.some((field) => measurementValue(entry[field]) === null)) return null;
  const merged = existing?.date === entry.date ? { ...existing } : { date: entry.date };
  provided.forEach((field) => { merged[field] = measurementValue(entry[field]); });
  return merged;
}

export function bodyMeasurementPoints(entries, field) {
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  return sorted.flatMap((entry, index) => {
    const value = measurementValue(entry[field]);
    return value === null ? [] : [{
      date: entry.date,
      value,
      position: sorted.length === 1 ? 0.5 : index / (sorted.length - 1),
    }];
  });
}

export function validateBackup(value) {
  if (!value || typeof value !== "object") return { valid: false, reason: "The file does not contain a JSON object." };
  if (!validateStoredReviews(value.aiReviews)) return { valid: false, reason: "AI review records are malformed." };
  if (Number(value.version) !== APP_VERSION) {
    return { valid: false, reason: `Unsupported backup version. Expected version ${APP_VERSION}.` };
  }
  if (!value.workoutLogs || typeof value.workoutLogs !== "object" || Array.isArray(value.workoutLogs)) {
    return { valid: false, reason: "Workout logs are missing or malformed." };
  }
  if (
    value.workoutDrafts !== undefined &&
    (!value.workoutDrafts || typeof value.workoutDrafts !== "object" || Array.isArray(value.workoutDrafts))
  ) {
    return { valid: false, reason: "Workout drafts are malformed." };
  }
  if (!Array.isArray(value.bodyLogs) || !Array.isArray(value.sleepLogs)) {
    return { valid: false, reason: "Body or sleep logs are malformed." };
  }
  if (value.dailySleepLogs !== undefined && !Array.isArray(value.dailySleepLogs)) {
    return { valid: false, reason: "Daily sleep logs are malformed." };
  }
  if (
    value.dailyCheckIns !== undefined &&
    (!value.dailyCheckIns || typeof value.dailyCheckIns !== "object" || Array.isArray(value.dailyCheckIns))
  ) {
    return { valid: false, reason: "Daily check-in records are malformed." };
  }
  if (value.savedActivities !== undefined) {
    if (
      !Array.isArray(value.savedActivities) ||
      !value.savedActivities.every((activity) => isValidExtraActivity(activity))
    ) {
      return { valid: false, reason: "Saved extra activities are malformed." };
    }
  }
  const validDate = (date) => typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(`${date}T12:00:00`));
  const validNumber = (number) => Number.isFinite(Number(number)) && Number(number) >= 0;
  const bodyValid = value.bodyLogs.every(
    (entry) => entry && validDate(entry.date) &&
      ["weight", "waist"].every((field) => missingMeasurement(entry[field]) || measurementValue(entry[field]) !== null) &&
      ["weight", "waist"].some((field) => measurementValue(entry[field]) !== null),
  );
  const sleepValid = value.sleepLogs.every(
    (entry) => entry && validDate(entry.week) && validNumber(entry.hours) && Number(entry.hours) <= 24,
  );
  const dailySleepValid = (value.dailySleepLogs || []).every(
    (entry) => entry && validDate(entry.date) && validNumber(entry.hours) && Number(entry.hours) <= 24,
  );
  const checkInsValid = Object.entries(value.dailyCheckIns || {}).every(
    ([date, entry]) =>
      validDate(date) &&
      entry &&
      typeof entry === "object" &&
      ["open", "deferred", "skipped", "completed"].includes(entry.status || "open") &&
      (entry.sleepUnknown === undefined || typeof entry.sleepUnknown === "boolean") &&
      (entry.recoveryUnknown === undefined || Array.isArray(entry.recoveryUnknown)),
  );
  if (!bodyValid || !sleepValid || !dailySleepValid || !checkInsValid) {
    return { valid: false, reason: "A body or sleep record contains an invalid date or value." };
  }
  const validWorkoutRecord = (log) => {
    if (!log || typeof log !== "object" || !validDate(log.date)) return false;
    if (log.planId !== undefined && (typeof log.planId !== "string" || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(log.planId))) {
      return false;
    }
    if (!log.exercises || typeof log.exercises !== "object" || Array.isArray(log.exercises)) return false;
    const exercisesValid = Object.values(log.exercises).every(
      (exercise) =>
        exercise &&
        Object.hasOwn(MEASUREMENT_TYPES, exercise.measurement) &&
        Array.isArray(exercise.sets) &&
        exercise.sets.every((set) => set && typeof set === "object" && !Array.isArray(set)),
    );
    const extraActivitiesValid =
      log.extraActivities === undefined ||
      (Array.isArray(log.extraActivities) &&
        log.extraActivities.every((activity) => isValidExtraActivity(activity, true)));
    return exercisesValid && extraActivitiesValid;
  };
  const workoutsValid =
    Object.values(value.workoutLogs).every(validWorkoutRecord) &&
    Object.values(value.workoutDrafts || {}).every(validWorkoutRecord);
  if (!workoutsValid) {
    return { valid: false, reason: "A workout record contains an invalid date, measurement type, or set list." };
  }
  return { valid: true, state: normalizeState(value) };
}

export function dateToDayKey(dateString) {
  const date = new Date(`${dateString}T12:00:00`);
  return ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"][date.getDay()];
}

export function toIsoDate(date = new Date()) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

export function startOfWeek(date = new Date()) {
  const result = new Date(date);
  result.setHours(12, 0, 0, 0);
  const day = result.getDay() || 7;
  result.setDate(result.getDate() - day + 1);
  return result;
}

export function addDays(date, amount) {
  const result = new Date(date);
  result.setDate(result.getDate() + amount);
  return result;
}

export function findOutstandingRecoveryLogs(workoutLogs, today = toIsoDate(), lookbackDays = 2) {
  const earliest = toIsoDate(addDays(new Date(`${today}T12:00:00`), -Math.max(1, Number(lookbackDays) || 2)));
  return Object.entries(workoutLogs || {})
    .filter(([, log]) => {
      if (!log?.date || log.date >= today || log.date < earliest) return false;
      const response = log.response || {};
      const hasFollowingMorning =
        ["yes", "no"].includes(response.readiness) ||
        (response.readiness !== "unknown" && response.painNext !== undefined && response.painNext !== null && response.painNext !== "");
      return !hasFollowingMorning && completedSetCount(log) > 0;
    })
    .sort(([, a], [, b]) => b.date.localeCompare(a.date))
    .map(([key, log]) => ({ key, date: log.date, dayKey: log.dayKey || dateToDayKey(log.date) }));
}

export function getDailyCheckInItems(
  workoutLogs,
  dailySleepLogs,
  dailyCheckIns,
  date = toIsoDate(),
  lookbackDays = 2,
) {
  const record = dailyCheckIns?.[date] || {};
  const items = [];
  const sleepLogged = (dailySleepLogs || []).some((entry) => entry?.date === date);
  if (!sleepLogged && !record.sleepUnknown) items.push({ type: "sleep", date });
  const recoveryUnknown = new Set(record.recoveryUnknown || []);
  findOutstandingRecoveryLogs(workoutLogs, date, lookbackDays).forEach((workout) => {
    if (!recoveryUnknown.has(workout.key)) items.push({ type: "recovery", ...workout });
  });
  return items;
}

export function shouldAutoOpenDailyCheckIn(lastShownDate, date, items, status = "open") {
  return (
    lastShownDate !== date &&
    Array.isArray(items) &&
    items.length > 0 &&
    !["deferred", "skipped", "completed"].includes(status)
  );
}

export function eveningCheckInItems(workoutLogs, date, hour, dailyRecord = {}, savedThisVisit = [], nowMs = Date.now()) {
  if (hour < 18) return [];
  return Object.entries(workoutLogs || {}).filter(([key, log]) => log.date === date &&
    !savedThisVisit.includes(key) && !(dailyRecord.laterUnknown || []).includes(key) &&
    (!log.savedAt || nowMs - Date.parse(log.savedAt) >= 60 * 60 * 1000) &&
    normalizeResponseRating(log.response?.painLater, log.response?.scaleVersion) === "" &&
    completedSetCount(log) > 0)
    .map(([key, log]) => ({ type: "later", key, date: log.date, dayKey: log.dayKey }));
}

export function summarizeWeeklySleep(weeklySleepLogs = [], dailySleepLogs = []) {
  const summaries = new Map(
    weeklySleepLogs.map((entry) => [entry.week, { ...entry, nights: 7, source: "weekly" }]),
  );
  const dailyByWeek = new Map();
  dailySleepLogs.forEach((entry) => {
    if (!entry?.date || !Number.isFinite(Number(entry.hours))) return;
    const week = toIsoDate(startOfWeek(new Date(`${entry.date}T12:00:00`)));
    if (!dailyByWeek.has(week)) dailyByWeek.set(week, []);
    dailyByWeek.get(week).push(Number(entry.hours));
  });
  dailyByWeek.forEach((hours, week) => {
    summaries.set(week, {
      week,
      hours: hours.reduce((sum, value) => sum + value, 0) / hours.length,
      nights: hours.length,
      source: "daily",
    });
  });
  return [...summaries.values()].sort((a, b) => a.week.localeCompare(b.week));
}

export function summarizeProgressOverview(workoutLogs = {}, dailySleepLogs = [], today = toIsoDate()) {
  const todayDate = new Date(`${today}T12:00:00`);
  const currentStart = toIsoDate(addDays(todayDate, -27));
  const currentEnd = toIsoDate(addDays(todayDate, 1));
  const previousStart = toIsoDate(addDays(todayDate, -55));
  const recentSleepStart = toIsoDate(addDays(todayDate, -6));
  const logs = Object.values(workoutLogs || {}).filter((log) => log?.date && completedSetCount(log) > 0);
  const sessionsInRange = (start, end) =>
    new Set(logs.filter((log) => log.date >= start && log.date < end).map((log) => log.date)).size;
  const currentLogs = logs
    .filter((log) => log.date >= currentStart && log.date < currentEnd)
    .sort((a, b) => a.date.localeCompare(b.date));
  const workouts = sessionsInRange(currentStart, currentEnd);
  const previousWorkouts = sessionsInRange(previousStart, currentStart);
  const currentStartTime = new Date(`${currentStart}T12:00:00`).getTime();
  const activeWeeks = new Set(
    currentLogs.map((log) =>
      Math.floor((new Date(`${log.date}T12:00:00`).getTime() - currentStartTime) / (7 * 86_400_000)),
    ),
  ).size;

  const recentSleep = (dailySleepLogs || [])
    .filter(
      (entry) =>
        entry?.date >= recentSleepStart &&
        entry.date < currentEnd &&
        Number.isFinite(Number(entry.hours)),
    )
    .map((entry) => Number(entry.hours));
  const averageSleep = recentSleep.length
    ? recentSleep.reduce((sum, hours) => sum + hours, 0) / recentSleep.length
    : null;

  const reviewedLogs = currentLogs.filter((log) => {
    const value = normalizeResponseRating(log.response?.painNext, log.response?.scaleVersion);
    return value !== "" || ["yes", "no"].includes(log.response?.readiness);
  });
  const latestResponseValue = reviewedLogs.length
    ? Number(normalizeResponseRating(reviewedLogs.at(-1).response?.painNext, reviewedLogs.at(-1).response?.scaleVersion))
    : null;
  const readiness = reviewedLogs.at(-1)?.response?.readiness;
  const latestResponse = ["yes", "no"].includes(readiness) && !(latestResponseValue > 1)
    ? { value: readiness === "yes" ? 0 : 2, label: readiness === "yes" ? "Back to normal" : "Not yet recovered" }
    : Number.isInteger(latestResponseValue)
    ? RESPONSE_SCALE.find((option) => option.value === latestResponseValue) || null
    : null;
  const dueReviews = findOutstandingRecoveryLogs(workoutLogs, today).length;

  let insight = {
    tone: "steady",
    title: "Keep building the picture",
    body: "Log workouts and recovery consistently so changes become easier to separate from day-to-day noise.",
  };
  if (!workouts) {
    insight = {
      tone: "empty",
      title: "Your first useful signal starts with one workout",
      body: "Complete a workout, then add the following-morning response. Progress will connect training and recovery here.",
    };
  } else if (dueReviews) {
    insight = {
      tone: "attention",
      title: `${dueReviews} following-morning review${dueReviews === 1 ? " is" : "s are"} due`,
      body: "Add your following-morning response so the training trend has recovery context.",
    };
  } else if (latestResponse && latestResponse.value >= 2) {
    insight = {
      tone: "attention",
      title: `Latest morning response: ${latestResponse.label}`,
      body: "Review what changed before adding load, range, or volume. You keep the final decision.",
    };
  } else if (averageSleep === null || recentSleep.length < 3) {
    insight = {
      tone: "attention",
      title: "Recovery context is still limited",
      body: "Log at least three recent nights of sleep to compare training with recovery.",
    };
  } else if (averageSleep < OPTIONAL_RECOVERY_RULE.sleepHours) {
    insight = {
      tone: "attention",
      title: "Recent sleep is below your recovery guide",
      body: `Your ${recentSleep.length}-night average is ${averageSleep.toFixed(1)} hours. Try making 30–60 minutes more time available for sleep. Hold training volume steady and keep optional work conservative.`,
    };
  } else if (workouts > previousWorkouts) {
    const difference = workouts - previousWorkouts;
    insight = {
      tone: "positive",
      title: `Training is up ${difference} workout${difference === 1 ? "" : "s"}`,
      body: "Use the exercise and cardio trends below to check whether performance and recovery are moving with it.",
    };
  }

  return {
    workouts,
    previousWorkouts,
    workoutDelta: workouts - previousWorkouts,
    activeWeeks,
    averageSleep,
    sleepNights: recentSleep.length,
    latestResponse,
    reviewedWorkouts: reviewedLogs.length,
    dueReviews,
    insight,
  };
}

export function getAllExercises(weekPlan = WEEK_PLAN) {
  const unique = new Map();
  Object.values(weekPlan).forEach((day) => {
    day.exercises.forEach((exercise) => {
      if (!unique.has(exercise.id)) unique.set(exercise.id, exercise);
    });
  });
  return [...unique.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export function progressOverviewAction(summary, checkInItems = []) {
  if (!summary.workouts) return { target: "today", label: "Log a workout" };
  if (summary.dueReviews && checkInItems.some((item) => item.type === "recovery")) {
    return { target: "recovery", label: "Review recovery" };
  }
  if (summary.latestResponse?.value >= 2) return { target: "week", label: "Review training plan" };
  if (summary.averageSleep === null || summary.sleepNights < 3) {
    return checkInItems.some((item) => item.type === "sleep")
      ? { target: "sleep", label: "Record last night’s sleep" }
      : { target: "sleep-history", label: "Review sleep history" };
  }
  if (summary.averageSleep < OPTIONAL_RECOVERY_RULE.sleepHours) {
    return { target: "sleep-history", label: "Review sleep history" };
  }
  return { target: "exercise", label: "Explore training trend" };
}

export function progressDisclosureOpen({ open, hasData, previousHasData, scopeChanged }) {
  return scopeChanged || (hasData && previousHasData === false) ? hasData : open;
}

export function matchingSessionExercises(log, exerciseId, variantId) {
  // The same performed movement can be saved under either Friday core slot.
  const slotIds = [exerciseId];
  if ((log.planId || "form-flow") === "form-flow" && variantId && [birdDog.id, heelSlide.id].includes(exerciseId)) {
    slotIds.push(exerciseId === birdDog.id ? heelSlide.id : birdDog.id);
  }
  if ((log.planId || "form-flow") === "form-flow" && variantId && [ezBarPullover.id, dumbbellPullover.id].includes(exerciseId)) {
    slotIds.push(exerciseId === ezBarPullover.id ? dumbbellPullover.id : ezBarPullover.id);
  }
  return slotIds.flatMap(id => {
    const exercise = log.exercises?.[id];
    if (!exercise?.sets?.some(hasSetContent) || (variantId && (exercise.variantId || id) !== variantId)) return [];
    return [exercise];
  });
}

export function findExerciseHistory(
  workoutLogs,
  exerciseId,
  beforeDate,
  planId = "form-flow",
  workoutDrafts = {},
  variantId,
) {
  const recordsByPlanAndDate = new Map();
  [...Object.values(workoutLogs || {}), ...Object.values(workoutDrafts || {})].forEach((log) => {
    if (!log?.date) return;
    recordsByPlanAndDate.set(`${log.planId || "form-flow"}::${log.date}`, log);
  });

  return [...recordsByPlanAndDate.values()]
    .filter(log => (log.planId || "form-flow") === planId && log.date < beforeDate)
    .sort((a, b) => b.date.localeCompare(a.date))
    .flatMap(log => matchingSessionExercises(log, exerciseId, variantId).map(exercise => ({ ...exercise, date: log.date })));
}

export function findPreviousExerciseLog(...args) {
  return findExerciseHistory(...args)[0] || null;
}

export function findPreviousSession(workoutLogs, dayKey, beforeDate, planId = "form-flow") {
  return Object.values(workoutLogs)
    .filter((log) => (log.planId || "form-flow") === planId && log.dayKey === dayKey && log.date < beforeDate &&
      workoutRecordKind(log) === "workout")
    .sort((a, b) => b.date.localeCompare(a.date))[0] || null;
}

function numeric(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function cardioEntryMetrics(entry) {
  if (!entry || !EXTRA_ACTIVITY_MEASUREMENTS.includes(entry.measurement) || !Array.isArray(entry.sets)) {
    return { seconds: 0, distance: 0, calories: 0, rpeTotal: 0, rpeCount: 0, hasActivity: false };
  }
  return entry.sets.reduce(
    (summary, set) => {
      if (!isCompleted(set)) return summary;
      const seconds = numeric(set.minutes) * 60 + numeric(set.seconds);
      const distance = numeric(set.distance);
      const calories = numeric(set.calories);
      const hasRpe = set.rpe !== "" && set.rpe !== null && set.rpe !== undefined && Number.isFinite(Number(set.rpe));
      summary.seconds += seconds;
      summary.distance += distance;
      summary.calories += calories;
      if (hasRpe) {
        summary.rpeTotal += numeric(set.rpe);
        summary.rpeCount += 1;
      }
      summary.hasActivity = true;
      return summary;
    },
    { seconds: 0, distance: 0, calories: 0, rpeTotal: 0, rpeCount: 0, hasActivity: false },
  );
}

export function summarizeCardioRange(workoutLogs, startDate, endDate, cardioExerciseIds = []) {
  const plannedIds = new Set(cardioExerciseIds);
  const totals = {
    seconds: 0,
    minutes: 0,
    distance: 0,
    calories: 0,
    sessions: 0,
    extraSessions: 0,
    averageRpe: null,
  };
  let rpeTotal = 0;
  let rpeCount = 0;
  Object.values(workoutLogs).forEach((log) => {
    if (!log || log.date < startDate || log.date >= endDate) return;
    Object.entries(log.exercises || {}).forEach(([exerciseId, exercise]) => {
      if (!plannedIds.has(exerciseId)) return;
      const metrics = cardioEntryMetrics(exercise);
      if (!metrics.hasActivity) return;
      totals.seconds += metrics.seconds;
      totals.distance += metrics.distance;
      totals.calories += metrics.calories;
      totals.sessions += 1;
      rpeTotal += metrics.rpeTotal;
      rpeCount += metrics.rpeCount;
    });
    (log.extraActivities || []).forEach((activity) => {
      const metrics = cardioEntryMetrics(activity);
      if (!metrics.hasActivity) return;
      totals.seconds += metrics.seconds;
      totals.distance += metrics.distance;
      totals.calories += metrics.calories;
      totals.sessions += 1;
      totals.extraSessions += 1;
      rpeTotal += metrics.rpeTotal;
      rpeCount += metrics.rpeCount;
    });
  });
  totals.minutes = totals.seconds / 60;
  totals.averageRpe = rpeCount ? rpeTotal / rpeCount : null;
  return totals;
}

function bestLoadedSetMetric(measurement, sets) {
  const isCarry = measurement === "weight_distance";
  const quantityField = isCarry ? "distance" : "reps";
  let best = null;
  let volume = 0;
  let largestUnweighedQuantity = 0;
  for (const set of sets) {
    const quantity = measurementValue(set[quantityField]);
    if (quantity === null || quantity === 0) continue;
    const weight = measurementValue(set.weight);
    if (weight === null) {
      largestUnweighedQuantity = Math.max(largestUnweighedQuantity, quantity);
      continue;
    }
    const work = weight * quantity;
    const value = isCarry ? work : weight * (1 + quantity / 30);
    volume += work;
    if (!best || value > best.value) {
      best = { value, label: `${weight} kg × ${quantity}${isCarry ? " m" : ""}` };
    }
  }
  if (best) return { ...best, volume };
  const unit = isCarry ? "m" : largestUnweighedQuantity === 1 ? "rep" : "reps";
  const label = largestUnweighedQuantity ? `${largestUnweighedQuantity} ${unit} · weight unrecorded` : "—";
  return { value: null, label, volume: null };
}

function bestSetMetric(measurement, recordedSets) {
  const sets = recordedSets.filter(isCompleted);
  if (measurement === "completion") {
    const completed = sets.length;
    return { value: completed, label: `${completed} / ${recordedSets.length} rounds`, volume: completed };
  }
  if (measurement === "weight_reps" || measurement === "weight_distance") return bestLoadedSetMetric(measurement, sets);
  if (measurement === "assisted_reps") {
    const best = sets.map((set) => numeric(set.reps)).sort((a, b) => b - a)[0];
    const total = sets.reduce((sum, set) => sum + numeric(set.reps), 0);
    return { value: best, label: `${best} reps`, volume: total };
  }
  if (measurement === "reps") {
    const best = sets.map((set) => numeric(set.reps)).sort((a, b) => b - a)[0];
    const total = sets.reduce((sum, set) => sum + numeric(set.reps), 0);
    return { value: best, label: `${best} reps`, volume: total };
  }
  if (measurement === "duration" || measurement === "duration_calories") {
    const seconds = sets.reduce((sum, set) => sum + numeric(set.minutes) * 60 + numeric(set.seconds), 0);
    const calories = sets.reduce((sum, set) => sum + numeric(set.calories), 0);
    const label = `${formatDuration(seconds)}${measurement === "duration_calories" ? ` · ${calories} kcal` : ""}`;
    return { value: seconds / 60, label, volume: seconds };
  }
  if (measurement === "distance_time") {
    const distance = sets.reduce((sum, set) => sum + numeric(set.distance), 0);
    const seconds = sets.reduce((sum, set) => sum + numeric(set.minutes) * 60 + numeric(set.seconds), 0);
    const pace = distance > 0 && seconds > 0 ? seconds / distance : 0;
    return {
      value: distance,
      label: `${distance || 0} km${pace ? ` · ${formatPace(pace)}/km` : ""}`,
      volume: distance,
    };
  }
  const distance = sets.map((set) => numeric(set.distance)).sort((a, b) => b - a)[0];
  return { value: distance, label: `${distance || 0} km`, volume: distance };
}

function hasExerciseResults(exercise) {
  return (exercise?.sets || []).some((set) => {
    if (!isCompleted(set)) return false;
    if (exercise.measurement === "completion") return true;
    return ["reps", "distance", "minutes", "seconds"].some((key) => numeric(set[key]) > 0);
  });
}

export function progressExerciseOptions(exercises, workoutLogs, preferredId) {
  const byId = new Map(exercises.map(exercise => {
    const id = exercise.recordingId || exercise.id;
    return [id, { ...exercise, id, sessions: 0, latestDate: "" }];
  }));
  for (const log of Object.values(workoutLogs)) {
    for (const [slotId, entry] of Object.entries(log.exercises || {})) {
      if (!hasExerciseResults(entry)) continue;
      const id = entry.variantId || slotId;
      const option = byId.get(id) || { id, name: entry.variantName || entry.name || id, sessions: 0, latestDate: "" };
      option.sessions++;
      if (log.date > option.latestDate) option.latestDate = log.date;
      byId.set(id, option);
    }
  }
  const choices = [...byId.values()];
  const logged = choices.filter((exercise) => exercise.sessions)
    .sort((a, b) => b.latestDate.localeCompare(a.latestDate) || a.name.localeCompare(b.name));
  const unlogged = choices.filter((exercise) => !exercise.sessions)
    .sort((a, b) => a.name.localeCompare(b.name));
  const selectedId = choices.some((exercise) => exercise.id === preferredId)
    ? preferredId
    : (logged[0] || unlogged[0])?.id || "";
  return { logged, unlogged, selectedId };
}

export function summarizeExercise(workoutLogs, exerciseId) {
  const allEntries = Object.values(workoutLogs)
    .flatMap(log => Object.entries(log.exercises || {})
      .filter(([slotId, entry]) => hasExerciseResults(entry) && (entry.variantId || slotId) === exerciseId)
      .map(([, entry]) => ({
        date: log.date,
        measurement: entry.measurement,
        paired: entry.measurement === "weight_reps" && (log.planId || "form-flow") === "form-flow" && usesTwoDumbbells(exerciseId),
        ...bestSetMetric(entry.measurement, entry.sets),
      })))
    .sort((a, b) => a.date.localeCompare(b.date));
  if (!allEntries.length) {
    return { sessions: 0, latest: "—", best: "—", volume: "—", metric: null, points: [] };
  }
  const latestMeasurement = allEntries.at(-1).measurement;
  const entries = allEntries.filter((entry) => entry.measurement === latestMeasurement);
  const measuredEntries = entries.filter((entry) => entry.value !== null);
  const best = [...measuredEntries].sort((a, b) => b.value - a.value)[0];
  const recordedVolume = measuredEntries.reduce((sum, entry) => sum + entry.volume, 0);
  const totalVolume = measuredEntries.reduce((sum, entry) => sum + entry.volume * (entry.paired ? 2 : 1), 0);
  const formatWork = value => Number.isInteger(value) ? value.toLocaleString() : value.toFixed(1);
  const metric = exerciseTrendMetric(latestMeasurement);
  if (measuredEntries.some(entry => entry.paired)) {
    const perLeg = ["controlled-step-down-two-db", "bulgarian-split-squat-two-db"].includes(exerciseId);
    metric.totalLabel = perLeg ? "Both dumbbells per leg (kg × reps)" : "Both dumbbells (kg × reps)";
    metric.note = `Work as entered is ${formatWork(recordedVolume)} kg × reps. Combined work counts both dumbbells once per logged rep. Best set and estimated max use kg per dumbbell. ${metric.note}`;
  }
  return {
    sessions: allEntries.length,
    latest: entries.at(-1).label,
    best: best?.label || "—",
    volume: !best ? "—" : formatWork(totalVolume),
    metric,
    points: measuredEntries.map((entry) => ({ date: entry.date, value: entry.value, label: entry.label })),
  };
}

function exerciseTrendMetric(measurement) {
  const metrics = {
    completion: { title: "Completed rounds", unit: "rounds", totalLabel: "Total rounds" },
    weight_reps: {
      title: "Estimated max", unit: "kg", totalLabel: "Total work (kg × reps)",
      emptyHint: "Record weight and reps together to see your estimated max.",
      note: "Estimated from load × (1 + reps ÷ 30), not a tested maximum. Compare sets with similar technique and effort.",
    },
    weight_distance: {
      title: "Best set work", unit: "kg × m", totalLabel: "Total work (kg × m)",
      emptyHint: "Record weight and distance together to see set work.",
    },
    assisted_reps: {
      title: "Most reps in one set", unit: "reps", totalLabel: "Total reps",
      note: "This reps-only trend does not account for changes in assistance.",
    },
    reps: { title: "Most reps in one set", unit: "reps", totalLabel: "Total reps" },
    duration: { title: "Recorded time", unit: "min", totalLabel: "Total time (sec)" },
    duration_calories: { title: "Recorded time", unit: "min", totalLabel: "Total time (sec)" },
    distance_time: { title: "Recorded distance", unit: "km", totalLabel: "Total distance (km)" },
    distance: { title: "Best distance", unit: "km", totalLabel: "Sum of best distances (km)" },
  };
  return metrics[measurement] || metrics.distance;
}

export function formatDuration(totalSeconds) {
  const seconds = Math.max(0, Math.round(numeric(totalSeconds)));
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return minutes ? `${minutes}:${String(remainder).padStart(2, "0")}` : `${remainder} sec`;
}

export function formatPace(secondsPerKm) {
  const seconds = Math.max(0, Math.round(numeric(secondsPerKm)));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

// Keep the original exercise slots editable when revisiting a pre-change workout.
export function exercisesForSavedWorkout(exercises, log, planId = "form-flow") {
  const saved = log?.exercises;
  if (planId !== "form-flow") return exercises;
  if (saved?.[dumbbellPullover.id] && !saved[ezBarPullover.id]) {
    return exercises.map(exercise => exercise.id === ezBarPullover.id ? dumbbellPullover : exercise);
  }
  if (!saved?.["reverse-crunch"] && !saved?.[heelSlide.id]) return exercises;
  return exercises.flatMap(exercise => {
    if (exercise.id !== birdDog.id) return [exercise];
    const core = [];
    const crunch = saved["reverse-crunch"];
    if (crunch) {
      core.push(lift("reverse-crunch", crunch.name || "Reverse crunch",
        "Previously logged exercise · retained from this workout", crunch.sets?.length || 3, 75, crunch.measurement || "reps"));
    }
    if (saved[heelSlide.id]) core.push(heelSlide);
    if (saved[birdDog.id]) core.push(exercise);
    return core;
  });
}
