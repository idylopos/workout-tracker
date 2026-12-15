import test from "node:test";
import assert from "node:assert/strict";
import {
  APP_VERSION,
  EXERCISE_GUIDANCE,
  EXERCISE_ALTERNATIVES,
  LONG_RUN_PHASES,
  LONG_RUNS,
  MEASUREMENT_TYPES,
  WEEK_PLAN,
  countQualifiedLongRuns,
  createDefaultState,
  dateToDayKey,
  dayForBlock,
  evaluateLongRunProgress,
  findPreviousExerciseLog,
  findPreviousSession,
  findOutstandingRecoveryLogs,
  getDailyCheckInItems,
  getAllExercises,
  longRunTargetDistance,
  normalizeResponseRating,
  normalizeState,
  preparePreviousSets,
  shouldAutoOpenDailyCheckIn,
  shouldCollapseExerciseByDefault,
  shouldShowRestTimer,
  summarizeCardioRange,
  summarizeExercise,
  summarizeProgressOverview,
  summarizeWeeklySleep,
  validateBackup,
  workoutRecordKind,
} from "../lib.js";

test("shows the rest timer outside Today only while active or finished", () => {
  assert.equal(shouldShowRestTimer("today", false, false), true);
  assert.equal(shouldShowRestTimer("progress", false, false), false);
  assert.equal(shouldShowRestTimer("progress", true, false), true);
  assert.equal(shouldShowRestTimer("data", false, true), true);
});

test("collapses only untouched optional exercises on compact screens", () => {
  const optional = { optional: true };
  const required = { optional: false };
  assert.equal(shouldCollapseExerciseByDefault(optional, null, true), true);
  assert.equal(shouldCollapseExerciseByDefault(optional, { sets: [] }, true), false);
  assert.equal(shouldCollapseExerciseByDefault(required, null, true), false);
  assert.equal(shouldCollapseExerciseByDefault(optional, null, false), false);
});

test("Use Last fills today's sets from the final logged set and clears completion and effort", () => {
  const copied = preparePreviousSets(
    [
      { weight: 45, reps: 10, rir: 2, completed: true },
      { weight: 50, reps: 8, rir: 1, completed: true },
    ],
    3,
    "weight_reps",
  );

  assert.deepEqual(copied, [
    { weight: 50, reps: 8, completed: false },
    { weight: 50, reps: 8, completed: false },
    { weight: 50, reps: 8, completed: false },
  ]);
});

test("Use Last ignores empty planned rows after the final logged set", () => {
  const copied = preparePreviousSets(
    [
      { weight: 27, reps: 12, completed: true },
      { weight: 29, reps: 12, completed: true },
      { weight: "", reps: "", completed: false },
    ],
    3,
    "weight_reps",
  );

  assert.deepEqual(copied, [
    { weight: 29, reps: 12, completed: false },
    { weight: 29, reps: 12, completed: false },
    { weight: 29, reps: 12, completed: false },
  ]);
});

test("Use Last trims extra historical sets without marking today's sets done", () => {
  const copied = preparePreviousSets(
    [{ completed: true }, { completed: true }, { completed: true }],
    2,
    "completion",
  );
  assert.deepEqual(copied, [{ completed: false }, { completed: false }]);
});

test("maps local dates to the correct training day", () => {
  assert.equal(dateToDayKey("2026-07-27"), "monday");
  assert.equal(dateToDayKey("2026-08-02"), "sunday");
});

test("normalizes a partial persisted state", () => {
  const state = normalizeState({ settings: { block: 2 }, bodyLogs: [] });
  assert.equal(state.version, APP_VERSION);
  assert.equal(state.settings.block, 2);
  assert.equal(state.settings.pullupStep, 1);
  assert.deepEqual(state.workoutLogs, {});
  assert.deepEqual(state.workoutDrafts, {});
  assert.deepEqual(state.sleepLogs, []);
  assert.deepEqual(state.dailySleepLogs, []);
  assert.deepEqual(state.dailyCheckIns, {});
  assert.equal(state.settings.builtInPlanRevision, 3);
});

test("finds only recent workouts that still need a following-morning review", () => {
  const logs = {
    "2026-08-23": {
      date: "2026-08-23",
      dayKey: "sunday",
      exercises: { run: { measurement: "distance", sets: [{ completed: true, distance: 5 }] } },
      response: { painNext: 1 },
    },
    "2026-08-24": {
      date: "2026-08-24",
      dayKey: "monday",
      exercises: { squat: { measurement: "weight_reps", sets: [{ completed: true, weight: 50, reps: 8 }] } },
      response: { painDuring: 0, painNext: "" },
    },
    "2026-08-25": {
      date: "2026-08-25",
      dayKey: "tuesday",
      exercises: { press: { measurement: "weight_reps", sets: [{ completed: true, weight: 20, reps: 10 }] } },
      response: {},
    },
  };

  assert.deepEqual(findOutstandingRecoveryLogs(logs, "2026-08-25"), [
    { key: "2026-08-24", date: "2026-08-24", dayKey: "monday" },
  ]);
});

test("finds multiple outstanding reviews across a month boundary in newest-first order", () => {
  const logs = {
    "2026-08-30": {
      date: "2026-08-30",
      exercises: { run: { measurement: "distance", sets: [{ completed: true, distance: 5 }] } },
      response: {},
    },
    "2026-08-31": {
      date: "2026-08-31",
      exercises: { squat: { measurement: "weight_reps", sets: [{ completed: true, weight: 50, reps: 8 }] } },
      response: { painNext: "" },
    },
  };

  assert.deepEqual(findOutstandingRecoveryLogs(logs, "2026-09-01"), [
    { key: "2026-08-31", date: "2026-08-31", dayKey: "monday" },
    { key: "2026-08-30", date: "2026-08-30", dayKey: "sunday" },
  ]);
});

test("daily check-in due items do not duplicate saved or explicitly unknown answers", () => {
  const logs = {
    "2026-08-30": {
      date: "2026-08-30",
      exercises: { run: { measurement: "distance", sets: [{ completed: true, distance: 5 }] } },
      response: {},
    },
    "2026-08-31": {
      date: "2026-08-31",
      exercises: { squat: { measurement: "weight_reps", sets: [{ completed: true, weight: 50, reps: 8 }] } },
      response: { painNext: 1 },
    },
  };

  assert.deepEqual(
    getDailyCheckInItems(
      logs,
      [{ date: "2026-09-01", hours: 7.5 }],
      { "2026-09-01": { status: "open", recoveryUnknown: ["2026-08-30"] } },
      "2026-09-01",
    ),
    [],
  );
});

test("daily check-in automatic prompts reset on a new local calendar date", () => {
  const items = [{ type: "sleep", date: "2026-09-01" }];
  assert.equal(shouldAutoOpenDailyCheckIn("", "2026-09-01", items), true);
  assert.equal(shouldAutoOpenDailyCheckIn("2026-09-01", "2026-09-01", items), false);
  assert.equal(shouldAutoOpenDailyCheckIn("2026-08-31", "2026-09-01", items), true);
  assert.equal(shouldAutoOpenDailyCheckIn("2026-08-31", "2026-09-01", items, "deferred"), false);
  assert.equal(shouldAutoOpenDailyCheckIn("2026-08-31", "2026-09-01", []), false);
});

test("derives weekly sleep averages from nightly check-ins without rewriting legacy weeks", () => {
  const summaries = summarizeWeeklySleep(
    [
      { week: "2026-08-10", hours: 7 },
      { week: "2026-08-17", hours: 6.5 },
    ],
    [
      { date: "2026-08-18", hours: 7 },
      { date: "2026-08-19", hours: 8 },
    ],
  );

  assert.deepEqual(summaries, [
    { week: "2026-08-10", hours: 7, nights: 7, source: "weekly" },
    { week: "2026-08-17", hours: 7.5, nights: 2, source: "daily" },
  ]);
});

test("validates optional daily sleep and check-in records in backups", () => {
  const backup = createDefaultState();
  backup.dailySleepLogs.push({ date: "2026-08-25", hours: 7.5 });
  backup.dailyCheckIns["2026-08-25"] = {
    status: "completed",
    recoveryUnknown: ["2026-08-24"],
  };
  assert.equal(validateBackup(backup).valid, true);

  backup.dailySleepLogs[0].hours = 25;
  assert.equal(validateBackup(backup).valid, false);
});

test("migrates the old built-in suitcase carry default without changing other measurement preferences", () => {
  const state = normalizeState({
    settings: { builtInPlanRevision: 1 },
    exerciseConfigs: { "suitcase-carry": "weight_reps", "box-squat": "reps" },
    workoutLogs: {
      "2026-08-21": {
        date: "2026-08-21",
        exercises: {
          "suitcase-carry": {
            measurement: "weight_reps",
            sets: [{ completed: true, weight: 20, reps: 30, rir: 2 }],
          },
        },
      },
    },
  });
  assert.equal(state.exerciseConfigs["suitcase-carry"], undefined);
  assert.equal(state.exerciseConfigs["box-squat"], "reps");
  assert.deepEqual(state.workoutLogs["2026-08-21"].exercises["suitcase-carry"], {
    measurement: "weight_distance",
    sets: [{ completed: true, weight: 20, distance: 30, rir: 2 }],
  });
});

test("keeps pull-up progression within the supported roadmap", () => {
  assert.equal(normalizeState({ settings: { pullupStep: 4 } }).settings.pullupStep, 4);
  assert.equal(normalizeState({ settings: { pullupStep: 99 } }).settings.pullupStep, 6);
  assert.equal(normalizeState({ settings: { pullupStep: -2 } }).settings.pullupStep, 1);
});

test("keeps long-run progression within the supported settings range", () => {
  assert.equal(normalizeState({ settings: { longRunWeek: 7 } }).settings.longRunWeek, 7);
  assert.equal(normalizeState({ settings: { longRunWeek: 99 } }).settings.longRunWeek, 52);
  assert.equal(normalizeState({ settings: { longRunWeek: -2 } }).settings.longRunWeek, 1);
  assert.deepEqual(LONG_RUN_PHASES.map((phase) => [phase.start, phase.end]), [
    [1, 4],
    [5, 8],
    [9, 12],
    [13, 18],
  ]);
  assert.equal(LONG_RUNS.length, 18);
  assert.equal(LONG_RUNS[16], "10.0 km repeat");
});

test("evaluates long-run readiness from target, RPE, and next-morning response", () => {
  assert.equal(longRunTargetDistance("6–7 km recovery"), 6);
  const ready = evaluateLongRunProgress(
    {
      exercises: {
        "long-run": {
          measurement: "distance_time",
          progressionStage: 5,
          sets: [{ completed: true, distance: 5.6, minutes: 42, rpe: 4 }],
        },
      },
      response: { scaleVersion: 2, painNext: 1 },
    },
    "5.6 km",
  );
  assert.equal(ready.status, "ready");

  const pending = evaluateLongRunProgress(
    {
      exercises: {
        "long-run": {
          measurement: "distance_time",
          sets: [{ completed: true, distance: 5.6, minutes: 42, rpe: 3 }],
        },
      },
      response: { scaleVersion: 2, painNext: "" },
    },
    "5.6 km",
  );
  assert.equal(pending.status, "pending");

  const repeat = evaluateLongRunProgress(
    {
      exercises: {
        "long-run": {
          measurement: "distance_time",
          sets: [{ completed: true, distance: 5.6, minutes: 42, rpe: 6 }],
        },
      },
      response: { scaleVersion: 2, painNext: 0 },
    },
    "5.6 km",
  );
  assert.equal(repeat.status, "repeat");
});

test("long-run effort may use a conversational answer, but never overrides a hard effort", () => {
  const evaluate = (rpe, conversational) => evaluateLongRunProgress({
    exercises: {
      "long-run": { sets: [{ completed: true, distance: 10, rpe }], coaching: { conversational } },
    },
    response: { readiness: "yes" },
  }, "10 km");

  for (const missing of [null, undefined, "", " ", "invalid"]) {
    assert.equal(evaluate(missing, "unknown").status, "pending");
    assert.equal(evaluate(missing).status, "pending");
    assert.equal(evaluate(missing, "yes").status, "ready");
    assert.equal(evaluate(missing, "yes").rpe, null);
    assert.equal(evaluate(missing, "no").status, "repeat");
  }
  assert.equal(evaluate(3, "no").status, "repeat");
  assert.equal(evaluate("4", "unknown").status, "ready");
  assert.equal(evaluate(5, "yes").status, "repeat");
});

test("long-run qualification checks effort across completed sets only", () => {
  const sets = [
    { completed: true, distance: 10, rpe: 3 },
    { completed: false, distance: 11, rpe: 7 },
  ];
  const log = { exercises: { "long-run": { sets } }, response: { readiness: "yes" } };
  assert.equal(evaluateLongRunProgress(log, "10 km").status, "ready");
  assert.equal(evaluateLongRunProgress(log, "11 km").status, "repeat");
  sets[1] = { completed: true, distance: 1, rpe: 6 };
  assert.equal(evaluateLongRunProgress(log, "10 km").status, "repeat");
  sets[1].rpe = null;
  assert.equal(evaluateLongRunProgress(log, "10 km").status, "pending");
});

test("rising symptoms prevent long-run advancement and 10 km qualification despite normal next-day recovery", () => {
  const run = { sets: [{ completed: true, distance: 10, rpe: 3 }] };
  const evaluate = (response) => {
    const log = { exercises: { "long-run": run }, response: { readiness: "yes", scaleVersion: 2, ...response } };
    const result = evaluateLongRunProgress(log, "10 km");
    assert.equal(countQualifiedLongRuns({ log }), result.status === "ready" ? 1 : 0);
    return result;
  };
  assert.equal(evaluate({ painDuring: 1, painLater: 1 }).status, "ready");
  assert.equal(evaluate({ painDuring: 2 }).status, "repeat");
  assert.equal(evaluate({ painLater: 2 }).status, "repeat");
  assert.equal(evaluate({ painLater: 4, scaleVersion: 1 }).status, "repeat");
  assert.equal(evaluate({ painDuring: 3 }).status, "pending");
  assert.match(evaluate({ painLater: 4 }).reason, /assessment/i);
  assert.equal(evaluate({ painNext: 2 }).status, "repeat");
});

test("requires two separately qualified 10 km runs before Block 2", () => {
  const qualified = (date) => ({
    date,
    exercises: {
      "long-run": {
        measurement: "distance_time",
        sets: [{ completed: true, distance: 10, minutes: 72, rpe: 4 }],
      },
    },
    response: { scaleVersion: 2, painNext: 1 },
  });
  const logs = { first: qualified("2026-08-01"), second: qualified("2026-08-15") };
  assert.equal(countQualifiedLongRuns(logs, 10, "long-run", "2026-08-15"), 1);
  assert.equal(countQualifiedLongRuns(logs, 10, "long-run", "2026-08-16"), 2);
  logs.second.response.readinessCheckedOn = "2026-08-15";
  assert.equal(countQualifiedLongRuns(logs, 10, "long-run", "2026-08-16"), 1);
});

test("maps legacy 0–10 pain logs to the descriptive five-level scale", () => {
  assert.equal(normalizeResponseRating(0), 0);
  assert.equal(normalizeResponseRating(3), 1);
  assert.equal(normalizeResponseRating(5), 2);
  assert.equal(normalizeResponseRating(7), 3);
  assert.equal(normalizeResponseRating(10), 4);
  assert.equal(normalizeResponseRating(3, 2), 3);
  assert.equal(normalizeResponseRating("", 2), "");
});

test("validates backup shape before restore", () => {
  const valid = validateBackup(createDefaultState());
  assert.equal(valid.valid, true);

  const invalid = validateBackup({ version: APP_VERSION, workoutLogs: [] });
  assert.equal(invalid.valid, false);

  const malformedWorkout = createDefaultState();
  malformedWorkout.workoutLogs["not-a-date"] = { exercises: {} };
  assert.equal(validateBackup(malformedWorkout).valid, false);

  const malformedActivity = createDefaultState();
  malformedActivity.savedActivities = [{ id: "bad", name: "", type: "flying", measurement: "duration" }];
  assert.equal(validateBackup(malformedActivity).valid, false);

  const malformedDraft = createDefaultState();
  malformedDraft.workoutDrafts.today = { date: "not-a-date", exercises: {} };
  assert.equal(validateBackup(malformedDraft).valid, false);

  const legacyWithoutDrafts = createDefaultState();
  delete legacyWithoutDrafts.workoutDrafts;
  assert.equal(validateBackup(legacyWithoutDrafts).valid, true);

  const progressionBackup = createDefaultState();
  progressionBackup.workoutLogs["2026-08-01"] = {
    date: "2026-08-01",
    dayKey: "saturday",
    planId: "form-flow",
    exercises: {
      "long-run": {
        measurement: "distance_time",
        progressionStage: 5,
        sets: [{ completed: true, distance: 5.6, minutes: 42, seconds: 0, rpe: 3 }],
      },
      "pull-up-progression": {
        measurement: "assisted_reps",
        progressionStep: 2,
        progressionPerformanceQualified: true,
        progressionRecoveryQualified: true,
        progressionQualified: true,
        sets: [{ completed: true, assistance: 20, reps: 8, rir: 1 }],
      },
    },
    response: { scaleVersion: 2, painNext: 0 },
  };
  assert.equal(validateBackup(progressionBackup).valid, true);
});

test("keeps encrypted workout drafts during state normalization", () => {
  const draft = {
    date: "2026-07-31",
    dayKey: "friday",
    planId: "form-flow",
    exercises: {
      press: { measurement: "weight_reps", sets: [{ completed: false, weight: 20, reps: 8 }] },
    },
  };
  const state = normalizeState({ workoutDrafts: { "2026-07-31": draft } });
  assert.deepEqual(state.workoutDrafts["2026-07-31"], draft);
});

test("the speed block replaces optional bike intervals, keeps prior rides editable and eases Legs B", () => {
  const plan = { id: "form-flow", days: WEEK_PLAN };
  const base = dayForBlock(plan, "monday", 1);
  const speed = dayForBlock(plan, "monday", 2);
  const ride = (day) => day.exercises.find((exercise) => exercise.id === "bicycle-hiit");
  assert.equal(ride(base).optional, true);
  assert.equal(ride(speed), undefined);
  assert.equal(speed.focus, "Legs A");
  assert.equal(speed.exercises.find((exercise) => exercise.id === "squat-jump").optional, true);
  assert.match(base.warmup.join(" "), /Squat-jump practice .*after 2 symptom-stable weeks/);
  const previous = { exercises: { "bicycle-hiit": { sets: [{ minutes: 36 }] } } };
  assert.equal(ride(dayForBlock(plan, "monday", 2, previous)), ride(base));
  assert.equal(dayForBlock({ ...plan, id: "custom" }, "monday", 2), base);
  for (const block of [1, 2]) {
    const { exercises } = dayForBlock(plan, "thursday", block);
    const swing = exercises.find((exercise) => exercise.id === "kettlebell-swing");
    assert.equal(swing.sets, 2);
    assert.match(swing.prescription, /2 × 8–10/);
    assert.equal(Boolean(swing.optional), block === 2);
    assert.equal(exercises.find((exercise) => exercise.id === "barbell-hip-thrust").sets, block === 2 ? 2 : 3);
  }
  assert.equal(dayForBlock(plan, "sunday", 2).exercises.length, 0);
});

test("counts the starting pull-up step on both days and keeps Friday core work low-fatigue", () => {
  const tuesday = WEEK_PLAN.tuesday.exercises;
  const wednesday = WEEK_PLAN.wednesday.exercises;
  const friday = WEEK_PLAN.friday.exercises;
  const saturday = WEEK_PLAN.saturday.exercises;
  assert.equal(tuesday.find((exercise) => exercise.id === "cable-lateral-raise").sets, 3);
  assert.equal(tuesday.find((exercise) => exercise.id === "cable-chest-fly").sets, 2);
  assert.equal(tuesday.find((exercise) => exercise.id === "kneeling-cable-crunch").sets, 3);
  assert.equal(wednesday.find((exercise) => exercise.id === "face-pull").sets, 3);
  assert.equal(wednesday[4].id, "pallof-press");
  assert.equal(wednesday[4].sets, 2);
  assert.equal(wednesday[4].measurement, "weight_reps");
  assert.equal(friday.find((exercise) => exercise.id === "cable-scaption").sets, 3);
  assert.equal(friday.find((exercise) => exercise.id === "cable-chest-fly").sets, 2);
  assert.equal(friday.find((exercise) => exercise.id === "bird-dog").sets, 2);
  assert.equal(friday.some((exercise) => exercise.id === "reverse-crunch"), false);
  assert.equal(friday.find((exercise) => exercise.id === "suitcase-carry").sets, 2);
  assert.equal(friday.find((exercise) => exercise.id === "suitcase-carry").measurement, "weight_distance");
  assert.equal(MEASUREMENT_TYPES.weight_distance.label, "Weight + distance");
  assert.equal(friday.some((exercise) => exercise.id === "push-up-plus"), false);
  assert.equal(friday.some((exercise) => exercise.id === "mobility-b"), false);
  assert.equal(friday.filter((exercise) => exercise.id.startsWith("mobility-b-")).length, 3);
  assert.ok(["pull-up-progression", "one-arm-cable-row", "ez-bar-pullover"].every((id) => !saturday.find((exercise) => exercise.id === id).optional));
  assert.ok(["face-pull", "cable-curl"].every((id) => saturday.find((exercise) => exercise.id === id).optional));

  const fractionalChestSets =
    tuesday.find((exercise) => exercise.id === "neutral-db-bench").sets +
    tuesday.find((exercise) => exercise.id === "cable-chest-fly").sets +
    tuesday.find((exercise) => exercise.id === "half-kneeling-landmine-press").sets * 0.5 +
    friday.find((exercise) => exercise.id === "neutral-incline-db-press").sets +
    friday.find((exercise) => exercise.id === "cable-chest-fly").sets +
    friday.find((exercise) => exercise.id === "one-arm-landmine-press").sets * 0.5;
  const directBackSets =
    wednesday.find((exercise) => exercise.id === "pull-up-progression").sets +
    wednesday.find((exercise) => exercise.id === "chest-supported-row").sets +
    saturday.find((exercise) => exercise.id === "pull-up-progression").sets +
    saturday.find((exercise) => exercise.id === "one-arm-cable-row").sets +
    saturday.find((exercise) => exercise.id === "ez-bar-pullover").sets;
  assert.equal(fractionalChestSets, 12.5);
  assert.equal(directBackSets, 13);
  assert.equal(
    tuesday.find((exercise) => exercise.id === "kneeling-cable-crunch").sets +
      friday.find((exercise) => exercise.id === "bird-dog").sets,
    5,
  );
});

test("keeps World's Greatest Stretch preparation and Mobility A low-volume", () => {
  const mondayWarmup = WEEK_PLAN.monday.warmup;
  const wednesday = WEEK_PLAN.wednesday.exercises;
  const mobilityA = wednesday.filter((exercise) => exercise.id.startsWith("mobility-a-"));
  for (const warmup of [mondayWarmup, WEEK_PLAN.thursday.warmup]) {
    assert.match(warmup.join(" "), /World\u0027s Greatest Stretch · 1 × 4\/side/);
    assert.match(warmup.join(" "), /rotate chest toward lead leg/);
    assert.doesNotMatch(warmup.join(" "), /Lunge twist/);
  }
  assert.equal(mobilityA.length, 5);
  assert.ok(mobilityA.every((exercise) => exercise.sets === 1 && exercise.measurement === "completion"));
  assert.equal(wednesday.at(-1).id, "mobility-a-seated-good-morning");
});

test("provides a quick form guide for every built-in exercise", () => {
  const missing = getAllExercises(WEEK_PLAN)
    .map((exercise) => exercise.id)
    .filter((exerciseId) => !EXERCISE_GUIDANCE[exerciseId]);
  assert.deepEqual(missing, []);
  assert.match(EXERCISE_GUIDANCE["assisted-nordic"].option, /bridge hamstring walkouts/i);
  assert.match(EXERCISE_GUIDANCE["mobility-a-bridge-march"].watch, /stability drill, not a stretch/i);
  assert.match(EXERCISE_GUIDANCE["mobility-b-adductor"].setup, /not the adductor machine/i);
  assert.match(EXERCISE_GUIDANCE["cable-scaption"].option, /machine lateral raise/i);
  assert.match(EXERCISE_GUIDANCE["cable-scaption"].setup, /one-arm cable scaption raise/i);
  assert.match(EXERCISE_GUIDANCE["cable-scaption"].action, /side deltoid.*shoulder width/i);
  assert.match(EXERCISE_GUIDANCE["cable-chest-fly"].watch, /shoulder discomfort/i);
});

test("provides loggable assisted Nordic alternatives without changing the planned exercise", () => {
  const nordic = WEEK_PLAN.monday.exercises.find((exercise) => exercise.id === "assisted-nordic");
  const alternatives = EXERCISE_ALTERNATIVES[nordic.id];

  assert.equal(nordic.name, "Assisted Nordic hamstring");
  assert.equal(alternatives.length, 3);
  assert.deepEqual(
    alternatives.map((alternative) => alternative.id),
    ["seated-or-lying-leg-curl", "slider-or-ball-leg-curl", "bridge-hamstring-walkout"],
  );
  assert.equal(alternatives[0].measurement, "weight_reps");
  assert.ok(alternatives.every((alternative) => alternative.sets === 2));
});

test("finds the most recent earlier exercise log", () => {
  const logs = {
    "2026-07-01": {
      date: "2026-07-01",
      exercises: { squat: { measurement: "weight_reps", sets: [{ weight: 50, reps: 8 }] } },
    },
    "2026-07-08": {
      date: "2026-07-08",
      exercises: { squat: { measurement: "weight_reps", sets: [{ weight: 55, reps: 8 }] } },
    },
  };
  const previous = findPreviousExerciseLog(logs, "squat", "2026-07-10");
  assert.equal(previous.date, "2026-07-08");
  assert.equal(previous.sets[0].weight, 55);
});

test("finds previous logs for the selected exercise variation without mixing alternatives", () => {
  const logs = {
    "form-flow::2026-07-01": {
      date: "2026-07-01",
      planId: "form-flow",
      exercises: {
        "assisted-nordic": {
          name: "Assisted Nordic hamstring",
          measurement: "reps",
          sets: [{ reps: 4 }],
        },
      },
    },
    "form-flow::2026-07-08": {
      date: "2026-07-08",
      planId: "form-flow",
      exercises: {
        "assisted-nordic": {
          name: "Seated or lying leg curl",
          variantId: "seated-or-lying-leg-curl",
          variantName: "Seated or lying leg curl",
          measurement: "weight_reps",
          sets: [{ weight: 25, reps: 10 }],
        },
      },
    },
  };

  const nordic = findPreviousExerciseLog(
    logs,
    "assisted-nordic",
    "2026-07-15",
    "form-flow",
    {},
    "assisted-nordic",
  );
  const legCurl = findPreviousExerciseLog(
    logs,
    "assisted-nordic",
    "2026-07-15",
    "form-flow",
    {},
    "seated-or-lying-leg-curl",
  );

  assert.equal(nordic.date, "2026-07-01");
  assert.equal(legCurl.date, "2026-07-08");
  assert.equal(legCurl.sets[0].weight, 25);
});

test("finds the last exercise across skipped weeks and encrypted drafts", () => {
  const logs = {
    old: {
      date: "2026-06-01",
      exercises: { squat: { measurement: "weight_reps", sets: [{ weight: 50, reps: 8 }] } },
    },
    recentWithoutSquat: {
      date: "2026-07-20",
      exercises: { press: { measurement: "weight_reps", sets: [{ weight: 20, reps: 10 }] } },
    },
  };
  const drafts = {
    newerSquat: {
      date: "2026-07-06",
      exercises: { squat: { measurement: "weight_reps", sets: [{ weight: 57.5, reps: 6 }] } },
    },
  };

  const previous = findPreviousExerciseLog(logs, "squat", "2026-08-01", "form-flow", drafts);
  assert.equal(previous.date, "2026-07-06");
  assert.equal(previous.sets[0].weight, 57.5);
});

test("keeps previous exercise values separated by plan", () => {
  const logs = {
    default: {
      date: "2026-07-08",
      planId: "form-flow",
      exercises: { squat: { measurement: "weight_reps", sets: [{ weight: 55, reps: 8 }] } },
    },
    custom: {
      date: "2026-07-09",
      planId: "custom-plan",
      exercises: { squat: { measurement: "weight_reps", sets: [{ weight: 20, reps: 10 }] } },
    },
  };
  assert.equal(findPreviousExerciseLog(logs, "squat", "2026-07-10", "form-flow").sets[0].weight, 55);
  assert.equal(findPreviousExerciseLog(logs, "squat", "2026-07-10", "custom-plan").sets[0].weight, 20);
});

test("summarizes strength sessions and estimated best performance", () => {
  const logs = {
    first: {
      date: "2026-07-01",
      exercises: { press: { measurement: "weight_reps", sets: [{ completed: true, weight: 20, reps: 10 }] } },
    },
    second: {
      date: "2026-07-08",
      exercises: { press: { measurement: "weight_reps", sets: [{ completed: true, weight: 22, reps: 8 }] } },
    },
  };
  const summary = summarizeExercise(logs, "press");
  assert.equal(summary.sessions, 2);
  assert.equal(summary.latest, "22 kg × 8");
  assert.equal(summary.best, "22 kg × 8");
  assert.equal(summary.points.length, 2);
});

test("summarizes loaded carries as weight-distance work", () => {
  const summary = summarizeExercise(
    {
      session: {
        date: "2026-08-21",
        exercises: {
          "suitcase-carry": {
            measurement: "weight_distance",
            sets: [
              { completed: true, weight: 20, distance: 30 },
              { completed: true, weight: 22, distance: 25 },
            ],
          },
        },
      },
    },
    "suitcase-carry",
  );
  assert.equal(summary.latest, "20 kg × 30 m");
  assert.equal(summary.volume, "1,150");
});

test("summarizes check-off mobility rounds", () => {
  const summary = summarizeExercise(
    {
      session: {
        date: "2026-07-08",
        exercises: {
          calf: {
            measurement: "completion",
            sets: [{ completed: true }, { completed: false }],
          },
        },
      },
    },
    "calf",
  );
  assert.equal(summary.latest, "1 / 2 rounds");
  assert.equal(summary.volume, "1");
});

test("keeps valid reusable activities when normalizing saved state", () => {
  const state = normalizeState({
    savedActivities: [
      { id: "saved-incline-walk", name: "Incline walk", type: "walking", measurement: "duration" },
      { id: "saved-stepmill", name: "Stepmill", type: "custom", measurement: "duration_calories" },
      { id: "invalid", name: "", type: "custom", measurement: "duration" },
    ],
  });
  assert.deepEqual(state.savedActivities, [
    { id: "saved-incline-walk", name: "Incline walk", type: "walking", measurement: "duration" },
    { id: "saved-stepmill", name: "Stepmill", type: "custom", measurement: "duration_calories" },
  ]);
});

test("summarizes time, calories, and RPE for extra cardio", () => {
  assert.deepEqual(
    MEASUREMENT_TYPES.duration_calories.fields.map((field) => field.key),
    ["minutes", "seconds", "calories", "rpe"],
  );
  const summary = summarizeCardioRange(
    {
      friday: {
        date: "2026-08-28",
        exercises: {},
        extraActivities: [
          {
            id: "extra-stepmill",
            type: "custom",
            name: "Stepmill",
            measurement: "duration_calories",
            sets: [{ completed: true, minutes: 20, seconds: 30, calories: 185, rpe: 6 }],
          },
        ],
      },
    },
    "2026-08-25",
    "2026-09-01",
  );

  assert.equal(summary.seconds, 1230);
  assert.equal(summary.calories, 185);
  assert.equal(summary.sessions, 1);
  assert.equal(summary.extraSessions, 1);
  assert.equal(summary.averageRpe, 6);
});

test("summarizes a four-week training and recovery snapshot", () => {
  const summary = summarizeProgressOverview(
    {
      previous: { date: "2026-07-20", exercises: { squat: { sets: [{ completed: true }] } } },
      first: {
        date: "2026-08-10",
        exercises: { squat: { sets: [{ completed: true }] } },
        response: { scaleVersion: 2, painNext: 0 },
      },
      second: {
        date: "2026-08-24",
        exercises: { squat: { sets: [{ completed: true }] } },
        response: { scaleVersion: 2, painNext: 1 },
      },
      duplicateDate: { date: "2026-08-24", exercises: { press: { sets: [{ completed: true }] } } },
    },
    [
      { date: "2026-08-24", hours: 7 },
      { date: "2026-08-29", hours: 8 },
      { date: "2026-08-30", hours: 7.5 },
      { date: "2026-08-01", hours: 3 },
    ],
    "2026-08-30",
  );

  assert.equal(summary.workouts, 2);
  assert.equal(summary.previousWorkouts, 1);
  assert.equal(summary.workoutDelta, 1);
  assert.equal(summary.activeWeeks, 2);
  assert.equal(summary.averageSleep, 7.5);
  assert.equal(summary.sleepNights, 3);
  assert.equal(summary.latestResponse.label, "Mild");
  assert.equal(summary.insight.tone, "positive");
});

test("distinguishes untouched records and day notes from partial workouts", () => {
  const empty = {
    date: "2026-08-24", dayKey: "monday", warmup: [false],
    exercises: { squat: { sets: [{ completed: false, reps: "", weight: null, unit: "kg" }] } },
    response: { notes: " ", scaleVersion: 2, painDuring: "" },
  };
  const note = { ...empty, date: "2026-08-17", response: { notes: "Skipped today" } };
  const workout = { ...empty, date: "2026-08-10", exercises: { squat: { sets: [{ reps: 5 }] } } };
  assert.equal(workoutRecordKind(empty), "empty");
  assert.equal(workoutRecordKind(note), "note");
  assert.equal(workoutRecordKind({ ...empty, response: { painDuring: 0 } }), "note");
  assert.equal(workoutRecordKind(workout), "workout");
  assert.equal(workoutRecordKind({ ...empty, warmup: [false, true] }), "workout");
  assert.equal(workoutRecordKind({ ...empty, exercises: { press: { sets: [{ completed: true }] } } }), "workout");
  assert.equal(workoutRecordKind({ ...empty, extraActivities: [{ sets: [{ averageHeartRate: 120 }] }] }), "workout");
  const logs = { empty, note, workout };
  const overview = summarizeProgressOverview(logs, [], "2026-08-25");
  assert.equal(overview.workouts, 0);
  assert.equal(overview.activeWeeks, 0);
  assert.equal(overview.dueReviews, 0);
  assert.equal(findPreviousSession(logs, "monday", "2026-08-31"), workout);
});

test("prioritizes due recovery context in the progress snapshot", () => {
  const summary = summarizeProgressOverview(
    {
      recent: {
        date: "2026-08-29",
        exercises: { squat: { sets: [{ completed: true }] } },
      },
    },
    [
      { date: "2026-08-28", hours: 7.5 },
      { date: "2026-08-29", hours: 7.5 },
      { date: "2026-08-30", hours: 7.5 },
    ],
    "2026-08-30",
  );

  assert.equal(summary.dueReviews, 1);
  assert.equal(summary.insight.tone, "attention");
  assert.match(summary.insight.title, /review is due/);
});

test("accepts time-and-calorie extra activities in encrypted backup data", () => {
  const backup = createDefaultState();
  backup.workoutLogs["2026-08-28"] = {
    date: "2026-08-28",
    dayKey: "friday",
    exercises: {},
    extraActivities: [
      {
        id: "extra-stepmill",
        type: "custom",
        name: "Stepmill",
        measurement: "duration_calories",
        sets: [{ completed: true, minutes: 20, seconds: 0, calories: 180, rpe: 6 }],
      },
    ],
  };

  assert.equal(validateBackup(backup).valid, true);
});

test("combines planned and extra cardio in weekly totals", () => {
  const summary = summarizeCardioRange(
    {
      monday: {
        date: "2026-07-27",
        exercises: {
          bike: {
            measurement: "duration",
            sets: [{ completed: true, minutes: 20, seconds: 0, rpe: 7 }],
          },
        },
        extraActivities: [
          {
            id: "extra-incline-walk",
            type: "walking",
            name: "Incline walk",
            measurement: "distance_time",
            sets: [{ completed: true, distance: 2.5, minutes: 25, seconds: 0, rpe: 3 }],
          },
        ],
      },
      outside: {
        date: "2026-08-03",
        exercises: {
          bike: {
            measurement: "duration",
            sets: [{ completed: true, minutes: 60, rpe: 5 }],
          },
        },
      },
    },
    "2026-07-27",
    "2026-08-03",
    ["bike"],
  );
  assert.equal(summary.minutes, 45);
  assert.equal(summary.distance, 2.5);
  assert.equal(summary.sessions, 2);
  assert.equal(summary.extraSessions, 1);
  assert.equal(summary.averageRpe, 5);
});
