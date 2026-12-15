import { loadReviewContext, mountLoadPicker } from "./load-picker.js";
import { loadGuidance, recordingLabels } from "./load-guidance.js";
import { summarizeBodyMeasurements } from "./body-trends.js";
import { mountReviewUi } from "./review-ui.js";
import { reviewConfig } from "./review-config.js";
import { mountMobileInputUi } from "./mobile-input.js";
import {
  APP_VERSION,
  EXERCISE_ALTERNATIVES,
  EXERCISE_GUIDANCE,
  EXTRA_ACTIVITY_MEASUREMENTS,
  EXTRA_ACTIVITY_TYPES,
  LONG_RUN_PHASES,
  LONG_RUNS,
  MEASUREMENT_TYPES,
  OPTIONAL_RECOVERY_RULE,
  PULL_UP_STEPS,
  RESPONSE_SCALE,
  RUN_QUALITY_PROGRESSION,
  STRENGTH_PROGRESSION,
  STORAGE_KEY,
  WEEK_PLAN,
  addDays,
  bodyMeasurementPoints,
  bodyMeasurementValue,
  changeSetMeasurement,
  completedSetCount,
  createDefaultState,
  countQualifiedLongRuns,
  dateToDayKey,
  dayForBlock,
  equipmentChoices,
  evaluateLongRunProgress,
  exercisesForSavedWorkout,
  eveningCheckInItems,
  findExerciseHistory,
  findPreviousSession,
  formatDuration,
  getDailyCheckInItems,
  getAllExercises,
  hasSetContent,
  normalizeResponseRating,
  recoveryReadiness,
  normalizeState,
  matchingSessionExercises,
  measurementFields,
  mergeBodyMeasurement,
  optionalCardioFields,
  preparePreviousSets,
  progressExerciseOptions,
  shouldCollapseExerciseByDefault,
  shouldAutoOpenDailyCheckIn,
  shouldShowRestTimer,
  startOfWeek,
  summarizeCardioRange,
  summarizeCardioSet,
  summarizeExercise,
  summarizeProgressOverview,
  progressOverviewAction,
  progressDisclosureOpen,
  summarizeWeeklySleep,
  toIsoDate,
  validateBackup,
  workoutRecordKind,
} from "./lib.js";
import { recordedReserve, progressionAdvice, nextSessionTarget, isGuidedSessionQualified, guidedPerformanceQualified } from "./progression.js";
import {
  PBKDF2_ITERATIONS,
  VAULT_STORAGE_KEY,
  createVault,
  encryptState,
  unlockVault,
  unlockVaultWithKey,
} from "./crypto-vault.js";
import {
  UNLOCK_SESSION_DURATION_MS,
  clearRememberedUnlock,
  loadRememberedUnlock,
  saveRememberedUnlock,
} from "./unlock-session.js";

const DAY_KEYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
const UNLOCK_BLOCK_STORAGE_KEY = "formflow.unlock-blocked.v1";
const ACTIVITY_TYPE_LABELS = {
  walking: "Walking",
  cycling: "Cycling",
  elliptical: "Elliptical",
  swimming: "Swimming",
  running: "Running",
  hiit: "HIIT",
  custom: "Custom",
};
const numberFormatter = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });
const RUNNING_PHASES = {
  1: {
    number: "BLOCK 1",
    title: "Build to a comfortable 10 km",
    copy: "Complete two 10 km runs at RPE 4 or below with stable symptoms and normal recovery the next morning. If RPE is missing, confirm conversational effort.",
    points: [
      ["Tuesday", "30 min easy · RPE 2–4"],
      ["Thursday", "Morning easy run 25–35 min · evening Legs B"],
      ["Saturday", "Follow the 18-stage long-run progression"],
    ],
  },
  2: {
    number: "BLOCK 2",
    title: "Improve your comfortable 10 km",
    copy: "Start after two qualified 10 km runs. Keep most running easy. Alternate Thursday tempo and intervals in place of Monday HIIT.",
    points: [
      ["Tuesday", "30–40 min easy + 4 × 20-sec strides"],
      ["Thursday", "Start Tempo 3 × 6 min / Intervals 6 × 2 min · progress after 2 stable exposures"],
      ["Saturday", "8–10 km easy"],
    ],
  },
};
const BUILT_IN_PLAN = {
  id: "form-flow",
  name: "Form / Flow weekly plan",
  description: "Concurrent strength, running, cycling, swimming, and mobility.",
  days: WEEK_PLAN,
  longRuns: LONG_RUNS,
  longRunDay: "saturday",
};
let state = createDefaultState();
let selectedDate = toIsoDate();
let activeView = "today";
let resizeFrame = null;
let activePlan = BUILT_IN_PLAN;
let planCatalog = [];
let vaultKey = null;
let vaultSalt = null;
let vaultIterations = PBKDF2_ITERATIONS;
let storageMode = "local";
let saveQueue = Promise.resolve();
let workoutDirty = false;
let draftSaveTimer = null;
let finalSavePending = null;
let draftRevision = 0;
let longRunPreviewStage = null;
let longRunViewedPhase = null;
let unlockExpiresAt = null;
let unlockExpiryTimer = null;
let dailyCheckInAutoShownDate = "";
let dailyCheckInQueue = [];
let dailyCheckInIndex = 0;
let dailyCheckInAnswers = { sleep: null, recoveries: [] };
let coachingKey = null;
let coachingIndex = 0;
let coachingIds = [];
let coachingBusy = false;
let weeklyReviewUi = null;
const savedThisVisit = new Set();
const progressSelections = new Map();

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const escapeHtml = (value) =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");

const PROGRESSION_HIGHLIGHTS = [
  "2–3 RIR", "1–3 RIR", "at least 1 rep in reserve", "at least 1 RIR",
  "about 2 reps in reserve", "Stop earlier or reduce load", "do not chase failure",
  "End jumps and swings before speed or landing quality deteriorates",
  "every planned working set", "top of its rep range", "in two sessions",
  "add the smallest available load", "Do not add volume", "2 sets on the first two exposures",
  "off by default", "at least 7 hours", "two stable weeks", "only one optional item at a time",
  "Monday HIIT is optional in Block 1", "at least 6 hours after lifting", "take an easier week",
  "one-third to one-half", "keep runs easy", "pause progression",
  "two 10 km runs", "two qualified 10 km runs", "RPE 4 or below",
  "Comfortable or Mild following-morning response", "Keep most running easy",
  "3 × 5", "3 × 6–8", "3 × 8", "3 × 5–8", "1–3 unassisted singles",
  "2 × 5–8 assisted back-off reps", "3 clean unassisted singles", "both assisted back-off sets",
  "4 × 2 unassisted", "4 × 2", "0 assistance", "log 0 only for unassisted sets",
  "2 successful sessions", "2 qualified sessions", "2 qualified unassisted sessions",
  "stay assisted", "use assistance for doubles", "do not qualify for advancement",
  "3–5 clean reps", "five continuous, clean repetitions", "add total reps gradually",
];

function setProgressionGuidance(element, text, label = "") {
  // Build emphasis with text nodes so guidance can never become executable markup.
  const pattern = new RegExp(`(${[...PROGRESSION_HIGHLIGHTS]
    .sort((a, b) => b.length - a.length)
    .map((phrase) => phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|")})`, "gi");
  element.replaceChildren();
  element.classList.add("progression-copy");
  if (label) {
    const heading = document.createElement("span");
    heading.className = "guidance-label";
    heading.textContent = label;
    element.append(heading);
  }
  String(text).split(pattern).forEach((part, index) => {
    if (index % 2) {
      const emphasis = document.createElement("strong");
      emphasis.className = "guidance-emphasis";
      emphasis.textContent = part;
      element.append(emphasis);
    } else {
      element.append(document.createTextNode(part));
    }
  });
}

const els = {
  trainingDate: $("#training-date"),
  hero: $("#session-hero"),
  sessionDay: $("#session-day"),
  sessionEstimate: $("#session-estimate"),
  sessionFocus: $("#session-focus"),
  sessionNote: $("#session-note"),
  todayKicker: $("#today-kicker"),
  progressRing: $("#session-progress-ring"),
  progressValue: $("#session-progress-value"),
  setCount: $("#workout-set-count"),
  warmupList: $("#warmup-list"),
  warmupCount: $("#warmup-count"),
  exerciseList: $("#exercise-list"),
  extraActivitySection: $("#extra-activity-section"),
  extraActivityList: $("#extra-activity-list"),
  loadSession: $("#load-session-button"),
  longRunCallout: $("#long-run-callout"),
  phaseGuide: $("#phase-guide"),
  sessionNotes: $("#session-notes"),
  saveBar: $(".save-bar"),
  saveStatus: $("#save-status"),
  saveButton: $("#save-workout"),
  mobileSaveButton: $("#mobile-save-workout"),
  mobileSaveLabel: $("#mobile-save-label"),
  mobileSaveStatus: $("#mobile-save-status"),
  vaultSessionStatus: $("#vault-session-status"),
  toast: $("#toast"),
};

function persistState() {
  const snapshot = structuredClone(state);
  saveQueue = saveQueue
    .catch(() => undefined)
    .then(async () => {
      if (storageMode === "local") {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
        return true;
      }
      if (!vaultKey || !vaultSalt) return false;
      const vault = await encryptState(snapshot, vaultKey, vaultSalt, vaultIterations);
      localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(vault));
      localStorage.removeItem(STORAGE_KEY);
      return true;
    })
    .catch(() => {
      showToast(
        storageMode === "encrypted"
          ? "Could not save the encrypted vault. Export a backup and check browser storage."
          : "Could not save on this device. Export a backup and check browser storage.",
        "error",
      );
      return false;
    });
  return saveQueue;
}

function setSaveStatus(message, status = "default") {
  // Keep a storage warning visible until a retry actually succeeds.
  if (status === "saving" && els.saveBar.dataset.status === "error") return;
  els.saveStatus.textContent = message;
  els.saveBar.dataset.status = status;
  if (els.mobileSaveButton) {
    els.mobileSaveButton.dataset.status = status;
    const pending = els.saveBar.classList.contains("has-pending-work");
    els.mobileSaveStatus.textContent = status === "error" ? "Retry save"
      : status === "saving" ? "Saving…"
      : pending ? "Draft"
      : status === "saved" ? "Saved" : "No changes";
    // Persistence errors must leave a reachable retry action, even after an explicit save.
    if (status === "error") els.mobileSaveButton.disabled = Boolean(finalSavePending);
  }
}

function updateSaveAction(record, hasDraft) {
  const kind = workoutRecordKind(record);
  els.saveButton.textContent = kind === "note" ? "Save day note" : "Save workout";
  els.saveButton.disabled = Boolean(finalSavePending);
  els.saveBar.classList.toggle("has-pending-work", hasDraft && kind !== "empty");
  if (els.mobileSaveButton) {
    els.mobileSaveButton.disabled = Boolean(finalSavePending) || !hasDraft || kind === "empty";
    els.mobileSaveButton.setAttribute("aria-label", els.saveButton.textContent);
    els.mobileSaveLabel.textContent = kind === "note" ? "Save note" : "Save";
  }
}

function showToast(message, tone = "success") {
  els.toast.textContent = message;
  els.toast.dataset.tone = tone;
  els.toast.classList.add("is-visible");
  clearTimeout(showToast.timeout);
  showToast.timeout = setTimeout(() => els.toast.classList.remove("is-visible"), 3200);
}

function legacyState() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? normalizeState(JSON.parse(stored)) : createDefaultState();
  } catch {
    return createDefaultState();
  }
}

function updateVaultSessionStatus() {
  if (!els.vaultSessionStatus) return;
  if (storageMode === "local") {
    els.vaultSessionStatus.textContent = "Saved on this device · no passphrase";
    return;
  }
  if (!unlockExpiresAt) {
    els.vaultSessionStatus.textContent = "Unlocked for this page";
    return;
  }
  const time = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(
    new Date(unlockExpiresAt),
  );
  els.vaultSessionStatus.textContent = `Unlocked until ${time}`;
}

function scheduleUnlockExpiry(expiresAt = null) {
  clearTimeout(unlockExpiryTimer);
  unlockExpiryTimer = null;
  unlockExpiresAt = Number(expiresAt) > Date.now() ? Number(expiresAt) : null;
  updateVaultSessionStatus();
  if (storageMode !== "encrypted" || !unlockExpiresAt) return;
  unlockExpiryTimer = setTimeout(() => {
    void lockApp();
  }, Math.max(0, unlockExpiresAt - Date.now()));
}

async function configureRememberedUnlock(result, remember) {
  localStorage.removeItem(UNLOCK_BLOCK_STORAGE_KEY);
  if (!remember) {
    await clearRememberedUnlock();
    scheduleUnlockExpiry();
    return;
  }
  const expiresAt = await saveRememberedUnlock(
    result.key,
    result.vault,
    UNLOCK_SESSION_DURATION_MS,
  );
  scheduleUnlockExpiry(expiresAt);
}

async function restoreRememberedUnlock(vault) {
  const remembered = await loadRememberedUnlock(vault);
  if (!remembered) return null;
  try {
    const result = await unlockVaultWithKey(vault, remembered.key);
    scheduleUnlockExpiry(remembered.expiresAt);
    return result;
  } catch {
    await clearRememberedUnlock();
    scheduleUnlockExpiry();
    return null;
  }
}

function openVaultDialog(mode, storedVault = null, initialState = null) {
  const dialog = $("#privacy-dialog");
  const form = $("#privacy-form");
  const title = $("#privacy-dialog-title");
  const copy = $("#privacy-dialog-copy");
  const passphrase = $("#privacy-passphrase");
  const confirmWrap = $("#privacy-confirm-wrap");
  const confirmPassphrase = $("#privacy-confirm");
  const remember = $("#privacy-remember");
  const error = $("#privacy-error");
  const submit = $("#privacy-submit");
  const cancel = $("#privacy-cancel");
  const reset = $("#privacy-reset");
  const creating = mode === "create";

  title.textContent = creating ? "Protect with a passphrase" : "Unlock your records";
  copy.textContent = creating
    ? "This is optional. Your existing records will be encrypted before browser storage. Use at least 10 characters and keep the passphrase somewhere safe—it cannot be recovered."
    : "Enter your passphrase. It is never stored or uploaded. This browser can retain a non-exportable unlock key for up to two hours.";
  submit.textContent = creating ? "Enable passphrase" : "Unlock";
  confirmWrap.classList.toggle("is-hidden", !creating);
  confirmPassphrase.required = creating;
  cancel.classList.toggle("is-hidden", !creating);
  reset.classList.toggle("is-hidden", creating);
  passphrase.autocomplete = creating ? "new-password" : "current-password";
  error.textContent = "";
  form.reset();

  return new Promise((resolve) => {
    dialog.oncancel = (event) => {
      event.preventDefault();
      if (!creating) return;
      dialog.close();
      resolve({ kind: "cancel" });
    };
    form.onsubmit = async (event) => {
      event.preventDefault();
      const secret = passphrase.value;
      if (creating && secret.length < 10) {
        error.textContent = "Use at least 10 characters.";
        return;
      }
      if (creating && secret !== confirmPassphrase.value) {
        error.textContent = "The passphrases do not match.";
        return;
      }
      submit.disabled = true;
      error.textContent = creating ? "Creating encrypted vault…" : "Unlocking…";
      try {
        const result = creating
          ? await createVault(initialState, secret)
          : await unlockVault(storedVault, secret);
        passphrase.value = "";
        confirmPassphrase.value = "";
        dialog.close();
        resolve({ kind: "success", result, remember: remember.checked });
      } catch {
        error.textContent = creating
          ? "The encrypted vault could not be created in this browser."
          : "Incorrect passphrase or damaged encrypted data.";
      } finally {
        submit.disabled = false;
      }
    };
    reset.onclick = () => {
      const approved = window.confirm(
        "Erase the encrypted vault on this device? Without the passphrase, these records cannot be recovered.",
      );
      if (!approved) return;
      dialog.close();
      resolve({ kind: "erase" });
    };
    cancel.onclick = () => {
      dialog.close();
      resolve({ kind: "cancel" });
    };
    dialog.showModal();
    requestAnimationFrame(() => passphrase.focus());
  });
}

async function useUnlockedVault(result) {
  state = normalizeState(result.state);
  storageMode = "encrypted";
  vaultKey = result.key;
  vaultSalt = result.salt;
  vaultIterations = result.iterations;
  if (state.exerciseConfigs["assisted-nordic"] !== result.state.exerciseConfigs?.["assisted-nordic"]) {
    await persistState();
  }
}

async function initializeVault() {
  while (true) {
    const stored = localStorage.getItem(VAULT_STORAGE_KEY);
    if (stored) {
      storageMode = "encrypted";
      let parsed;
      try {
        parsed = JSON.parse(stored);
      } catch {
        parsed = null;
      }
      const remembered = localStorage.getItem(UNLOCK_BLOCK_STORAGE_KEY)
        ? null
        : await restoreRememberedUnlock(parsed);
      if (remembered) {
        await useUnlockedVault(remembered);
        return;
      }
      const access = await openVaultDialog("unlock", parsed);
      if (access.kind === "erase") {
        localStorage.removeItem(VAULT_STORAGE_KEY);
        localStorage.removeItem(STORAGE_KEY);
        localStorage.setItem(UNLOCK_BLOCK_STORAGE_KEY, "1");
        await clearRememberedUnlock();
        scheduleUnlockExpiry();
        continue;
      }
      await useUnlockedVault(access.result);
      await configureRememberedUnlock(access.result, access.remember);
      return;
    }

    state = legacyState();
    storageMode = "local";
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    localStorage.removeItem(UNLOCK_BLOCK_STORAGE_KEY);
    await clearRememberedUnlock();
    scheduleUnlockExpiry();
    return;
  }
}

function formatDate(dateString, options = { weekday: "short", month: "short", day: "numeric" }) {
  return new Intl.DateTimeFormat(undefined, options).format(new Date(`${dateString}T12:00:00`));
}

function normalizeExerciseGuidance(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const normalized = {};
  ["setup", "action", "watch", "option"].forEach((key) => {
    if (typeof value[key] === "string" && value[key].trim()) normalized[key] = value[key].trim().slice(0, 500);
  });
  return normalized.setup && normalized.action && normalized.watch ? normalized : undefined;
}

function normalizePlan(raw, expectedId) {
  if (!raw || typeof raw !== "object" || raw.schemaVersion !== 1) {
    throw new Error("This plan uses an unsupported format.");
  }
  const id = String(raw.id || expectedId || "");
  if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(id) || (expectedId && id !== expectedId)) {
    throw new Error("This plan has an invalid identifier.");
  }
  const days = {};
  DAY_KEYS.forEach((dayKey) => {
    const source = raw.days?.[dayKey];
    if (!source) {
      days[dayKey] = {
        label: dayKey[0].toUpperCase() + dayKey.slice(1),
        short: dayKey.slice(0, 3).toUpperCase(),
        focus: "Rest",
        kicker: "Recovery",
        estimate: "No training",
        tone: "rest",
        sequenceNote: "No planned training.",
        warmup: [],
        exercises: [],
      };
      return;
    }
    days[dayKey] = {
      label: String(source.label || dayKey[0].toUpperCase() + dayKey.slice(1)),
      short: String(source.short || dayKey.slice(0, 3).toUpperCase()).slice(0, 8),
      focus: String(source.focus || "Training"),
      kicker: String(source.kicker || "Workout"),
      estimate: String(source.estimate || ""),
      tone: ["lime", "blue", "orange", "pink", "purple", "teal", "rest"].includes(source.tone)
        ? source.tone
        : "lime",
      sequenceNote: String(source.sequenceNote || ""),
      warmup: Array.isArray(source.warmup) ? source.warmup.map(String).slice(0, 30) : [],
      exercises: Array.isArray(source.exercises)
        ? source.exercises.slice(0, 40).map((exercise, index) => ({
            id: String(exercise.id || `${dayKey}-${index + 1}`),
            name: String(exercise.name || `Exercise ${index + 1}`),
            prescription: String(exercise.prescription || ""),
            sets: Math.max(1, Math.min(20, Number(exercise.sets) || 1)),
            rest: Math.max(0, Math.min(900, Number(exercise.rest) || 0)),
            measurement: Object.hasOwn(MEASUREMENT_TYPES, exercise.measurement)
              ? exercise.measurement
              : "reps",
            category: String(exercise.category || "Training"),
            section: exercise.section ? String(exercise.section) : undefined,
            optional: Boolean(exercise.optional),
            guidance: normalizeExerciseGuidance(exercise.guidance),
          }))
        : [],
    };
  });
  return {
    id,
    name: String(raw.name || id),
    version: raw.version === undefined && raw.revision === undefined ? null : String(raw.version ?? raw.revision).slice(0, 80),
    description: String(raw.description || ""),
    days,
    longRuns: Array.isArray(raw.longRuns) ? raw.longRuns.map(String).slice(0, 52) : [],
    longRunDay: DAY_KEYS.includes(raw.longRunDay) ? raw.longRunDay : "saturday",
  };
}

async function discoverPlans() {
  try {
    const response = await fetch("./plans/index.json", { cache: "no-store" });
    if (!response.ok) return;
    const catalog = await response.json();
    planCatalog = Array.isArray(catalog.plans) ? catalog.plans : [];
  } catch {
    planCatalog = [];
  }
}

async function loadPlan(planId) {
  if (planId === BUILT_IN_PLAN.id) return BUILT_IN_PLAN;
  const entry = planCatalog.find((plan) => plan.id === planId);
  if (!entry) throw new Error("That workout plan is not available.");
  const response = await fetch(entry.path, { cache: "no-store" });
  if (!response.ok) throw new Error("The workout plan could not be loaded.");
  return normalizePlan(await response.json(), entry.id);
}

function renderPlanSelect() {
  const select = $("#plan-select");
  select.replaceChildren();
  [{ id: BUILT_IN_PLAN.id, name: BUILT_IN_PLAN.name }, ...planCatalog].forEach((plan) => {
    const option = document.createElement("option");
    option.value = plan.id;
    option.textContent = plan.name;
    option.selected = plan.id === activePlan.id;
    select.append(option);
  });
}

async function changePlan(planId, announce = true, preserveProgression = false) {
  try {
    activePlan = await loadPlan(planId);
    state.settings.activePlanId = activePlan.id;
    if (!preserveProgression) state.settings.longRunWeek = 1;
    longRunPreviewStage = null;
    longRunViewedPhase = null;
    await persistState();
    renderPlanSelect();
    renderLongRunOptions();
    renderToday();
    renderWeek();
    if (activeView === "progress") renderProgress();
    if (announce) showToast(`${activePlan.name} loaded.`);
  } catch (error) {
    renderPlanSelect();
    showToast(error.message || "That workout plan could not be loaded.", "error");
  }
}

function switchView(view) {
  if (view !== activeView && $("#daily-checkin-dialog").open) closeDailyCheckIn();
  activeView = view;
  document.body.dataset.activeView = view;
  $$(".view").forEach((section) => section.classList.toggle("is-active", section.id === `view-${view}`));
  $$("[data-nav]").forEach((button) => button.classList.toggle("is-active", button.dataset.nav === view));
  window.scrollTo({ top: 0, behavior: "smooth" });
  if (view === "week") renderWeek();
  if (view === "progress") renderProgress();
  if (view === "today") maybeOpenDailyCheckIn();
  syncTimerVisibility();
}

function currentLog() {
  const draft = state.workoutDrafts[workoutLogKey(selectedDate)];
  if (draft) return draft;
  return state.workoutLogs[workoutLogKey(selectedDate)] || null;
}

function workoutLogKey(date) {
  return activePlan.id === "form-flow" ? date : `${activePlan.id}::${date}`;
}

function exerciseConfigKey(exerciseId) {
  return activePlan.id === "form-flow" ? exerciseId : `${activePlan.id}::${exerciseId}`;
}

function activeWorkoutLogs() {
  return Object.fromEntries(
    Object.entries(state.workoutLogs).filter(([, log]) => (log.planId || "form-flow") === activePlan.id),
  );
}

function createActivityId(prefix = "extra") {
  const suffix = globalThis.crypto?.randomUUID
    ? globalThis.crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${suffix}`.toLowerCase();
}

function plannedCardioExerciseIds() {
  return [
    ...new Set(
      Object.values(activePlan.days)
        .flatMap((day) => day.exercises)
        .filter((exercise) => exercise.category === "Cardio")
        .map((exercise) => exercise.id),
    ),
  ];
}

function cardioSummaryForWeek(weekStart) {
  const start = toIsoDate(weekStart);
  const end = toIsoDate(addDays(weekStart, 7));
  return summarizeCardioRange(activeWorkoutLogs(), start, end, plannedCardioExerciseIds());
}

function formatCardioTime(seconds) {
  const minutes = Math.round(Number(seconds || 0) / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return remainder ? `${hours}h ${remainder}m` : `${hours}h`;
}

function formatCardioDistance(distance) {
  return `${numberFormatter.format(Number(distance || 0))} km`;
}

function currentLongRunStage() {
  const total = activePlan.longRuns?.length || 1;
  return Math.max(1, Math.min(total, Number(state.settings.longRunWeek) || 1));
}

function targetLongRun(stage = currentLongRunStage()) {
  const runs = activePlan.longRuns || [];
  return runs[Math.max(0, Math.min(runs.length - 1, Number(stage || 1) - 1))];
}

function longRunPhases() {
  const count = activePlan.longRuns?.length || 0;
  if (count === LONG_RUNS.length && activePlan.id === BUILT_IN_PLAN.id) return LONG_RUN_PHASES;
  const size = Math.max(1, Math.ceil(count / 4));
  return Array.from({ length: Math.ceil(count / size) }, (_, index) => ({
    id: index + 1,
    name: `Phase ${index + 1}`,
    start: index * size + 1,
    end: Math.min(count, (index + 1) * size),
  }));
}

function longRunPhaseForStage(stage) {
  const phases = longRunPhases();
  return phases.find((phase) => Number(stage) >= phase.start && Number(stage) <= phase.end) || phases[0];
}

function longRunExerciseId() {
  const day = activePlan.days[activePlan.longRunDay];
  return day?.exercises.find((exercise) => exercise.id === "long-run")?.id || "long-run";
}

function longRunLogForStage(stage) {
  const exerciseId = longRunExerciseId();
  return Object.values(activeWorkoutLogs())
    .filter((log) => Number(log.exercises?.[exerciseId]?.progressionStage) === Number(stage))
    .sort((a, b) => b.date.localeCompare(a.date))[0] || null;
}

function longRunEvaluation(stage) {
  const log = longRunLogForStage(stage);
  return {
    ...evaluateLongRunProgress(log, targetLongRun(stage), longRunExerciseId()),
    date: log?.date || "",
  };
}

function qualifiedTenKmRuns() {
  return countQualifiedLongRuns(activeWorkoutLogs(), 10, longRunExerciseId());
}

function selectedWeekSleep() {
  const week = toIsoDate(startOfWeek(new Date(`${selectedDate}T12:00:00`)));
  return summarizeWeeklySleep(state.sleepLogs, state.dailySleepLogs.filter((entry) => entry.date <= selectedDate))
    .find((entry) => entry.week === week && Number.isFinite(Number(entry.hours)));
}

function dailyCheckInRecord(date = toIsoDate()) {
  const existing = state.dailyCheckIns[date];
  if (existing && typeof existing === "object") return existing;
  state.dailyCheckIns[date] = { status: "open", recoveryUnknown: [] };
  return state.dailyCheckIns[date];
}

function dueDailyCheckInItems(date = toIsoDate()) {
  return [...getDailyCheckInItems(
    state.workoutLogs,
    state.dailySleepLogs,
    state.dailyCheckIns,
    date,
  ), ...eveningCheckInItems(state.workoutLogs, date, new Date().getHours(), state.dailyCheckIns[date], [...savedThisVisit])];
}

function updateDailyCheckInReminder() {
  const reminder = $("#daily-checkin-reminder");
  const date = toIsoDate();
  const record = state.dailyCheckIns[date] || {};
  const items = dueDailyCheckInItems(date);
  const hidden = !items.length || record.status === "skipped";
  reminder.classList.toggle("is-hidden", hidden);
  if (!hidden) {
    $("#daily-checkin-reminder-title").textContent = `${items.length} check-in${items.length === 1 ? "" : "s"} due`;
  }
}

function setDailyCheckInBusy(busy, message = "") {
  $$("#daily-checkin-question input, #daily-checkin-question button").forEach((input) => { input.disabled = busy; });
  $("#daily-checkin-save").disabled = busy;
  $("#daily-checkin-unknown").disabled = busy;
  $("#daily-checkin-later").disabled = busy;
  $("#daily-checkin-skip").disabled = busy;
  const status = $("#daily-checkin-status");
  status.textContent = message;
  status.dataset.tone = "";
}

function closeDailyCheckIn() {
  const dialog = $("#daily-checkin-dialog");
  if (dialog.open) dialog.close();
  updateDailyCheckInReminder();
}

function dailyCheckInSummary() {
  const parts = [];
  if (dailyCheckInAnswers.sleep !== null) {
    parts.push(`${numberFormatter.format(dailyCheckInAnswers.sleep)} hours sleep`);
  }
  if (dailyCheckInAnswers.recoveries.length) {
    const latest = dailyCheckInAnswers.recoveries.at(-1);
    parts.push(`joints ${latest.label.toLowerCase()}`);
  }
  const hasRecovery = dailyCheckInAnswers.recoveries.length > 0;
  const hasRedFlag = dailyCheckInAnswers.recoveries.some((answer) => answer.value === 4);
  const stable = hasRecovery && dailyCheckInAnswers.recoveries.every((answer) => answer.value <= 1);
  const hasSleep = dailyCheckInAnswers.sleep !== null;
  const sleepOkay = dailyCheckInAnswers.sleep === null || dailyCheckInAnswers.sleep >= OPTIONAL_RECOVERY_RULE.sleepHours;
  let guidance = "No recovery recommendation was changed. You can add the missing answers later.";
  if (hasRedFlag) {
    guidance = "Prioritize recovery and consider seeking an assessment, especially if symptoms persist or worsen.";
  } else if (stable && sleepOkay && hasSleep) {
    guidance = "Today's workout can stay as planned. You still make the final call.";
  } else if (stable && !hasSleep) {
    guidance = "Your joints are at baseline. Use your sleep and usual energy to make the final call.";
  } else if (!hasRecovery && hasSleep && sleepOkay) {
    guidance = "One night is only part of the picture. Check two weeks of sleep and morning recovery before optional work.";
  } else if ((hasSleep && !sleepOkay) || (hasRecovery && !stable)) {
    guidance = "Consider keeping optional work off and adjusting today's session to how you feel.";
  }
  return {
    headline: parts.length ? parts.join(" · ") : "Check-in complete",
    guidance,
  };
}

function renderDailyCheckInStep() {
  const question = $("#daily-checkin-question");
  $(".daily-checkin-body").scrollTop = 0;
  const save = $("#daily-checkin-save");
  const unknown = $("#daily-checkin-unknown");
  const later = $("#daily-checkin-later");
  const skip = $("#daily-checkin-skip");
  const progress = $("#daily-checkin-progress-bar");
  $("#daily-checkin-status").textContent = "";
  save.classList.remove("is-hidden");

  if (dailyCheckInIndex >= dailyCheckInQueue.length) {
    const summary = dailyCheckInSummary();
    $("#daily-checkin-title").textContent = "You're checked in.";
    $("#daily-checkin-copy").textContent = storageMode === "encrypted"
      ? "Your answers were saved to your encrypted records."
      : "Your answers were saved on this device.";
    question.innerHTML = `
      <div class="daily-checkin-summary">
        <h3>${escapeHtml(summary.headline)}</h3>
        <p>${escapeHtml(summary.guidance)}</p>
      </div>
    `;
    const reviewed = [...new Set(dailyCheckInAnswers.recoveries.map((answer) => answer.key).filter(Boolean))];
    reviewed.forEach((key) => {
      if (!Object.values(state.workoutLogs[key]?.exercises || {}).some((exercise) => exercise.coachingPlan)) return;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "button button-secondary";
      button.textContent = `Next-session advice · ${formatDate(state.workoutLogs[key].date)}`;
      button.addEventListener("click", () => { closeDailyCheckIn(); openCoaching(key); });
      question.append(button);
    });
    progress.style.width = "100%";
    unknown.classList.add("is-hidden");
    later.classList.add("is-hidden");
    skip.classList.add("is-hidden");
    save.textContent = "Done";
    save.dataset.action = "done";
    return;
  }

  const item = dailyCheckInQueue[dailyCheckInIndex];
  $("#daily-checkin-title").textContent = dailyCheckInIndex ? "One more thing." : "Quick check-in";
  $("#daily-checkin-copy").textContent = `${dailyCheckInQueue.length} quick check-in${dailyCheckInQueue.length === 1 ? "" : "s"} · about 10 seconds`;
  progress.style.width = `${(dailyCheckInIndex / dailyCheckInQueue.length) * 100}%`;
  unknown.classList.remove("is-hidden");
  later.classList.remove("is-hidden");
  skip.classList.remove("is-hidden");
  save.textContent = "Save & continue";
  save.dataset.action = "save";

  if (item.type === "sleep") {
    question.innerHTML = `
      <h3>How long did you sleep last night?</h3>
      <p>A best estimate is enough. This will update your current weekly average.</p>
      <div class="sleep-stepper">
        <button type="button" data-sleep-adjust="-0.5" aria-label="Subtract 30 minutes">−</button>
        <label>
          <span class="sr-only">Hours slept</span>
          <input id="daily-sleep-hours" type="number" min="0" max="24" step="0.1" inputmode="decimal" placeholder="7.5" />
          <span aria-hidden="true">hr</span>
        </label>
        <button type="button" data-sleep-adjust="0.5" aria-label="Add 30 minutes">+</button>
      </div>
    `;
    $$('[data-sleep-adjust]', question).forEach((button) => {
      button.addEventListener("click", () => {
        const input = $("#daily-sleep-hours");
        const current = input.value === "" ? 7.5 : Number(input.value);
        input.value = String(Math.max(0, Math.min(24, current + Number(button.dataset.sleepAdjust))));
        input.focus();
      });
    });
    requestAnimationFrame(() => $("#daily-sleep-hours")?.focus());
    return;
  }

  if (item.type === "recovery") {
    question.innerHTML = `<h3>Have your joints and usual energy returned to normal after ${escapeHtml(formatDate(item.date, { weekday: "long" }))}'s workout?</h3>
      <p>Tap one answer to save. Not sure keeps recovery unknown.</p>
      ${coachingChoices("daily-recovery-ready", "Recovery", [["yes", "Yes"], ["no", "Not yet"], ["unknown", "Not sure"]])}`;
    $$('input[name="daily-recovery-ready"]', question).forEach((input) => input.addEventListener("change", () => void saveDailyCheckInAnswer()));
    save.classList.add("is-hidden");
    unknown.classList.add("is-hidden");
    return;
  }
  question.innerHTML = `
    <h3>How do your joints feel after ${escapeHtml(formatDate(item.date, { weekday: "long" }))}'s workout?</h3>
    <p>Optional evening update. Skip it if you’re not sure.</p>
    <div class="checkin-rating-grid" role="radiogroup" aria-label="Later-that-day joint response">
      ${RESPONSE_SCALE.map(
        (rating) => `
          <label>
            <input type="radio" name="daily-recovery-rating" value="${rating.value}" />
            <span class="checkin-rating-choice">
              <span aria-hidden="true">${rating.face}</span>
              <strong>${escapeHtml(rating.label)}</strong>
            </span>
          </label>
        `,
      ).join("")}
    </div>
  `;
  requestAnimationFrame(() => $('input[name="daily-recovery-rating"]', question)?.focus());
}

function openDailyCheckIn({ automatic = false, focusType } = {}) {
  const date = toIsoDate();
  const record = state.dailyCheckIns[date] || {};
  if (automatic && ["deferred", "skipped", "completed"].includes(record.status)) return;
  dailyCheckInQueue = dueDailyCheckInItems(date);
  if (focusType) dailyCheckInQueue.sort((a, b) => Number(b.type === focusType) - Number(a.type === focusType));
  if (!dailyCheckInQueue.length) {
    updateDailyCheckInReminder();
    return;
  }
  dailyCheckInIndex = 0;
  dailyCheckInAnswers = { sleep: null, recoveries: [] };
  const dialog = $("#daily-checkin-dialog");
  if (!dialog.open) dialog.show();
  renderDailyCheckInStep();
}

async function deferDailyCheckIn() {
  const date = toIsoDate();
  const previous = state.dailyCheckIns[date] ? structuredClone(state.dailyCheckIns[date]) : null;
  const record = dailyCheckInRecord();
  record.status = "deferred";
  setDailyCheckInBusy(true, "Saving for later…");
  if (!(await persistState())) {
    if (previous) state.dailyCheckIns[date] = previous;
    else delete state.dailyCheckIns[date];
    setDailyCheckInBusy(false);
    const status = $("#daily-checkin-status");
    status.textContent = "Couldn't save yet. Keep this open and try again.";
    status.dataset.tone = "error";
    return;
  }
  setDailyCheckInBusy(false);
  closeDailyCheckIn();
  showToast("Check-in saved for later.");
}

async function skipDailyCheckIn() {
  const date = toIsoDate();
  const previous = state.dailyCheckIns[date] ? structuredClone(state.dailyCheckIns[date]) : null;
  const record = dailyCheckInRecord();
  record.status = "skipped";
  setDailyCheckInBusy(true, "Saving your choice…");
  if (!(await persistState())) {
    if (previous) state.dailyCheckIns[date] = previous;
    else delete state.dailyCheckIns[date];
    setDailyCheckInBusy(false);
    const status = $("#daily-checkin-status");
    status.textContent = "Couldn't save yet. Keep this open and try again.";
    status.dataset.tone = "error";
    return;
  }
  setDailyCheckInBusy(false);
  closeDailyCheckIn();
  showToast("Daily check-in skipped for today.");
}

function dismissDailyCheckIn() {
  if (dailyCheckInIndex >= dailyCheckInQueue.length) closeDailyCheckIn();
  else void deferDailyCheckIn();
}

async function saveDailyCheckInAnswer({ unknown = false } = {}) {
  if (dailyCheckInIndex >= dailyCheckInQueue.length) {
    closeDailyCheckIn();
    return;
  }
  const item = dailyCheckInQueue[dailyCheckInIndex];
  const record = dailyCheckInRecord();
  const before = {
    dailySleepLogs: structuredClone(state.dailySleepLogs),
    dailyCheckIns: structuredClone(state.dailyCheckIns),
    workout: item.type !== "sleep" ? structuredClone(state.workoutLogs[item.key]) : null,
    draft: item.type !== "sleep" && state.workoutDrafts[item.key] ? structuredClone(state.workoutDrafts[item.key]) : null,
  };
  let savedSleep = null;
  let savedRecovery = null;
  setDailyCheckInBusy(
    true,
    storageMode === "encrypted" ? "Saving encrypted check-in…" : "Saving check-in on this device…",
  );

  if (unknown) {
    if (item.type === "sleep") record.sleepUnknown = true;
    else if (item.type === "later") record.laterUnknown = [...new Set([...(record.laterUnknown || []), item.key])];
    else {
      record.recoveryUnknown = [...new Set([...(record.recoveryUnknown || []), item.key])];
      if (state.workoutLogs[item.key]) state.workoutLogs[item.key].response = { ...state.workoutLogs[item.key].response, readiness: "unknown" };
    }
  } else if (item.type === "sleep") {
    const hours = Number($("#daily-sleep-hours")?.value);
    if (!Number.isFinite(hours) || hours < 0 || hours > 24 || $("#daily-sleep-hours").value === "") {
      setDailyCheckInBusy(false);
      const status = $("#daily-checkin-status");
      status.textContent = "Enter hours between 0 and 24, or choose Not sure.";
      status.dataset.tone = "error";
      return;
    }
    upsertByDate(state.dailySleepLogs, { date: item.date, hours });
    savedSleep = hours;
  } else if (item.type === "recovery") {
    const value = $('input[name="daily-recovery-ready"]:checked')?.value;
    if (!value) { setDailyCheckInBusy(false, "Choose a response or Not sure."); return; }
    const workout = state.workoutLogs[item.key];
    if (!workout) { setDailyCheckInBusy(false, "This workout is no longer available."); return; }
    workout.response = { ...workout.response, readiness: value, readinessCheckedOn: toIsoDate() };
    if (value === "unknown") record.recoveryUnknown = [...new Set([...(record.recoveryUnknown || []), item.key])];
    workout.updatedAt = new Date().toISOString();
    for (const id of Object.keys(workout.exercises)) refreshGuidedQualification(workout, id);
    if (value !== "unknown") savedRecovery = { key: item.key, value: value === "yes" ? 0 : 2, label: value === "yes" ? "Back to normal" : "Not back to normal" };
  } else {
    const selected = $('input[name="daily-recovery-rating"]:checked');
    if (!selected) {
      setDailyCheckInBusy(false);
      const status = $("#daily-checkin-status");
      status.textContent = "Choose the closest response, or select Not sure.";
      status.dataset.tone = "error";
      return;
    }
    const rating = Number(selected.value);
    const workout = state.workoutLogs[item.key];
    if (!workout) {
      setDailyCheckInBusy(false);
      const status = $("#daily-checkin-status");
      status.textContent = "That workout is no longer available. Close and reopen the check-in.";
      status.dataset.tone = "error";
      return;
    }
    state.workoutLogs[item.key] = {
      ...workout,
      response: { ...(workout.response || {}), scaleVersion: 2, painLater: rating },
      updatedAt: new Date().toISOString(),
    };
    // Evening symptoms are stored separately and never qualify next-morning recovery.
  }

  if (item.type !== "sleep" && state.workoutLogs[item.key]) {
    for (const id of Object.keys(state.workoutLogs[item.key].exercises)) refreshGuidedQualification(state.workoutLogs[item.key], id);
  }
  if (item.type !== "sleep" && state.workoutDrafts[item.key] && state.workoutLogs[item.key]) {
    state.workoutDrafts[item.key].response = { ...state.workoutDrafts[item.key].response, ...state.workoutLogs[item.key].response };
    for (const id of Object.keys(state.workoutDrafts[item.key].exercises)) refreshGuidedQualification(state.workoutDrafts[item.key], id);
  }
  const lastItem = dailyCheckInIndex + 1 >= dailyCheckInQueue.length;
  record.status = lastItem ? "completed" : "open";
  const saved = await persistState();
  if (!saved) {
    state.dailySleepLogs = before.dailySleepLogs;
    state.dailyCheckIns = before.dailyCheckIns;
    if (item.type !== "sleep" && before.workout) state.workoutLogs[item.key] = before.workout;
    if (before.draft) state.workoutDrafts[item.key] = before.draft;
    setDailyCheckInBusy(false);
    const status = $("#daily-checkin-status");
    status.textContent = "Couldn't save yet. Keep this open and try again.";
    status.dataset.tone = "error";
    return;
  }
  if (savedSleep !== null) dailyCheckInAnswers.sleep = savedSleep;
  if (savedRecovery) dailyCheckInAnswers.recoveries.push(savedRecovery);
  dailyCheckInIndex += 1;
  setDailyCheckInBusy(false);
  renderDailyCheckInStep();
  updateDailyCheckInReminder();
  if (activeView === "progress") {
    renderSleep();
    renderProgressOverview();
  }
  renderTrainingRules(activePlan.days[dateToDayKey(selectedDate)]);
}

function maybeOpenDailyCheckIn() {
  if (activeView !== "today") return;
  const date = toIsoDate();
  const record = state.dailyCheckIns[date] || {};
  const items = dueDailyCheckInItems(date);
  updateDailyCheckInReminder();
  if (!shouldAutoOpenDailyCheckIn(dailyCheckInAutoShownDate, date, items, record.status)) return;
  requestAnimationFrame(() => {
    if (activeView !== "today" || $("#daily-checkin-dialog").open) return;
    dailyCheckInAutoShownDate = date;
    openDailyCheckIn({ automatic: true });
  });
}

function renderTrainingRules(day) {
  const card = $("#training-rules-card");
  const hasStrength = day.exercises.some((exercise) => exercise.category === "Strength");
  card.classList.toggle("is-hidden", !hasStrength);
  if (!hasStrength) return;

  setProgressionGuidance($("#strength-rule-effort"), STRENGTH_PROGRESSION.effort, "During each set");
  setProgressionGuidance($("#strength-rule-load"), STRENGTH_PROGRESSION.load, "Build reps, then add weight");
  setProgressionGuidance($("#strength-rule-volume"), STRENGTH_PROGRESSION.volume, "Before adding sets");

  const sleep = selectedWeekSleep();
  const gate = $("#recovery-gate");
  const hold = !sleep || sleep.hours < OPTIONAL_RECOVERY_RULE.sleepHours;
  gate.dataset.status = hold ? "hold" : "review";
  const period = sleep?.source === "weekly" ? "weekly average" : `${sleep?.nights} night${sleep?.nights === 1 ? "" : "s"}`;
  $("#recovery-gate-title").textContent = sleep
    ? `${numberFormatter.format(sleep.hours)} h/night (${period}) · ${hold ? "keep optional work off" : "check two weeks of recovery"}`
    : "No sleep logged this week · check recovery first";
  setProgressionGuidance($("#recovery-gate-copy"), OPTIONAL_RECOVERY_RULE.copy
    .replace(" Monday HIIT", "\n\nMonday HIIT")
    .replace(" If sleep", "\n\nIf sleep"));
}

function coachingPlanFor(card, exerciseLog) {
  if (activePlan.id !== BUILT_IN_PLAN.id) return null;
  const id = card.dataset.exerciseId;
  const exercise = activePlan.days[dateToDayKey(selectedDate)].exercises.find((entry) => entry.id === id);
  if (!exercise) return null;
  if (["long-run", "easy-run", "run-2"].includes(id)) {
    if (id === "run-2" && Number(state.settings.block) === 2) return null;
    const stage = Number(card.dataset.longRunStage) || null;
    return { kind: "run", stage, distance: stage ? Number(targetLongRun(stage).match(/[\d.]+/)?.[0]) : null,
      totalStages: activePlan.longRuns.length };
  }
  if (id === "pull-up-progression") {
    if (exercise.optional) return null;
    const step = exerciseLog.progressionStep;
    return { kind: "pullup", sets: getPullupStep(step).sets,
      minReps: [0, 5, 6, 5, 1, 2, 3][step], maxReps: [0, 5, 8, 8, 1, 2, 5][step], minRir: step === 1 ? 2 : 1 };
  }
  if (exerciseLog.measurement !== "weight_reps" || exercise.category !== "Strength" || id === "kettlebell-swing") return null;
  const variant = EXERCISE_ALTERNATIVES[id]?.find((entry) => entry.id === exerciseLog.variantId);
  if (variant?.id === "seated-leg-curl") return null;
  const range = (variant?.prescription || exercise.prescription).match(/×\s*(\d+)\s*[–-]\s*(\d+)/);
  if (!range) return null;
  const compound = ["box-squat", "bulgarian-split-squat", "trap-bar-deadlift", "barbell-hip-thrust",
    "half-kneeling-landmine-press", "neutral-db-bench", "neutral-incline-db-press", "one-arm-landmine-press",
    "chest-supported-row", "one-arm-cable-row", "controlled-step-down"].includes(id);
  return { kind: "strength", sets: Number(card.dataset.defaultSets), minReps: Number(range[1]), maxReps: Number(range[2]), minRir: compound ? 2 : 1 };
}

function refreshGuidedQualification(log, id) {
  const exercise = log.exercises[id];
  if (exercise.coachingPlan?.kind !== "pullup") return;
  exercise.progressionPerformanceQualified = guidedPerformanceQualified(exercise);
  exercise.progressionRecoveryQualified = log.date < toIsoDate() && recoveryReadiness(log.response) === "yes";
  exercise.progressionQualified = isGuidedSessionQualified(log, id, toIsoDate());
}

function openCoaching(key = workoutLogKey(selectedDate), onlyExercise = "") {
  const log = state.workoutLogs[key];
  if (!log) { showToast("Save the workout first so we can use your logged sets."); return; }
  coachingIds = Object.keys(log.exercises).filter((id) => log.exercises[id].coachingPlan &&
    log.exercises[id].sets.some((set) => set.completed) && (!onlyExercise || onlyExercise === id));
  if (!coachingIds.length) { showToast("No completed progression exercises to review yet."); return; }
  coachingKey = key;
  coachingIndex = 0;
  $("#coaching-dialog").showModal();
  renderCoachingQuestions();
}

function coachingChoices(name, title, choices, value = "") {
  return `<fieldset class="coaching-question"><legend>${escapeHtml(title)}</legend><div class="coaching-choices">${choices.map(([key, label]) =>
    `<label><input type="radio" name="${name}" value="${key}" ${String(value) === key ? "checked" : ""} /><span>${escapeHtml(label)}</span></label>`).join("")}</div></fieldset>`;
}

function coachingButton(label, callback, primary = false) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `button ${primary ? "button-primary" : "button-secondary"}`;
  button.textContent = label;
  button.addEventListener("click", async () => {
    if (coachingBusy) return;
    coachingBusy = true;
    const controls = $$("#coaching-dialog button, #coaching-dialog input");
    controls.forEach((control) => { control.disabled = true; });
    try { await callback(); }
    catch { $("#coaching-status").textContent = "Couldn’t finish that change. Your saved workout is still available; try again."; }
    finally { controls.forEach((control) => { control.disabled = false; }); coachingBusy = false; }
  });
  $("#coaching-actions").append(button);
}

function nextCoachingExercise() {
  coachingIndex += 1;
  if (coachingIndex >= coachingIds.length) {
    $("#coaching-dialog").close();
    showToast("Review saved. Recovery questions will appear when you return.");
    renderToday();
    return;
  }
  renderCoachingQuestions();
}

function renderCoachingQuestions(edit = false) {
  const log = state.workoutLogs[coachingKey];
  const exercise = log.exercises[coachingIds[coachingIndex]];
  const answer = exercise.coaching || {};
  $("#coaching-position").textContent = `NEXT SESSION · ${coachingIndex + 1} OF ${coachingIds.length}`;
  $("#coaching-exercise").textContent = `${exercise.name} · ${formatDate(log.date)}`;
  $("#coaching-title").textContent = "How did it feel?";
  $("#coaching-status").textContent = "";
  $("#coaching-actions").replaceChildren();
  const run = exercise.coachingPlan.kind === "run";
  const reserve = recordedReserve(exercise);
  const rpeKnown = run && exercise.sets.filter((set) => set.completed).every((set) =>
    set.rpe !== "" && set.rpe !== null && set.rpe !== undefined && Number.isFinite(Number(set.rpe)));
  const answered = run ? rpeKnown || ["yes", "no"].includes(answer.conversational) :
    ["yes", "difficult", "no"].includes(answer.technique) && (reserve !== null || ["0", "1", "2", "4"].includes(String(answer.reserve))) &&
    (exercise.progressionStep !== 3 || ["yes", "no"].includes(answer.readySingle));
  if (answered && !edit) { renderCoachingAdvice(); return; }
  let html = run ? (rpeKnown ? "<p>We’ll use the effort you already logged for this run.</p>" : coachingChoices("coach-conversational", "Was the run conversational?",
    [["yes", "Yes"], ["no", "No"], ["unknown", "Not sure"]], answer.conversational)) :
    coachingChoices("coach-technique", "Did you finish with clean technique?", [["yes", "Yes"], ["difficult", "Some reps were difficult"], ["no", "No"], ["unknown", "Not sure"]], answer.technique);
  if (!run) html += reserve === null ? coachingChoices("coach-reserve", "How many more clean reps could you have done on your hardest set?",
    [["0", "0"], ["1", "1"], ["2", "2–3"], ["4", "4+"], ["unknown", "Not sure"]], answer.reserve) :
    `<p>Using your logged reserve: <strong>${reserve} ${reserve === 1 ? "rep" : "reps"}</strong> on the hardest set.</p>`;
  if (exercise.progressionStep === 3) html += coachingChoices("coach-single", "At your lowest practical assistance, can you also do one clean unassisted rep with another in reserve?",
    [["yes", "Yes"], ["no", "Not yet"], ["unknown", "Not sure"]], answer.readySingle);
  $("#coaching-content").innerHTML = html;
  coachingButton("Save answers", async () => {
    const read = (name) => $(`input[name="${name}"]:checked`)?.value || "unknown";
    const previous = structuredClone(exercise);
    exercise.coaching = { ...answer, ...(run ? { conversational: rpeKnown ? undefined : read("coach-conversational") } :
      { technique: read("coach-technique"), reserve: reserve === null ? read("coach-reserve") : reserve }),
      ...(exercise.progressionStep === 3 ? { readySingle: read("coach-single") } : {}) };
    refreshGuidedQualification(log, coachingIds[coachingIndex]);
    if (!(await persistState())) {
      log.exercises[coachingIds[coachingIndex]] = previous;
      $("#coaching-status").textContent = "Answers could not be saved. Try again.";
      return;
    }
    renderCoachingAdvice();
  }, true);
  coachingButton("Skip this exercise", nextCoachingExercise);
}

function renderCoachingAdvice() {
  const log = state.workoutLogs[coachingKey];
  const id = coachingIds[coachingIndex];
  const exercise = log.exercises[id];
  const advice = progressionAdvice(log, id, state.workoutLogs, toIsoDate());
  $("#coaching-title").textContent = "Next time";
  $("#coaching-actions").replaceChildren();
  const needsLoad = (["increase", "reduce"].includes(advice.action) || advice.nextStep === 3) && exercise.coachingPlan.kind !== "run";
  const field = exercise.coachingPlan.kind === "pullup" ? "assistance" : "weight";
  $("#coaching-content").innerHTML = `<h3>${escapeHtml(advice.title)}</h3><p>${escapeHtml(advice.detail)}</p>${needsLoad ?
    `<div id="coach-load-picker"></div>` : ""}`;
  if (needsLoad) mountLoadPicker($("#coach-load-picker"), loadReviewContext(log, id, state.workoutLogs, advice));
  if (advice.action !== "pending") coachingButton("Use this next time", async () => {
    const target = nextSessionTarget(log, id, advice, $("#coach-load")?.value ?? "");
    if (!target) { $("#coaching-status").textContent = `Enter ${field === "assistance" ? advice.nextStep === 3 ? "less assistance" : "more assistance" : advice.action === "increase" ? "a higher load" : "a lower load"} than the logged working sets.`; return; }
    // Do not apply a stale review to a different plan, step, or run stage.
    if ((log.planId || "form-flow") !== activePlan.id ||
      (advice.nextStep && Number(state.settings.pullupStep) !== Number(exercise.progressionStep)) ||
      (advice.nextStage && Number(state.settings.longRunWeek) !== Number(exercise.coachingPlan.stage))) {
      $("#coaching-status").textContent = "The current plan or progression has changed. Review a session from the current step instead.";
      return;
    }
    const newer = Object.values(state.workoutLogs).some((entry) => entry.date > log.date &&
      (entry.planId || "form-flow") === (log.planId || "form-flow") && entry.exercises?.[id]?.sets?.some((set) => set.completed));
    if (newer) { $("#coaching-status").textContent = "A newer session is available. Review its result before changing the next target."; return; }
    const previous = structuredClone(state.settings);
    const key = `${log.planId || "form-flow"}:${id}`;
    state.settings.nextSessionTargets = { ...state.settings.nextSessionTargets, [key]: target };
    if (advice.nextStep) state.settings.pullupStep = advice.nextStep;
    if (advice.nextStage) state.settings.longRunWeek = advice.nextStage;
    if (!(await persistState())) { state.settings = previous; $("#coaching-status").textContent = "Target not saved. Try again."; return; }
    showToast("Next-session target saved. Past workouts stay unchanged.");
    nextCoachingExercise();
  }, true);
  coachingButton("Keep my current plan", nextCoachingExercise);
  coachingButton("Edit answers", () => renderCoachingQuestions(true));
}

function longRunStatusCopy(evaluation) {
  if (evaluation.date) return `${evaluation.label} · ${formatDate(evaluation.date)}`;
  return evaluation.label;
}

async function setLongRunStage(stage, announce = true) {
  const total = activePlan.longRuns?.length || 0;
  if (!total) return;
  await saveWorkoutDraftNow();
  state.settings.longRunWeek = Math.max(1, Math.min(total, Number(stage) || 1));
  longRunPreviewStage = state.settings.longRunWeek;
  longRunViewedPhase = longRunPhaseForStage(state.settings.longRunWeek)?.id || 1;
  await persistState();
  renderLongRunOptions();
  renderToday();
  if (activeView === "week") renderWeek();
  if (announce) showToast(`Long-run Stage ${state.settings.longRunWeek} is now current.`);
}

function renderPhaseGuide() {
  const builtIn = activePlan.id === BUILT_IN_PLAN.id;
  $(".phase-selector").classList.toggle("is-hidden", !builtIn);
  els.phaseGuide.classList.toggle("is-hidden", !builtIn);
  if (!builtIn) return;
  const phase = RUNNING_PHASES[Number(state.settings.block) === 2 ? 2 : 1];
  $("#phase-guide-number").textContent = phase.number;
  $("#phase-guide-title").textContent = phase.title;
  setProgressionGuidance($("#phase-guide-copy"), phase.copy);
  $("#phase-guide-points").innerHTML = phase.points
    .map(([day, task]) => `<span><strong>${escapeHtml(day)}</strong>${escapeHtml(task)}</span>`)
    .join("");
  const qualified = qualifiedTenKmRuns();
  $("#phase-guide-status").textContent =
    Number(state.settings.block) === 1
      ? `${Math.min(qualified, 2)} of 2 qualified 10 km runs completed. Block 2 adds quality running and starts with lighter Thursday lifting.`
      : `${qualified} qualified 10 km run${qualified === 1 ? "" : "s"} logged. Keep most running easy while adding one Thursday quality session.`;
  els.phaseGuide.dataset.block = state.settings.block;
}

function activePrescription(exercise) {
  if (activePlan.id !== BUILT_IN_PLAN.id) return exercise.prescription;
  const block = Number(state.settings.block) === 2 ? 2 : 1;
  if (exercise.id === "easy-run") {
    return block === 1
      ? "30 min easy · RPE 2–4 · conversational pace"
      : "30–40 min easy · then 4 × 20-sec relaxed strides with full easy recovery";
  }
  if (exercise.id === "run-2") {
    return block === 1
      ? "25–35 min easy · RPE 2–4 · morning run · lift in the evening about 6 hours or more later"
      : `Alternate completed quality sessions: ${RUN_QUALITY_PROGRESSION.base}. ${RUN_QUALITY_PROGRESSION.progression}`;
  }
  if (exercise.id === "long-run") {
    return block === 1
      ? `${targetLongRun()} easy · walk breaks allowed`
      : "8–10 km easy · conversational pace · walk breaks allowed";
  }
  return exercise.prescription;
}

function renderToday() {
  clearTimeout(draftSaveTimer);
  draftSaveTimer = null;
  workoutDirty = false;
  const dayKey = dateToDayKey(selectedDate);
  const log = currentLog();
  const day = dayForBlock(activePlan, dayKey, state.settings.block, log);

  els.trainingDate.value = selectedDate;
  els.todayKicker.textContent = selectedDate === toIsoDate() ? "TODAY’S WORK" : formatDate(selectedDate, {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).toUpperCase();
  els.sessionDay.textContent = day.label.toUpperCase();
  els.sessionEstimate.textContent = day.estimate.toUpperCase();
  els.sessionFocus.textContent = day.focus;
  els.sessionNote.textContent = day.sequenceNote;
  els.hero.dataset.tone = day.tone;

  $$("[data-block]").forEach((button) => {
    const active = Number(button.dataset.block) === Number(state.settings.block);
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  renderPhaseGuide();

  if (activePlan.longRuns?.length && dayKey === activePlan.longRunDay && Number(state.settings.block) === 1) {
    const savedStage = Number(log?.exercises?.[longRunExerciseId()]?.progressionStage);
    const displayStage = savedStage || currentLongRunStage();
    const phase = longRunPhaseForStage(displayStage);
    const evaluation = longRunEvaluation(displayStage);
    els.longRunCallout.classList.remove("is-hidden");
    els.longRunCallout.innerHTML = `
      <div class="long-run-callout-copy">
        <span>${escapeHtml(phase?.name || "Long run")} · STAGE ${displayStage} OF ${activePlan.longRuns.length}</span>
        <strong>${escapeHtml(targetLongRun(displayStage))}</strong>
        <small>${escapeHtml(longRunStatusCopy(evaluation))}. Progress by recovery, not by the calendar.</small>
      </div>
      <button class="button button-dark" type="button" id="open-long-run-roadmap">Open roadmap</button>
    `;
    $("#open-long-run-roadmap").addEventListener("click", async () => {
      await saveWorkoutDraftNow();
      longRunPreviewStage = currentLongRunStage();
      longRunViewedPhase = longRunPhaseForStage(longRunPreviewStage)?.id || 1;
      switchView("week");
    });
  } else {
    els.longRunCallout.classList.add("is-hidden");
    els.longRunCallout.replaceChildren();
  }

  renderWarmup(day, log);
  renderTrainingRules(day);
  renderExercises(day, log);
  applyThursdaySelection();
  renderExtraActivities(day, log);
  loadResponseFields(log);
  updateSessionProgress();
  updateDailyCheckInReminder();

  const saved = state.workoutLogs[workoutLogKey(selectedDate)];
  const savedDraft = state.workoutDrafts[workoutLogKey(selectedDate)];
  const savedKind = workoutRecordKind(saved);
  updateSaveAction(log, Boolean(savedDraft));
  $("#next-session-entry").classList.toggle("is-hidden", !Object.values(saved?.exercises || {}).some((exercise) => exercise.coachingPlan));
  if (savedDraft) {
    setSaveStatus("Draft restored · review & save", "restored");
  } else if (savedKind === "note") {
    setSaveStatus("Day note saved", "saved");
  } else if (savedKind === "workout") {
    setSaveStatus(`Saved ${formatDate(saved.updatedAt?.slice(0, 10) || selectedDate)}`, "saved");
  } else {
    setSaveStatus(day.exercises.length ? "Not saved yet" : "Rest day");
  }
  els.loadSession.disabled =
    !findPreviousSession(state.workoutLogs, dayKey, selectedDate, activePlan.id) || !day.exercises.length;
}

function renderWarmup(day, log) {
  els.warmupList.replaceChildren();
  const checked = log?.warmup || [];
  day.warmup.forEach((item, index) => {
    const label = document.createElement("label");
    label.className = "check-row";
    if (activePlan.id === BUILT_IN_PLAN.id && /^(Squat-jump practice|Swim|Light kettlebell swing) ·/.test(item)) {
      label.dataset.optional = "";
    }
    if (/^(Light kettlebell (deadlift|swing)|Trap-bar ramp) ·/.test(item)) label.dataset.hingeWarmup = "";
    label.innerHTML = `
      <input type="checkbox" data-warmup-index="${index}" ${checked[index] ? "checked" : ""} />
      <span class="custom-check" aria-hidden="true">✓</span>
      <span>${escapeHtml(item)}</span>
    `;
    els.warmupList.append(label);
  });
  if (!day.warmup.length) {
    els.warmupList.innerHTML = `<p class="empty-copy">No warm-up today. Let recovery do its work.</p>`;
  }
  updateWarmupCount();
}

function applyThursdaySelection() {
  if (activePlan.id !== BUILT_IN_PLAN.id || dateToDayKey(selectedDate) !== "thursday") return;
  const trap = $('[data-exercise-id="trap-bar-deadlift"]', els.exerciseList);
  const legCurl = trap?.dataset.variantId === "seated-leg-curl";
  for (const row of $$("[data-hinge-warmup]", els.warmupList)) {
    row.classList.toggle("is-hidden", legCurl);
  }
  const swing = $('[data-exercise-id="kettlebell-swing"]', els.exerciseList);
  if (swing) {
    const sets = collectSetRows(swing);
    swing.classList.toggle("is-hidden", legCurl && !sets.some(hasEnteredSetValues));
    $$(".set-row", swing).forEach((row, index) => {
      row.classList.toggle("is-hidden", legCurl && !hasEnteredSetValues(sets[index]));
    });
    for (const controls of $$(".exercise-toolbar, .exercise-history-picker, .set-actions", swing)) {
      controls.inert = legCurl;
    }
  }
  updateWarmupCount();
}

function renderExercises(day, log) {
  els.exerciseList.replaceChildren();
  if (!day.exercises.length) {
    els.exerciseList.innerHTML = `
      <article class="rest-card">
        <span class="rest-orbit" aria-hidden="true"></span>
        <p class="eyebrow">SUNDAY</p>
        <h2>Complete rest.</h2>
        <p>Ordinary relaxed movement is fine. Review the week’s sleep, load, pain, and next-morning notes.</p>
      </article>
    `;
    return;
  }
  exercisesForSavedWorkout(day.exercises, log, activePlan.id).forEach((exercise, index) => {
    const saved = log?.exercises?.[exercise.id];
    const choice = log?.exerciseChoices?.[exercise.id];
    els.exerciseList.append(createExerciseCard(exercise, index, saved || (choice ? { variantId: choice } : undefined)));
  });
}

function renderExtraActivities(day, log) {
  els.extraActivityList.replaceChildren();
  const activities = Array.isArray(log?.extraActivities) ? log.extraActivities : [];
  activities.forEach((activity) => els.extraActivityList.append(createExtraActivityCard(activity)));
  els.extraActivitySection.classList.toggle("is-hidden", !day.exercises.length && !activities.length);
}

function createExtraActivityCard(activity) {
  const card = $("#extra-activity-template").content.firstElementChild.cloneNode(true);
  const type = EXTRA_ACTIVITY_TYPES.includes(activity.type) ? activity.type : "custom";
  const measurement = EXTRA_ACTIVITY_MEASUREMENTS.includes(activity.measurement)
    ? activity.measurement
    : "duration";
  card.dataset.activityId = activity.id || createActivityId();
  card.dataset.reusableId = activity.reusableId || "";
  card.dataset.activityType = type;
  card.dataset.activityName = activity.name || ACTIVITY_TYPE_LABELS[type];
  $(".extra-activity-type", card).textContent = `${ACTIVITY_TYPE_LABELS[type]} · EXTRA`;
  $(".extra-activity-name", card).textContent = card.dataset.activityName;

  const measurementSelect = $(".extra-measurement-select", card);
  measurementSelect.value = measurement;
  const sets = Array.isArray(activity.sets) && activity.sets.length ? activity.sets : [{}];
  renderSetRows(card, measurement, sets, { rowLabel: "Done", removable: false });

  measurementSelect.addEventListener("change", () => {
    const sets = collectSetRows(card, card.dataset.measurement);
    renderSetRows(card, measurementSelect.value, sets, { rowLabel: "Done", removable: false });
    markWorkoutDirty();
    updateSessionProgress();
  });
  $(".remove-extra-activity", card).addEventListener("click", () => {
    card.remove();
    markWorkoutDirty();
    updateSessionProgress();
  });
  return card;
}

function collectExtraActivities() {
  return $$(".extra-activity-card", els.extraActivityList)
    .map((card) => ({
      id: card.dataset.activityId,
      reusableId: card.dataset.reusableId || undefined,
      type: card.dataset.activityType,
      name: card.dataset.activityName,
      measurement: $(".extra-measurement-select", card).value,
      sets: collectSetRows(card, $(".extra-measurement-select", card).value),
    }))
    .filter((activity) => activity.sets.some(hasSetContent));
}

function renderSavedActivityOptions(selectedId = "") {
  const select = $("#saved-activity-select");
  select.replaceChildren();
  const createOption = document.createElement("option");
  createOption.value = "";
  createOption.textContent = "Create a new activity";
  select.append(createOption);
  state.savedActivities.forEach((activity) => {
    const option = document.createElement("option");
    option.value = activity.id;
    option.textContent = `${activity.name} · ${MEASUREMENT_TYPES[activity.measurement].label}`;
    select.append(option);
  });
  select.value = selectedId;
  $("#forget-saved-activity").classList.toggle("is-hidden", !selectedId);
}

function setNewActivityDefaults() {
  $("#extra-activity-type").value = "walking";
  $("#extra-activity-name").value = "Walking";
  $("#extra-activity-measurement").value = "duration";
  $("#save-extra-activity").checked = false;
}

function openExtraActivityDialog() {
  const dialog = $("#extra-activity-dialog");
  $("#extra-activity-form").reset();
  setNewActivityDefaults();
  renderSavedActivityOptions();
  dialog.showModal();
  requestAnimationFrame(() => $("#extra-activity-type").focus());
}

function closeExtraActivityDialog() {
  $("#extra-activity-dialog").close();
}

async function forgetSavedActivity() {
  const savedId = $("#saved-activity-select").value;
  const activity = state.savedActivities.find((item) => item.id === savedId);
  if (!activity) return;
  const approved = window.confirm(`Forget “${activity.name}” as a reusable activity? Existing workout logs stay intact.`);
  if (!approved) return;
  state.savedActivities = state.savedActivities.filter((item) => item.id !== savedId);
  await persistState();
  setNewActivityDefaults();
  renderSavedActivityOptions();
  showToast("Reusable activity removed.");
}

async function addExtraActivity(event) {
  event.preventDefault();
  const type = $("#extra-activity-type").value;
  const name = $("#extra-activity-name").value.trim();
  const measurement = $("#extra-activity-measurement").value;
  if (!EXTRA_ACTIVITY_TYPES.includes(type) || !EXTRA_ACTIVITY_MEASUREMENTS.includes(measurement) || !name) {
    showToast("Choose a valid activity type, name, and measurement.", "error");
    return;
  }

  let reusableId = $("#saved-activity-select").value || "";
  if (!reusableId && $("#save-extra-activity").checked) {
    const duplicate = state.savedActivities.find(
      (activity) =>
        activity.name.toLowerCase() === name.toLowerCase() &&
        activity.type === type &&
        activity.measurement === measurement,
    );
    if (duplicate) {
      reusableId = duplicate.id;
    } else {
      reusableId = createActivityId("saved");
      state.savedActivities.push({ id: reusableId, type, name, measurement });
      state.savedActivities.sort((a, b) => a.name.localeCompare(b.name));
      await persistState();
    }
  }

  els.extraActivityList.append(
    createExtraActivityCard({
      id: createActivityId(),
      reusableId: reusableId || undefined,
      type,
      name,
      measurement,
      sets: [{}],
    }),
  );
  closeExtraActivityDialog();
  markWorkoutDirty();
  updateSessionProgress();
  showToast(`${name} added. Enter the result, then save the workout.`);
}

function markWorkoutDirty() {
  workoutDirty = true;
  draftRevision += 1;
  setSaveStatus(storageMode === "encrypted" ? "Saving encrypted draft…" : "Saving draft on this device…", "saving");
  clearTimeout(draftSaveTimer);
  draftSaveTimer = setTimeout(() => {
    saveWorkoutDraftNow();
  }, 250);
}

function getPullupStep(stepId) {
  return PULL_UP_STEPS.find((step) => step.id === Number(stepId)) || PULL_UP_STEPS[0];
}

function pullupSuccessCount(stepId, beforeDate) {
  return Object.values(activeWorkoutLogs()).filter((log) => {
    const exercise = log.exercises?.["pull-up-progression"];
    return (
      log.date < beforeDate &&
      Number(exercise?.progressionStep) === Number(stepId) &&
      exercise?.progressionQualified === true
    );
  }).length;
}

function pullupQualification(savedExercise) {
  const legacy = savedExercise?.progressionQualified === true;
  return {
    performance: savedExercise?.progressionPerformanceQualified ?? legacy,
    recovery: savedExercise?.progressionRecoveryQualified ?? legacy,
  };
}

function pullupSuccessfulSessions(card) {
  const stepId = Number($(".progression-select", card).value);
  const prior = pullupSuccessCount(stepId, selectedDate);
  const countsCurrent = card.dataset.progressionCounts === "true";
  const performance = $(".progression-performance-qualified", card).checked;
  const recovery = $(".progression-recovery-qualified", card).checked;
  return Math.min(2, prior + (countsCurrent && performance && recovery ? 1 : 0));
}

function pullupRoadmapStatus(stepId, currentStepId, currentReady) {
  if (stepId < currentStepId) return { key: "completed", label: "Completed" };
  if (stepId === currentStepId) {
    return currentReady ? { key: "ready", label: "Ready to advance" } : { key: "current", label: "Current step" };
  }
  if (stepId === currentStepId + 1 && currentReady) return { key: "eligible", label: "Ready to select" };
  return { key: "upcoming", label: "Not yet verified" };
}

function renderPullupRoadmap(card, previewStepId) {
  const currentStepId = Number($(".progression-select", card).value);
  const successful = pullupSuccessfulSessions(card);
  const currentReady = successful >= 2;
  const preview = getPullupStep(previewStepId || currentStepId);
  const range = $(".progression-range", card);
  range.value = preview.id;
  range.setAttribute("aria-valuetext", `${preview.label}: ${preview.title}`);
  range.style.setProperty("--range-progress", `${((preview.id - 1) / (PULL_UP_STEPS.length - 1)) * 100}%`);
  $(".progression-current-label", card).textContent = `Step ${currentStepId} of ${PULL_UP_STEPS.length}`;

  const rail = $(".progression-rail", card);
  rail.replaceChildren();
  PULL_UP_STEPS.forEach((step) => {
    const status = pullupRoadmapStatus(step.id, currentStepId, currentReady);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "progression-node";
    button.dataset.status = status.key;
    button.classList.toggle("is-preview", step.id === preview.id);
    button.setAttribute("aria-label", `${step.label}. ${status.label}`);
    if (step.id === currentStepId) button.setAttribute("aria-current", "step");
    button.innerHTML = `
      <span class="progression-node-dot">${status.key === "completed" ? "✓" : step.id}</span>
      <span>${escapeHtml(step.short)}</span>
    `;
    button.addEventListener("click", () => renderPullupRoadmap(card, step.id));
    rail.append(button);
  });

  const previewStatus = pullupRoadmapStatus(preview.id, currentStepId, currentReady);
  $(".progression-title", card).textContent = `${preview.label}: ${preview.title}`;
  $(".progression-preview-status", card).textContent = previewStatus.label;
  $(".progression-preview-status", card).dataset.status = previewStatus.key;
  setProgressionGuidance($(".progression-prescription", card), preview.prescription, "Do now");
  setProgressionGuidance($(".progression-target", card), preview.target, "Advance when");
  setProgressionGuidance($(".progression-next", card), preview.next, "Then");
  const apply = $(".progression-apply", card);
  apply.classList.toggle("is-hidden", preview.id === currentStepId);
  apply.textContent =
    preview.id < currentStepId ? `Step back to Step ${preview.id}` : `Use Step ${preview.id}`;
}

function updatePullupProgressStatus(card) {
  if (card.dataset.progression !== "pullup" || card.dataset.progressionCounts !== "true") return;
  const stepId = Number($(".progression-select", card).value);
  const performance = $(".progression-performance-qualified", card).checked;
  const recovery = $(".progression-recovery-qualified", card).checked;
  const successful = pullupSuccessfulSessions(card);
  const status = $(".progression-status", card);
  if (performance && !recovery) {
    status.textContent = "Performance logged · morning check pending";
    status.dataset.ready = "false";
  } else if (successful >= 2) {
    status.textContent =
      stepId === PULL_UP_STEPS.length ? "Goal step confirmed · keep building clean reps" : "2 of 2 · ready for the next step";
    status.dataset.ready = "true";
  } else {
    status.textContent = `${successful} of 2 successful sessions`;
    status.dataset.ready = "false";
  }
  renderPullupRoadmap(card, Number($(".progression-range", card).value));
}

function applyPullupStep(card, exercise, step, resetSets = false) {
  const isOptional = Boolean(exercise.optional);
  const workingSets = isOptional ? Math.min(2, step.sets) : step.sets;
  card.dataset.progressionStep = step.id;
  card.dataset.defaultSets = workingSets;
  $(".exercise-prescription", card).textContent = isOptional
    ? `Optional technique practice · first ${workingSets} sets of ${step.label}`
    : step.prescription;
  if (resetSets) {
    const measurement = $(".measurement-select", card);
    measurement.value = step.measurement;
    state.exerciseConfigs[exerciseConfigKey(exercise.id)] = step.measurement;
    renderSetRows(card, step.measurement, Array.from({ length: workingSets }, () => ({})));
  }
}

function setupPullupGuide(card, exercise, savedExercise) {
  const guide = $(".exercise-guide", card);
  guide.classList.remove("is-hidden");
  card.dataset.progression = "pullup";
  card.dataset.progressionCounts = String(!exercise.optional);

  const stepSelect = $(".progression-select", card);
  const selectedStep = getPullupStep(savedExercise?.progressionStep ?? state.settings.pullupStep);
  stepSelect.value = selectedStep.id;

  const progressionCheck = $(".progression-check", card);
  progressionCheck.classList.toggle("is-hidden", Boolean(exercise.optional));
  const qualification = pullupQualification(savedExercise);
  const performance = $(".progression-performance-qualified", card);
  const recovery = $(".progression-recovery-qualified", card);
  performance.checked = qualification.performance;
  recovery.checked = qualification.recovery;
  recovery.disabled = selectedDate >= toIsoDate() && !qualification.recovery;
  $(".progression-check-help", card).textContent = "Save your workout, answer a few short questions, and check recovery when you return. Recommendations use your actual sets.";
  $(".progression-coach", card).addEventListener("click", () => openCoaching(workoutLogKey(selectedDate), exercise.id));
  applyPullupStep(card, exercise, selectedStep);
  renderPullupRoadmap(card, selectedStep.id);
  updatePullupProgressStatus(card);

  $(".progression-range", card).addEventListener("input", (event) => {
    renderPullupRoadmap(card, Number(event.target.value));
  });
  $(".progression-apply", card).addEventListener("click", () => {
    const step = getPullupStep($(".progression-range", card).value);
    const hasEnteredSets = collectSetRows(card).some(hasEnteredSetValues);
    if (
      hasEnteredSets &&
      !window.confirm(`Changing to ${step.label} will clear the sets entered on this workout. Continue?`)
    ) {
      renderPullupRoadmap(card, Number(stepSelect.value));
      return;
    }
    state.settings.pullupStep = step.id;
    stepSelect.value = step.id;
    performance.checked = false;
    recovery.checked = false;
    recovery.disabled = selectedDate >= toIsoDate();
    applyPullupStep(card, exercise, step, true);
    renderPullupRoadmap(card, step.id);
    updatePullupProgressStatus(card);
    persistState();
    markWorkoutDirty();
    updateSessionProgress();
  });
  performance.addEventListener("change", () => updatePullupProgressStatus(card));
  recovery.addEventListener("change", () => updatePullupProgressStatus(card));
}

function setupExerciseGuidance(card, exercise) {
  const guide =
    exercise.guidance ||
    (activePlan.id === BUILT_IN_PLAN.id ? EXERCISE_GUIDANCE[exercise.id] : undefined);
  if (!guide) return;
  const details = $(".form-guide", card);
  details.classList.remove("is-hidden");
  ["setup", "action", "watch"].forEach((key) => {
    $(`[data-guidance="${key}"]`, details).textContent = guide[key];
  });
  const option = $(".form-guide-option", details);
  details.classList.toggle("has-alternative", Boolean(guide.option));
  option.classList.toggle("is-hidden", !guide.option);
  $(".form-guide summary small", details).textContent = "Setup · movement · watch";
  if (guide.option) {
    $(".form-guide summary small", details).textContent = "Setup · movement · alternative available";
    details.classList.add("has-alternative");
    option.classList.remove("is-hidden");
    $('[data-guidance="option"]', option).textContent = guide.option;
  }
}

function exerciseVariants(exercise) {
  const alternatives =
    activePlan.id === BUILT_IN_PLAN.id ? EXERCISE_ALTERNATIVES[exercise.id] || [] : [];
  return [
    {
      id: exercise.id,
      name: exercise.name,
      prescription: activePrescription(exercise),
      sets: exercise.sets,
      measurement: exercise.measurement,
      original: true,
    },
    ...alternatives,
  ];
}

function applyExerciseVariant(card, exercise, variant, { resetSets = false } = {}) {
  setupExerciseGuidance(card, EXERCISE_GUIDANCE[variant.id] ? { id: variant.id } : exercise);
  card.dataset.variantId = variant.id;
  card.dataset.variantName = variant.name;
  if (variant.equipment) {
    $(".equipment-select", card).value = variant.id;
    if (variant.id !== exercise.id) card.dataset.equipment = variant.equipment;
    else delete card.dataset.equipment;
  }
  card.dataset.defaultSets = variant.sets;
  $(".exercise-name", card).textContent = variant.name;
  $(".exercise-prescription", card).textContent = variant.prescription;
  const isAlternative = !variant.original && !variant.equipment;
  card.classList.toggle("has-selected-alternative", isAlternative);
  const selectedTag = $(".selected-alternative-tag", card);
  selectedTag?.classList.toggle("is-hidden", !isAlternative);

  $$(".alternative-choice", card).forEach((button) => {
    const selected = button.dataset.variantId === variant.id;
    button.classList.toggle("is-selected", selected);
    button.setAttribute("aria-pressed", String(selected));
  });

  if (resetSets) {
    const select = $(".measurement-select", card);
    select.value = variant.measurement;
    renderSetRows(card, variant.measurement, Array.from({ length: variant.sets }, () => ({})));
  }
}

function confirmVariantChange(current, next) {
  const dialog = $("#variant-dialog");
  $("#variant-detail").textContent =
    `Switching to ${next} clears the sets entered for ${current} in this workout. Other dates stay unchanged.`;
  dialog.returnValue = "keep";
  return new Promise(resolve => {
    dialog.addEventListener("close", () => resolve(dialog.returnValue === "switch"), { once: true });
    dialog.showModal();
  });
}

function setupExerciseAlternatives(card, exercise, savedExercise) {
  async function changeVariant(variant) {
    if (card.dataset.variantId === variant.id) return true;
    if (collectSetRows(card).some(hasEnteredSetValues)) {
      const confirmed = await confirmVariantChange(card.dataset.variantName, variant.name);
      if (!confirmed || !card.isConnected) return false;
    }
    applyExerciseVariant(card, exercise, variant, { resetSets: true });
    updatePreviousExerciseState(card, exercise);
    if (exercise.id === "trap-bar-deadlift") applyThursdaySelection();
    markWorkoutDirty();
    updateSessionProgress();
    showToast(`${variant.name} selected for this workout.`);
    return true;
  }

  // For equipment choices, the setup determines the fields and history together.
  if (activePlan.id === BUILT_IN_PLAN.id && exercise.recordingId) {
    const options = equipmentChoices(exercise, savedExercise);
    const select = $(".equipment-select", card);
    $(".measurement-select", card).closest("label").classList.add("is-hidden");
    select.closest("label").classList.remove("is-hidden");
    select.setAttribute("aria-label", `Equipment for ${exercise.name.split(" · ")[0]}`);
    for (const option of options) select.add(new Option(option.equipment, option.id));
    select.addEventListener("change", () => {
      const choice = options[select.selectedIndex];
      // Keep the displayed setup and its inputs in sync until the user confirms.
      select.value = card.dataset.variantId;
      void changeVariant(choice);
    });
    return options.find(option => option.id === savedExercise?.variantId) || options[0];
  }

  const variants = exerciseVariants(exercise);
  if (variants.length === 1) return null;

  const picker = $(".alternative-picker", card);
  const toggle = $(".alternatives-button", card);
  const choices = $(".alternative-choices", card);
  toggle.classList.remove("is-hidden");
  choices.replaceChildren();

  variants.forEach((variant) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "alternative-choice";
    button.dataset.variantId = variant.id;
    button.setAttribute("aria-pressed", "false");
    button.innerHTML = `
      <span>${escapeHtml(variant.original ? "PLANNED EXERCISE" : "ALTERNATIVE")}</span>
      <strong>${escapeHtml(variant.name)}</strong>
      <small>${escapeHtml(variant.prescription)}</small>
    `;
    button.addEventListener("click", async () => {
      if (!(await changeVariant(variant))) return;
      picker.classList.add("is-hidden");
      toggle.setAttribute("aria-expanded", "false");
    });
    choices.append(button);
  });

  toggle.addEventListener("click", () => {
    const opening = picker.classList.contains("is-hidden");
    picker.classList.toggle("is-hidden", !opening);
    toggle.setAttribute("aria-expanded", String(opening));
  });

  return variants.find((variant) => variant.id === savedExercise?.variantId) || variants[0];
}

function exerciseHistory(card, exercise) {
  const history = findExerciseHistory(
    state.workoutLogs, exercise.id, selectedDate, activePlan.id,
    state.workoutDrafts, card.dataset.variantId,
  );
  // A Nordic session recorded under the leaked default may have reps but no load.
  // Keep its reps usable without reintroducing the empty weight field on import.
  if (activePlan.id !== "form-flow" || card.dataset.variantId !== "assisted-nordic" ||
      (state.exerciseConfigs[exercise.id] || exercise.measurement) !== "reps") return history;
  return history.map(entry => entry.measurement === "weight_reps" &&
    entry.sets.every(set => set.weight == null || set.weight === "")
    ? { ...entry, measurement: "reps" } : entry);
}

function closeExerciseHistory(card, { focus = false } = {}) {
  $(".exercise-history-picker", card).classList.add("is-hidden");
  $(".load-previous", card).setAttribute("aria-expanded", "false");
  if (focus) $(".load-previous", card).focus();
}

function updatePreviousExerciseState(card, exercise) {
  const previous = exerciseHistory(card, exercise)[0];
  const previousLine = $(".previous-line", card);
  const loadPrevious = $(".load-previous", card);
  delete card.dataset.previousImportSnapshot;
  delete card.dataset.previousImportDate;
  loadPrevious.textContent = "Use last";
  closeExerciseHistory(card);
  previousLine.textContent = previous
    ? `Last: ${formatDate(previous.date)} · ${summarizeSetPreview(previous.measurement, previous.sets)}`
    : "No earlier log for this exercise variation.";
  loadPrevious.disabled = !previous;
  return previous;
}

function previousImportSnapshot(card) {
  return JSON.stringify({
    measurement: $(".measurement-select", card).value,
    sets: collectSetRows(card),
    performance: $(".progression-performance-qualified", card)?.checked || false,
    recovery: $(".progression-recovery-qualified", card)?.checked || false,
  });
}

function hasEnteredSetValues(set) {
  return Number.isFinite(set?.retainedWeight) || hasSetContent(set);
}

function loadExerciseHistoryEntry(card, exercise, earlier) {
  const snapshot = previousImportSnapshot(card);
  const changed = card.dataset.previousImportSnapshot
    ? snapshot !== card.dataset.previousImportSnapshot
    : collectSetRows(card).some(hasEnteredSetValues) ||
      $(".progression-performance-qualified", card)?.checked ||
      $(".progression-recovery-qualified", card)?.checked;
  if (changed && !window.confirm("Replace the values entered for this exercise with this workout’s last set? Completion and RIR/RPE will be cleared.")) {
    return false;
  }
  const todaySetCount = $(".set-list", card).children.length || Number(card.dataset.defaultSets);
  // An import fills this session. Only explicitly choosing Measure changes the default.
  $(".measurement-select", card).value = earlier.measurement;
  renderSetRows(card, earlier.measurement, preparePreviousSets(earlier.sets, todaySetCount, earlier.measurement));
  clearImportedCompletion(card);
  card.dataset.previousImportSnapshot = previousImportSnapshot(card);
  card.dataset.previousImportDate = earlier.date;
  $(".load-previous", card).textContent = "Load more";
  $(".previous-line", card).textContent = `Loaded: ${formatDate(earlier.date)} · ${summarizeSetPreview(earlier.measurement, preparePreviousSets(earlier.sets, 1, earlier.measurement))}`;
  closeExerciseHistory(card, { focus: true });
  markWorkoutDirty();
  showToast(`${card.dataset.variantName || exercise.name} · Last set from ${formatDate(earlier.date)} loaded into ${todaySetCount} sets. Check each set when done.`);
  updateSessionProgress();
  return true;
}

function openExerciseHistory(card, exercise) {
  const picker = $(".exercise-history-picker", card);
  const choices = $(".exercise-history-choices", card);
  choices.replaceChildren();
  const older = exerciseHistory(card, exercise).slice(1);
  $(".exercise-history-empty", card).classList.toggle("is-hidden", older.length > 0);
  older.forEach((entry) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "exercise-history-choice";
    button.setAttribute("aria-pressed", String(entry.date === card.dataset.previousImportDate));
    const date = document.createElement("strong");
    date.textContent = formatDate(entry.date, { year: "numeric", month: "short", day: "numeric" });
    const summary = document.createElement("span");
    summary.textContent = `Last set: ${summarizeSetPreview(entry.measurement, preparePreviousSets(entry.sets, 1, entry.measurement))}`;
    button.append(date, summary);
    button.addEventListener("click", () => loadExerciseHistoryEntry(card, exercise, entry));
    choices.append(button);
  });
  picker.classList.remove("is-hidden");
  $(".load-previous", card).setAttribute("aria-expanded", "true");
  (choices.firstElementChild || $(".exercise-history-cancel", card)).focus();
}

function createExerciseCard(exercise, index, savedExercise) {
  const card = $("#exercise-template").content.firstElementChild.cloneNode(true);
  if (exercise.optional) card.dataset.optional = "";
  const pullupStep =
    exercise.progression === "pullup"
      ? getPullupStep(savedExercise?.progressionStep ?? state.settings.pullupStep)
      : null;
  const isLongRunProgression =
    exercise.id === longRunExerciseId() &&
    activePlan.longRuns?.length &&
    (activePlan.id !== BUILT_IN_PLAN.id || Number(state.settings.block) === 1);
  const longRunStage = isLongRunProgression
    ? Math.max(
        1,
        Math.min(
          activePlan.longRuns.length,
          Number(savedExercise?.progressionStage ?? state.settings.longRunWeek) || 1,
        ),
      )
    : null;
  card.dataset.exerciseId = exercise.id;
  if (exercise.recordingId) card.dataset.defaultVariantId = exercise.recordingId;
  card.dataset.defaultSets = pullupStep
    ? exercise.optional
      ? Math.min(2, pullupStep.sets)
      : pullupStep.sets
    : exercise.sets;
  card.dataset.rest = exercise.rest;
  card.dataset.exerciseName = exercise.name;
  card.dataset.category = exercise.category;
  if (longRunStage) card.dataset.longRunStage = longRunStage;

  $(".exercise-number", card).textContent = String(index + 1).padStart(2, "0");
  $(".exercise-name", card).textContent = exercise.name;
  $(".exercise-prescription", card).textContent = pullupStep
    ? pullupStep.prescription
    : longRunStage
      ? `${targetLongRun(longRunStage)} easy · walk breaks allowed`
      : activePrescription(exercise);
  if (activePlan.id === BUILT_IN_PLAN.id && exercise.id === "kneeling-cable-crunch") {
    const cue = document.createElement("b");
    cue.textContent = "Keep hips still. Curl ribs toward pelvis.";
    $(".exercise-prescription", card).append(" · ", cue);
  }
  $(".exercise-tags", card).innerHTML = `
    <span>${escapeHtml(exercise.section || exercise.category)}</span>
    ${exercise.optional ? "<span class=\"tag-optional\">OPTIONAL</span>" : ""}
  `;
  setupExerciseGuidance(card, exercise);

  const selectedVariant = setupExerciseAlternatives(card, exercise, savedExercise);
  if (selectedVariant) applyExerciseVariant(card, exercise, selectedVariant);

  const measurement =
    savedExercise?.measurement ||
    pullupStep?.measurement ||
    (selectedVariant && !selectedVariant.original
      ? selectedVariant.measurement
      : state.exerciseConfigs[exerciseConfigKey(exercise.id)]) ||
    exercise.measurement;
  const select = $(".measurement-select", card);
  Object.entries(MEASUREMENT_TYPES).forEach(([key, config]) => {
    const option = document.createElement("option");
    option.value = key;
    option.textContent = config.label;
    option.selected = key === measurement;
    select.append(option);
  });

  updatePreviousExerciseState(card, exercise);

  const sets = savedExercise?.sets?.length
    ? savedExercise.sets
    : Array.from({ length: Number(card.dataset.defaultSets) }, () => ({}));
  if (exercise.progression === "pullup") setupPullupGuide(card, exercise, savedExercise);
  renderSetRows(card, measurement, sets);

  if (shouldCollapseExerciseByDefault(exercise, savedExercise, window.matchMedia("(max-width: 680px)").matches)) {
    card.classList.add("is-collapsed");
    $(".exercise-toggle", card).setAttribute("aria-expanded", "false");
  }

  $(".exercise-toggle", card).addEventListener("click", (event) => {
    const button = event.currentTarget;
    const collapsed = card.classList.toggle("is-collapsed");
    button.setAttribute("aria-expanded", String(!collapsed));
  });
  select.addEventListener("change", () => {
    const previous = card.dataset.measurement;
    const { sets, removedFields } = changeSetMeasurement(collectSetRows(card, previous), previous, select.value);
    if (removedFields.length && !window.confirm(
      `Switch to ${MEASUREMENT_TYPES[select.value].label}? This will remove the recorded values for ${removedFields.join(", ")}. Cancel to keep them.`,
    )) {
      select.value = previous;
      return;
    }
    if (!card.dataset.variantId || card.dataset.variantId === exercise.id) {
      state.exerciseConfigs[exerciseConfigKey(exercise.id)] = select.value;
    }
    renderSetRows(card, select.value, sets);
    updatePreviousExerciseState(card, exercise);
    markWorkoutDirty();
    void saveWorkoutDraftNow();
    updateSessionProgress();
  });
  $(".load-previous", card).addEventListener("click", () => {
    if (card.dataset.previousImportSnapshot) {
      if ($(".exercise-history-picker", card).classList.contains("is-hidden")) openExerciseHistory(card, exercise);
      else closeExerciseHistory(card);
      return;
    }
    const earlier = exerciseHistory(card, exercise)[0];
    if (earlier) loadExerciseHistoryEntry(card, exercise, earlier);
  });
  $(".exercise-history-cancel", card).addEventListener("click", () => closeExerciseHistory(card, { focus: true }));
  $(".exercise-history-picker", card).addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeExerciseHistory(card, { focus: true });
    }
  });
  $(".copy-first-set", card).addEventListener("click", () => copyFirstSetIntoEmpty(card, select.value));
  $(".add-set", card).addEventListener("click", () => {
    const setList = $(".set-list", card);
    setList.append(createSetRow(select.value, setList.children.length, {}, Number(card.dataset.rest), {
      cardioMetrics: card.dataset.category === "Cardio",
      labels: labelsForCard(card),
    }));
    renderNextSessionTarget(card);
    updateCopyFirstSetButton(card, select.value);
    markWorkoutDirty();
    updateSessionProgress();
  });
  return card;
}

function renderNextSessionTarget(card) {
  const note = $(".next-session-note", card);
  if (!note) return;
  for (const input of $$("[data-accepted-target]", card)) {
    delete input.dataset.acceptedTarget;
    input.placeholder = "";
  }
  const { exerciseId, measurement, variantId, progressionStep } = card.dataset;
  const target = state.settings.nextSessionTargets?.[`${activePlan.id}:${exerciseId}`];
  const saved = state.workoutLogs[workoutLogKey(selectedDate)]?.exercises?.[exerciseId];
  const rows = $$(".set-row", card);
  const newerResult = target && Object.values(state.workoutLogs).some((log) => {
    const exercise = log.exercises?.[exerciseId];
    return log.date > target.sourceDate && log.date < selectedDate && (log.planId || "form-flow") === activePlan.id &&
      exercise?.measurement === target.measurement && (exercise.variantId || exerciseId) === (target.variantId || exerciseId) &&
      exercise.sets?.some((set) => set.completed);
  });
  note.hidden = !target || Boolean(saved) || selectedDate <= target.sourceDate ||
    measurement !== target.measurement || (variantId || exerciseId) !== (target.variantId || exerciseId) ||
    (Boolean(target.progressionStep) && Number(progressionStep) !== Number(target.progressionStep)) || Boolean(newerResult) ||
    (Array.isArray(target.perSetReps) && rows.length !== target.perSetReps.length);
  if (note.hidden) return;
  note.textContent = `Next-session plan: ${target.title}. ${target.detail}`;
  if (!["weight", "assistance"].includes(target.field) || !Number.isFinite(target.value) || target.value < 0) return;
  note.textContent += " Check a set to log the suggested values, or enter your own.";
  rows.forEach((row, index) => {
    const reps = Array.isArray(target.perSetReps) ? target.perSetReps[index] : target.reps;
    for (const input of $$("[data-field]", row)) {
      const field = input.dataset.field;
      const value = field === target.field ? target.value : field === "reps" && Number.isInteger(reps) && reps > 0 ? reps : null;
      if (value === null) continue;
      input.dataset.acceptedTarget = String(value);
      input.placeholder = input.dataset.acceptedTarget;
    }
  });
}

function renderLoadGuidance(card) {
  const guide = $(".load-guidance", card);
  if (!guide) return;
  const copy = loadGuidance({
    id: card.dataset.exerciseId,
    name: card.dataset.exerciseName,
    variantId: card.dataset.variantId,
    measurement: card.dataset.measurement,
  }, { builtIn: activePlan.id === BUILT_IN_PLAN.id });
  guide.hidden = !copy;
  $("p", guide).textContent = copy;
}

function labelsForCard(card) {
  if (activePlan.id !== BUILT_IN_PLAN.id) return {};
  return recordingLabels(card.dataset.variantId || card.dataset.exerciseId);
}

function renderSetRows(card, measurement, sets, options = {}) {
  card.dataset.measurement = measurement;
  const setList = $(".set-list", card);
  setList.replaceChildren();
  const rowOptions = {
    cardioMetrics: card.dataset.category === "Cardio" || card.classList.contains("extra-activity-card"),
    labels: labelsForCard(card),
    ...options,
  };
  sets.forEach((set, index) =>
    setList.append(createSetRow(measurement, index, set, Number(card.dataset.rest), rowOptions)),
  );
  renderLoadGuidance(card);
  renderNextSessionTarget(card);
  updateCopyFirstSetButton(card, measurement);
}

function clearImportedCompletion(card) {
  $$(".set-row", card).forEach((row) => {
    $(".set-done input", row).checked = false;
    row.classList.remove("is-done");
  });

  const performance = $(".progression-performance-qualified", card);
  const recovery = $(".progression-recovery-qualified", card);
  if (performance) performance.checked = false;
  if (recovery) recovery.checked = false;
  if (card.dataset.progression === "pullup") updatePullupProgressStatus(card);
}

function repeatableFields(measurement) {
  return MEASUREMENT_TYPES[measurement].fields.filter((field) => !["rir", "rpe"].includes(field.key));
}

function fillEmptySetFields(row, fields, source) {
  let filled = 0;
  for (const { key } of fields) {
    const input = $(`[data-field="${key}"]`, row);
    const value = source[key];
    if (input && input.value === "" && !input.validity.badInput && value !== "" && value != null) {
      input.value = value;
      filled++;
    }
  }
  return filled;
}

function updateCopyFirstSetButton(card, measurement) {
  const button = $(".copy-first-set", card);
  if (!button) return;
  button.disabled = repeatableFields(measurement).length === 0 || $$(".set-row", card).length < 2;
}

function copyFirstSetIntoEmpty(card, measurement) {
  const rows = $$(".set-row", card);
  const fields = repeatableFields(measurement);
  if (rows.length < 2 || !fields.length) return;
  const source = rows[0];
  const sourceValues = Object.fromEntries(
    fields.map((field) => [field.key, $(`[data-field="${field.key}"]`, source)?.value ?? ""]),
  );
  if (!Object.values(sourceValues).some((value) => value !== "")) {
    showToast("Enter set 1 first, then fill the remaining sets.", "error");
    return;
  }
  const copied = rows.slice(1).reduce((count, row) => count + fillEmptySetFields(row, fields, sourceValues), 0);
  if (!copied) {
    showToast("The remaining sets already have values.");
    return;
  }
  markWorkoutDirty();
  showToast("Set 1 values filled into empty sets.");
}

const EFFORT_CHOICES = [
  { value: 2, face: "🙂", label: "Very easy" },
  { value: 4, face: "😐", label: "Comfortable" },
  { value: 6, face: "😮‍💨", label: "Hard but manageable" },
  { value: 8, face: "😣", label: "Very hard" },
  { value: 10, face: "🥵", label: "Maximum effort" },
];

function effortFace(value) {
  return value === "" ? "—" : (EFFORT_CHOICES.find((choice) => Number(value) <= choice.value)?.face ?? "🥵");
}

function createEffortField(index, values) {
  const field = document.createElement("div");
  field.className = "set-field effort-field";
  field.innerHTML = `<span>Effort</span><input type="hidden" data-field="rpe">
    <button type="button" class="effort-trigger" aria-haspopup="dialog"></button>`;
  const input = $("input", field);
  const trigger = $("button", field);
  input.value = values.rpe ?? "";
  const refresh = () => {
    trigger.textContent = input.value === "" ? "＋" : `${effortFace(input.value)} ${input.value}`;
    trigger.setAttribute("aria-label", `Effort, set ${index + 1}: ${input.value === "" ? "not recorded" : `RPE ${input.value}`}`);
  };
  input.addEventListener("input", refresh);
  trigger.addEventListener("click", () => {
    const dialog = document.createElement("dialog");
    dialog.className = "effort-dialog";
    dialog.setAttribute("aria-label", `Effort, set ${index + 1}`);
    dialog.innerHTML = `<button type="button" class="effort-close" aria-label="Close effort picker">×</button>
      <h2>How hard did it feel?</h2>
      <div class="effort-face" aria-hidden="true"></div>
      <p class="effort-status" aria-live="polite"></p>
      <div class="effort-options">${EFFORT_CHOICES.map((choice) => `<button type="button" data-effort="${choice.value}" aria-pressed="false"><span aria-hidden="true">${choice.face}</span><span>${choice.label}</span><small>RPE ${choice.value}</small></button>`).join("")}</div>
      <details><summary>Enter an exact RPE</summary><label>RPE (0–10)<select class="effort-exact"><option value="">Not recorded</option>${Array.from({ length: 11 }, (_, i) => `<option value="${i}">${i}</option>`).join("")}</select></label></details>
      <button type="button" class="effort-clear">Clear effort</button>`;
    const render = () => {
      $(".effort-face", dialog).textContent = effortFace(input.value);
      $(".effort-status", dialog).textContent = input.value === "" ? "Not recorded" : `RPE ${input.value} · applied`;
      $(".effort-exact", dialog).value = input.value;
      $$("[data-effort]", dialog).forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.effort === input.value)));
      $(".effort-clear", dialog).disabled = input.value === "";
    };
    const apply = (value) => {
      input.value = value;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      render();
      const face = $(".effort-face", dialog);
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        face.animate([{ transform: "scale(.8)" }, { transform: "scale(1)" }], { duration: 180 });
      }
    };
    $$("[data-effort]", dialog).forEach((button) => button.addEventListener("click", () => apply(button.dataset.effort)));
    $(".effort-exact", dialog).addEventListener("change", (event) => apply(event.target.value));
    $(".effort-clear", dialog).addEventListener("click", () => apply(""));
    $(".effort-close", dialog).addEventListener("click", () => dialog.close());
    dialog.addEventListener("close", () => { dialog.remove(); trigger.focus(); });
    document.body.append(dialog);
    render();
    dialog.showModal();
  });
  refresh();
  return field;
}

function createSetField(field, index, values) {
  if (field.key === "rpe") return createEffortField(index, values);
  const label = document.createElement("label");
  label.className = "set-field";
  label.innerHTML = `
    <span>${field.label}</span>
    <div>
      <input type="number" data-field="${field.key}"
        min="${field.min ?? ""}" max="${field.max ?? ""}" step="${field.step ?? "any"}"
        inputmode="${["reps", "rir"].includes(field.key) ? "numeric" : "decimal"}" enterkeyhint="next" aria-label="${field.label}, set ${index + 1}" />
      ${field.unit ? `<small>${field.unit}</small>` : ""}
    </div>
  `;
  const input = $("input", label);
  input.value = values[field.key] ?? "";
  // A whole-metre carry can have more precision than a cardio distance increment.
  if (field.key === "distance" && input.validity.stepMismatch) input.step = "any";
  return label;
}

function createSetRow(measurement, index, values, restSeconds, options = {}) {
  const row = document.createElement("div");
  row.className = "set-row";
  row.classList.toggle("is-check-only", MEASUREMENT_TYPES[measurement].fields.length === 0);
  row.dataset.setIndex = index;
  if (Number.isFinite(values.retainedWeight)) row.dataset.retainedWeight = values.retainedWeight;
  row.style.setProperty("--field-count", MEASUREMENT_TYPES[measurement].fields.length);

  const done = document.createElement("label");
  done.className = "set-done";
  const rowLabel = options.rowLabel || (measurement === "completion" ? `Round ${index + 1}` : index + 1);
  done.innerHTML = `
    <input type="checkbox" aria-label="Mark set ${index + 1} complete" ${values.completed ? "checked" : ""} />
    <span>${escapeHtml(rowLabel)}</span>
  `;
  done.querySelector("input").addEventListener("change", (event) => {
    row.classList.toggle("is-done", event.target.checked);
    if (event.target.checked) {
      for (const field of $$("[data-accepted-target]", row)) {
        if (!field.value && !field.validity.badInput) field.value = field.dataset.acceptedTarget;
      }
    }
    if (event.target.checked && restSeconds > 0) setTimer(restSeconds, true);
    markWorkoutDirty();
    updateSessionProgress();
  });
  row.classList.toggle("is-done", Boolean(values.completed));
  row.append(done);

  MEASUREMENT_TYPES[measurement].fields.forEach((field) => {
    const label = options.labels?.[field.key] || field.label;
    row.append(createSetField({ ...field, label }, index, values));
  });

  const optionalFields = optionalCardioFields(measurement);
  const hasSavedMetrics = optionalFields.some((field) => values[field.key] !== undefined && values[field.key] !== null && values[field.key] !== "");
  if (optionalFields.length && (options.cardioMetrics || hasSavedMetrics)) {
    row.classList.add("has-cardio-metrics");
    const details = document.createElement("details");
    details.className = "cardio-metrics";
    details.open = hasSavedMetrics;
    const summary = document.createElement("summary");
    summary.textContent = "Machine & wearable metrics";
    const hint = document.createElement("p");
    hint.textContent = "Optional · enter the readings for this set or session. Leave anything you don’t track blank.";
    const fields = document.createElement("div");
    fields.className = "cardio-metrics-grid";
    optionalFields.forEach((field) => fields.append(createSetField(field, index, values)));
    details.append(summary, hint, fields);
    row.append(details);
  }

  if (options.removable === false) return row;

  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "remove-set";
  remove.setAttribute("aria-label", `Remove set ${index + 1}`);
  remove.textContent = "×";
  remove.addEventListener("click", () => {
    const list = row.parentElement;
    if (list.children.length <= 1) {
      delete row.dataset.retainedWeight;
      $$("input", row).forEach((input) => {
        if (input.type === "checkbox") input.checked = false;
        else {
          input.value = "";
          if (input.dataset.field === "rpe") input.dispatchEvent(new Event("input"));
        }
      });
      row.classList.remove("is-done");
    } else {
      row.remove();
      [...list.children].forEach((item, itemIndex) => {
        item.dataset.setIndex = itemIndex;
        $(".set-done span", item).textContent = measurement === "completion" ? `Round ${itemIndex + 1}` : itemIndex + 1;
      });
    }
    const card = list.closest(".exercise-card");
    if (card) {
      renderNextSessionTarget(card);
      updateCopyFirstSetButton(card, measurement);
    }
    markWorkoutDirty();
    updateSessionProgress();
  });
  row.append(remove);
  return row;
}

function summarizeSetPreview(measurement, sets = []) {
  if (!sets.length) return "no sets";
  if (measurement === "completion") {
    return `${sets.filter((set) => set.completed).length} / ${sets.length} rounds`;
  }
  const reusableFields = MEASUREMENT_TYPES[measurement].fields
    .map((field) => field.key)
    .filter((key) => key !== "rir" && key !== "rpe");
  const previewFields = EXTRA_ACTIVITY_MEASUREMENTS.includes(measurement)
    ? measurementFields(measurement).map((field) => field.key)
    : reusableFields;
  const set = sets.findLast((candidate) =>
    previewFields.some(
      (key) => candidate?.[key] !== undefined && candidate[key] !== null && candidate[key] !== "",
    ),
  ) || {};
  if (EXTRA_ACTIVITY_MEASUREMENTS.includes(measurement)) return summarizeCardioSet(set);
  const value = (key) => set[key] === "" || set[key] == null ? "—" : set[key];
  if (measurement === "weight_reps") return `${value("weight")} kg × ${value("reps")}`;
  if (measurement === "weight_distance") return `${value("weight")} kg × ${value("distance")} m`;
  if (measurement === "assisted_reps") return `${value("assistance")} kg assist × ${value("reps")}`;
  if (measurement === "reps") return `${value("reps")} reps`;
  return `${value("distance")} km`;
}

function collectSetRows(card, measurementOverride = "") {
  const measurement = measurementOverride || $(".measurement-select", card).value;
  const fields = measurementFields(measurement);
  return $$(".set-row", card).map((row) => {
    const set = { completed: $(".set-done input", row).checked };
    if (row.dataset.retainedWeight !== undefined) set.retainedWeight = Number(row.dataset.retainedWeight);
    fields.forEach((field) => {
      const input = $(`[data-field="${field.key}"]`, row);
      if (!input) return;
      set[field.key] = input.value === "" ? "" : Number(input.value);
    });
    return set;
  });
}

function collectWorkoutRecord() {
  const dayKey = dateToDayKey(selectedDate);
  const exercises = {};
  const exerciseChoices = {};
  $$(".exercise-card", els.exerciseList).forEach((card) => {
    const sets = collectSetRows(card);
    if (card.dataset.variantId && card.dataset.variantId !== card.dataset.exerciseId &&
        card.dataset.variantId !== card.dataset.defaultVariantId) {
      exerciseChoices[card.dataset.exerciseId] = card.dataset.variantId;
    }
    if (sets.some(hasEnteredSetValues)) {
      const exerciseLog = {
        name: card.dataset.variantName || card.dataset.exerciseName,
        measurement: $(".measurement-select", card).value,
        sets,
      };
      if (card.dataset.equipment) exerciseLog.equipment = card.dataset.equipment;
      if (card.dataset.variantId && card.dataset.variantId !== card.dataset.exerciseId) {
        exerciseLog.variantId = card.dataset.variantId;
        exerciseLog.variantName = card.dataset.variantName;
      }
      if (card.dataset.progression === "pullup") {
        exerciseLog.progressionStep = Number($(".progression-select", card).value);
        exerciseLog.progressionPerformanceQualified =
          card.dataset.progressionCounts === "true" && $(".progression-performance-qualified", card).checked;
        exerciseLog.progressionRecoveryQualified =
          card.dataset.progressionCounts === "true" && $(".progression-recovery-qualified", card).checked;
        exerciseLog.progressionQualified =
          exerciseLog.progressionPerformanceQualified && exerciseLog.progressionRecoveryQualified;
      }
      if (card.dataset.longRunStage) exerciseLog.progressionStage = Number(card.dataset.longRunStage);
      exerciseLog.coachingPlan = coachingPlanFor(card, exerciseLog);
      const previous = state.workoutLogs[workoutLogKey(selectedDate)]?.exercises?.[card.dataset.exerciseId];
      if (previous?.coaching && JSON.stringify(previous.sets) === JSON.stringify(sets) &&
        previous.measurement === exerciseLog.measurement && previous.variantId === exerciseLog.variantId &&
        previous.progressionStep === exerciseLog.progressionStep) exerciseLog.coaching = previous.coaching;
      if (exerciseLog.coachingPlan?.kind === "pullup") {
        exerciseLog.progressionPerformanceQualified = guidedPerformanceQualified(exerciseLog);
        exerciseLog.progressionRecoveryQualified = selectedDate < toIsoDate() && recoveryReadiness(state.workoutLogs[workoutLogKey(selectedDate)]?.response) === "yes";
        exerciseLog.progressionQualified = exerciseLog.progressionPerformanceQualified && exerciseLog.progressionRecoveryQualified;
      }
      exercises[card.dataset.exerciseId] = exerciseLog;
    }
  });
  const warmup = $$("[data-warmup-index]", els.warmupList).map((input) => input.checked);
  const extraActivities = collectExtraActivities();
  return {
    date: selectedDate,
    dayKey,
    planId: activePlan.id,
    warmup,
    ...(Object.keys(exerciseChoices).length ? { exerciseChoices } : {}),
    exercises,
    extraActivities,
    response: {
      ...(state.workoutLogs[workoutLogKey(selectedDate)]?.response || currentLog()?.response || {}),
      scaleVersion: 2,
      painDuring: selectedResponseRating("painDuring"),
      painLater: $('[data-response-question="painLater"]').classList.contains("is-hidden")
        ? (state.workoutLogs[workoutLogKey(selectedDate)]?.response?.painLater ?? currentLog()?.response?.painLater ?? "") : selectedResponseRating("painLater"),
      painNext: $('[data-response-question="painNext"]').classList.contains("is-hidden")
        ? (state.workoutLogs[workoutLogKey(selectedDate)]?.response?.painNext ?? currentLog()?.response?.painNext ?? "") : selectedResponseRating("painNext"),
      notes: els.sessionNotes.value.trim(),
    },
    updatedAt: new Date().toISOString(),
  };
}

async function saveWorkoutDraftNow() {
  clearTimeout(draftSaveTimer);
  draftSaveTimer = null;
  // A draft must not snapshot a provisional final record before it commits or rolls back.
  if (finalSavePending) await finalSavePending;
  if (!workoutDirty || (storageMode === "encrypted" && !vaultKey)) return saveQueue;

  const revision = draftRevision;
  const key = workoutLogKey(selectedDate);
  state.workoutDrafts[key] = {
    ...collectWorkoutRecord(),
    draftedAt: new Date().toISOString(),
  };
  updateSaveAction(state.workoutDrafts[key], true);
  const saved = await persistState();
  const current = revision === draftRevision && key === workoutLogKey(selectedDate);
  if (saved && current) {
    workoutDirty = false;
    setSaveStatus(storageMode === "encrypted" ? "Encrypted draft saved" : "Draft saved on this device", "saved");
  } else if (!saved && current) {
    setSaveStatus("Draft not saved · keep this page open", "error");
  }
  return saved;
}

async function saveWorkout() {
  if (finalSavePending) return finalSavePending;
  const invalidMetric = $$(".has-cardio-metrics input[type=number]").find((input) =>
    input.validity.badInput || input.validity.rangeUnderflow || input.validity.rangeOverflow,
  );
  if (invalidMetric) {
    const details = invalidMetric.closest("details");
    if (details) details.open = true;
    invalidMetric.reportValidity();
    invalidMetric.focus();
    showToast("Check the highlighted cardio reading before saving.", "error");
    return;
  }
  const record = collectWorkoutRecord();
  const kind = workoutRecordKind(record);
  if (kind === "empty") {
    showToast("Log activity or add a day note before saving.", "error");
    return;
  }
  clearTimeout(draftSaveTimer);
  draftSaveTimer = null;
  draftRevision += 1;
  workoutDirty = false;
  const key = workoutLogKey(selectedDate);
  const previousLog = state.workoutLogs[key];
  const previousDraft = state.workoutDrafts[key];
  const revision = draftRevision;
  state.workoutLogs[key] = { ...record, savedAt: new Date().toISOString() };
  delete state.workoutDrafts[key];
  finalSavePending = persistState().then((saved) => {
    if (saved) {
      savedThisVisit.add(key);
      showToast(kind === "note" ? "Day note saved on this device." : "Workout saved on this device.");
      // Keep edits made during the write on screen; their normal autosave will make a new draft.
      if (revision === draftRevision && key === workoutLogKey(selectedDate)) {
        renderToday();
        if (Object.values(record.exercises).some((exercise) => exercise.coachingPlan && exercise.sets.some((set) => set.completed))) openCoaching(key);
      }
    } else {
      if (previousLog) state.workoutLogs[key] = previousLog;
      else delete state.workoutLogs[key];
      if (previousDraft) state.workoutDrafts[key] = previousDraft;
      if (key === workoutLogKey(selectedDate)) {
        workoutDirty = true;
        setSaveStatus("Workout not saved · keep this page open and retry or export a backup", "error");
      }
    }
    return saved;
  }).finally(() => {
    finalSavePending = null;
    updateSaveAction(collectWorkoutRecord(), workoutDirty || Boolean(state.workoutDrafts[workoutLogKey(selectedDate)]));
  });
  updateSaveAction(record, true);
  setSaveStatus(kind === "note" ? "Saving day note…" : "Saving workout…", "saving");
  return finalSavePending;
}

async function selectWorkoutDate(nextDate) {
  await saveWorkoutDraftNow();
  // A failed write or an edit made during the write must not be discarded by renderToday().
  if (workoutDirty) {
    els.trainingDate.value = selectedDate;
    return false;
  }
  selectedDate = nextDate;
  renderToday();
  return true;
}

function selectedResponseRating(key) {
  const selected = $(`input[name="response-${key}"]:checked`);
  return selected ? Number(selected.value) : "";
}

function updateResponseDescription(key) {
  const value = selectedResponseRating(key);
  const description = $(`[data-response-description="${key}"]`);
  const option = RESPONSE_SCALE.find((item) => item.value === value);
  description.textContent = option?.description || "No response selected.";
  description.dataset.rating = option?.value ?? "";
}

function renderResponseScales() {
  ["painDuring", "painLater", "painNext"].forEach((key) => {
    const options = $(`[data-response-options="${key}"]`);
    options.replaceChildren();
    RESPONSE_SCALE.forEach((item) => {
      const label = document.createElement("label");
      label.className = "response-option";
      label.innerHTML = `
        <input type="radio" name="response-${key}" value="${item.value}" />
        <span class="response-choice" data-rating="${item.value}">
          <span class="response-face" aria-hidden="true">${item.face}</span>
          <strong>${escapeHtml(item.label)}</strong>
        </span>
      `;
      $("input", label).addEventListener("change", () => updateResponseDescription(key));
      options.append(label);
    });
  });
}

function loadResponseFields(log) {
  ["painDuring", "painLater", "painNext"].forEach((key) => {
    $$(`input[name="response-${key}"]`).forEach((input) => {
      input.checked = false;
    });
    const rating = normalizeResponseRating(log?.response?.[key], log?.response?.scaleVersion);
    const input = rating === "" ? null : $(`input[name="response-${key}"][value="${rating}"]`);
    if (input) input.checked = true;
    updateResponseDescription(key);
  });
  els.sessionNotes.value = log?.response?.notes ?? "";
  ["painLater", "painNext"].forEach((key) => {
    const existing = normalizeResponseRating(log?.response?.[key], log?.response?.scaleVersion) !== "";
    $(`[data-response-question="${key}"]`).classList.toggle("is-hidden", !existing);
  });
  $(".recovery-return-note").textContent = log?.response?.readiness === "yes" ? "Recovery check saved: joints and usual energy are back to normal." :
    log?.response?.readiness === "no" ? "Recovery check saved: not back to normal yet. Keep the next session easier." :
    "Log what you know now; a blank response stays unknown. We’ll ask about recovery at your next check-in. Use the note for the joint or movement affected. An evening update is optional.";
}

function updateWarmupCount() {
  const inputs = $$(".check-row:not(.is-hidden) [data-warmup-index]", els.warmupList)
    .filter((input) => input.checked || !input.closest("[data-optional]"));
  const complete = inputs.filter((input) => input.checked).length;
  els.warmupCount.textContent = `${complete} / ${inputs.length}`;
  updateSessionProgress();
}

function updateSessionProgress() {
  const checks = [
    ...$$(".exercise-card:not(.is-hidden) .set-row:not(.is-hidden) .set-done input", els.exerciseList)
      .filter((input) => input.checked || !input.closest("[data-optional]")),
    ...$$(".set-done input", els.extraActivityList),
  ];
  const completed = checks.filter((check) => check.checked).length;
  const percentage = checks.length ? Math.round((completed / checks.length) * 100) : 0;
  const count = checks.length
    ? `${completed} of ${checks.length} ${checks.length === 1 ? "set" : "sets"} complete`
    : "No sets planned";
  els.progressValue.textContent = `${percentage}%`;
  els.progressRing.style.setProperty("--progress", `${percentage}%`);
  els.progressRing.setAttribute("aria-valuenow", String(percentage));
  els.progressRing.setAttribute("aria-valuetext", count);
  els.setCount.textContent = count;
}

function loadLastSession() {
  const dayKey = dateToDayKey(selectedDate);
  const previous = findPreviousSession(state.workoutLogs, dayKey, selectedDate, activePlan.id);
  if (!previous) return;

  let filled = 0;
  for (const card of $$(".exercise-card:not(.is-hidden)", els.exerciseList)) {
    const { exerciseId, variantId, measurement, progressionStep, longRunStage } = card.dataset;
    const source = matchingSessionExercises(previous, exerciseId, variantId || exerciseId).find(entry =>
      entry.measurement === measurement &&
      (!progressionStep || Number(progressionStep) === Number(entry.progressionStep)) &&
      (!longRunStage || Number(longRunStage) === Number(entry.progressionStage)),
    );
    if (!source) continue;
    const fields = repeatableFields(measurement);
    $$(".set-row", card).forEach((row, index) => {
      if (source.sets[index] && !row.classList.contains("is-hidden") && !$(".set-done input", row).checked) {
        filled += fillEmptySetFields(row, fields, source.sets[index]);
      }
    });
  }
  if (!filled) {
    showToast("No matching empty set fields to fill from the last session.");
    return;
  }
  markWorkoutDirty();
  showToast(`Filled ${filled} empty ${filled === 1 ? "field" : "fields"} from ${formatDate(previous.date)}.`);
}

function renderWeek() {
  const base = addDays(startOfWeek(new Date()), Number(state.settings.weekOffset || 0) * 7);
  const end = addDays(base, 6);
  $("#week-range").textContent = `${new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(base)} – ${new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(end)}`;
  const cardio = cardioSummaryForWeek(base);
  $("#week-cardio-time").textContent = formatCardioTime(cardio.seconds);
  $("#week-cardio-distance").textContent = formatCardioDistance(cardio.distance);
  $("#week-cardio-sessions").textContent = cardio.sessions;
  $("#week-cardio-extra").textContent = cardio.extraSessions;
  renderLongRunOptions();
  renderLongRunRoadmap();
  const grid = $("#week-grid");
  grid.replaceChildren();
  DAY_KEYS.forEach((dayKey, index) => {
    const day = dayForBlock(activePlan, dayKey, state.settings.block);
    const date = toIsoDate(addDays(base, index));
    const log = state.workoutLogs[workoutLogKey(date)];
    const kind = workoutRecordKind(log);
    const completedSets = completedSetCount(log);
    let status = dayKey === "sunday" ? "REST" : "OPEN";
    if (kind === "note") status = "Day note";
    if (kind === "workout") status = completedSets ? `${completedSets} set${completedSets === 1 ? "" : "s"} logged` : "Saved · 0 sets done";
    const card = document.createElement("button");
    card.type = "button";
    card.className = "week-card";
    card.dataset.tone = day.tone;
    card.dataset.recordKind = kind;
    card.innerHTML = `
      <span class="week-card-day">${escapeHtml(day.short)}<small>${formatDate(date, { month: "short", day: "numeric" })}</small></span>
      <span class="week-card-details">
        <span class="week-card-copy">
          <small>${escapeHtml(day.kicker)}</small>
          <strong>${escapeHtml(day.focus)}</strong>
          <span>${escapeHtml(day.estimate)}</span>
        </span>
        <span class="week-card-status ${kind === "workout" ? "is-logged" : ""}">${status}</span>
      </span>
    `;
    card.addEventListener("click", async () => {
      if (!(await selectWorkoutDate(date))) return;
      switchView("today");
    });
    grid.append(card);
  });
}

function renderLongRunOptions() {
  const select = $("#long-run-week");
  select.replaceChildren();
  const longRuns = activePlan.longRuns || [];
  const available =
    longRuns.length && (activePlan.id !== BUILT_IN_PLAN.id || Number(state.settings.block) === 1);
  $("#long-run-control").classList.toggle("is-hidden", !available);
  const selectedStage = Math.max(
    1,
    Math.min(longRuns.length || 1, Number(longRunPreviewStage ?? state.settings.longRunWeek) || 1),
  );
  longRuns.forEach((distance, index) => {
    const option = document.createElement("option");
    option.value = index + 1;
    option.textContent = `Stage ${index + 1} · ${distance}`;
    option.selected = selectedStage === index + 1;
    select.append(option);
  });
}

function renderLongRunRoadmap() {
  const container = $("#long-run-roadmap-content");
  const runs = activePlan.longRuns || [];
  const available =
    runs.length && (activePlan.id !== BUILT_IN_PLAN.id || Number(state.settings.block) === 1);
  if (!available) {
    container.replaceChildren();
    return;
  }

  const current = Math.max(1, Math.min(runs.length, Number(state.settings.longRunWeek) || 1));
  const preview = Math.max(1, Math.min(runs.length, Number(longRunPreviewStage ?? current) || current));
  longRunPreviewStage = preview;
  const phases = longRunPhases();
  const previewPhase = longRunPhaseForStage(preview);
  const viewedPhase =
    phases.find((phase) => phase.id === Number(longRunViewedPhase)) || previewPhase || phases[0];
  longRunViewedPhase = viewedPhase.id;
  $("#long-run-stage-count").textContent = `Stage ${current} of ${runs.length}`;
  $("#long-run-week").value = String(preview);

  const phaseRail = phases
    .map((phase) => {
      const currentPhase = current >= phase.start && current <= phase.end;
      const phasePast = phase.end < current;
      return `
        <button
          type="button"
          class="long-run-phase ${phase.id === viewedPhase.id ? "is-viewing" : ""}"
          data-long-run-phase="${phase.id}"
          data-status="${currentPhase ? "current" : phasePast ? "past" : "upcoming"}"
          ${currentPhase ? 'aria-current="step"' : ""}
        >
          <span class="long-run-phase-dot">${phasePast ? "✓" : phase.id}</span>
          <strong>${escapeHtml(phase.name)}</strong>
          <small>${phase.start}–${phase.end}</small>
        </button>
      `;
    })
    .join("");

  const milestones = [];
  for (let stage = viewedPhase.start; stage <= viewedPhase.end; stage += 1) {
    const evaluation = longRunEvaluation(stage);
    const target = targetLongRun(stage);
    const recoveryStage = /cutback|recovery/i.test(target);
    milestones.push(`
      <button
        type="button"
        class="long-run-milestone ${stage === preview ? "is-preview" : ""}"
        data-long-run-stage="${stage}"
        data-status="${stage === current ? "current" : evaluation.status}"
        ${stage === current ? 'aria-current="step"' : ""}
      >
        <span>Stage ${stage}</span>
        <strong>${escapeHtml(target)}</strong>
        <small>${recoveryStage ? "RECOVERY" : escapeHtml(evaluation.label)}</small>
      </button>
    `);
  }

  const evaluation = longRunEvaluation(preview);
  const currentEvaluation = longRunEvaluation(current);
  const target = targetLongRun(preview);
  const actual =
    evaluation.distance > 0
      ? `${numberFormatter.format(evaluation.distance)} km${Number.isFinite(evaluation.rpe) ? ` · RPE ${evaluation.rpe}` : ""}`
      : "No attempt recorded";
  const action =
    preview !== current
      ? `<button class="button button-dark" type="button" data-long-run-action="use">Use Stage ${preview}</button>`
      : `
        <button class="button button-secondary" type="button" data-long-run-action="repeat">Repeat Stage ${current}</button>
        <button
          class="button button-dark"
          type="button"
          data-long-run-action="advance"
          ${currentEvaluation.status !== "ready" || current >= runs.length ? "disabled" : ""}
        >${current >= runs.length ? "Roadmap complete" : `Advance to Stage ${current + 1}`}</button>
      `;

  container.innerHTML = `
    <div class="long-run-phase-rail" aria-label="Long-run phases">${phaseRail}</div>
    <div class="long-run-phase-label">
      <span>Viewing ${escapeHtml(viewedPhase.name)}</span>
      <small>Stages ${viewedPhase.start}–${viewedPhase.end}</small>
    </div>
    <div class="long-run-milestones">${milestones.join("")}</div>
    <article class="long-run-stage-detail" data-status="${evaluation.status}">
      <div class="long-run-stage-detail-head">
        <div>
          <span>Stage ${preview}${preview === current ? " · CURRENT" : " · PREVIEW"}</span>
          <h3>${escapeHtml(target)} easy</h3>
        </div>
        <strong>${escapeHtml(longRunStatusCopy(evaluation))}</strong>
      </div>
      <p>${escapeHtml(evaluation.reason)}</p>
      <div class="long-run-stage-facts">
        <span><small>Latest result</small><strong>${escapeHtml(actual)}</strong></span>
        <span><small>Advance when</small><strong>Easy target distance, stable symptoms and normal morning recovery</strong></span>
      </div>
      <div class="long-run-stage-actions">${action}</div>
      <small class="long-run-stage-note">
        Use RPE 4 or below, or confirm conversational effort if RPE is missing. Answer the next morning’s check-in.
        After a break, compare the target with your longest run in the past 30 days before advancing.
      </small>
    </article>
  `;

  $$("[data-long-run-phase]", container).forEach((button) => {
    button.addEventListener("click", () => {
      longRunViewedPhase = Number(button.dataset.longRunPhase);
      const phase = phases.find((item) => item.id === longRunViewedPhase);
      if (phase && (preview < phase.start || preview > phase.end)) longRunPreviewStage = phase.start;
      renderLongRunOptions();
      renderLongRunRoadmap();
    });
  });
  $$("[data-long-run-stage]", container).forEach((button) => {
    button.addEventListener("click", () => {
      longRunPreviewStage = Number(button.dataset.longRunStage);
      renderLongRunOptions();
      renderLongRunRoadmap();
    });
  });
  $("[data-long-run-action=\"use\"]", container)?.addEventListener("click", async () => {
    const advancingWithoutReadiness = preview > current && currentEvaluation.status !== "ready";
    if (
      advancingWithoutReadiness &&
      !window.confirm("The current stage’s advancement criteria are not confirmed. Use the previewed stage anyway?")
    ) {
      return;
    }
    await setLongRunStage(preview);
  });
  $("[data-long-run-action=\"repeat\"]", container)?.addEventListener("click", () => {
    longRunPreviewStage = current;
    showToast(`Stage ${current} remains current. Repeat it when ready.`);
    renderLongRunOptions();
    renderLongRunRoadmap();
  });
  $("[data-long-run-action=\"advance\"]", container)?.addEventListener("click", async () => {
    await setLongRunStage(current + 1);
  });
}

function renderProgress() {
  void weeklyReviewUi?.refresh();
  const select = $("#stats-exercise");
  const choices = progressExerciseOptions(
    getAllExercises(activePlan.days), activeWorkoutLogs(), progressSelections.get(activePlan.id),
  );
  select.replaceChildren();
  [["With recorded results", choices.logged], ["Not yet logged", choices.unlogged]].forEach(([label, exercises]) => {
    if (!exercises.length) return;
    const group = document.createElement("optgroup");
    group.label = label;
    exercises.forEach((exercise) => {
      const option = document.createElement("option");
      option.value = exercise.id;
      option.textContent = exercise.name;
      group.append(option);
    });
    select.append(group);
  });
  select.value = choices.selectedId;
  renderProgressOverview();
  renderExerciseStats();
  renderCardioStats();
  renderBody();
  renderSleep();
}

function renderProgressOverview() {
  const summary = summarizeProgressOverview(activeWorkoutLogs(), state.dailySleepLogs);
  $(".progress-overview-panel").classList.toggle("is-empty", !summary.workouts && !summary.sleepNights && !summary.latestResponse);
  $("#progress-stat-workouts").textContent = summary.workouts;
  $("#progress-stat-workout-delta").textContent = summary.workoutDelta === 0
    ? "Same as prior 4 weeks"
    : `${summary.workoutDelta > 0 ? "+" : ""}${summary.workoutDelta} vs prior 4 weeks`;
  $("#progress-stat-active-weeks").textContent = `${summary.activeWeeks} / 4`;
  $("#progress-stat-sleep").textContent = summary.averageSleep === null
    ? "—"
    : `${numberFormatter.format(summary.averageSleep)} hr`;
  $("#progress-stat-sleep-detail").textContent = summary.sleepNights
    ? `${summary.sleepNights} of the last 7 nights logged`
    : "No recent nights logged";
  $("#progress-stat-recovery").textContent = summary.latestResponse?.label || "—";
  $("#progress-stat-recovery-detail").textContent = summary.latestResponse
    ? "Latest reviewed workout"
    : "No morning response yet";
  const insight = $("#progress-insight");
  insight.dataset.tone = summary.insight.tone;
  $("#progress-insight-title").textContent = summary.insight.title;
  $("#progress-insight-body").textContent = summary.insight.body;
  const action = progressOverviewAction(summary, dueDailyCheckInItems());
  $("#progress-insight-action").textContent = action.label;
  $("#progress-insight-action").dataset.target = action.target;
}

async function openTodayWorkout() {
  if (!(await selectWorkoutDate(toIsoDate()))) return;
  switchView("today");
  const heading = $("#today-heading");
  heading.setAttribute("tabindex", "-1");
  heading.focus({ preventScroll: true });
}

function followProgressInsight() {
  const target = progressOverviewAction(
    summarizeProgressOverview(activeWorkoutLogs(), state.dailySleepLogs), dueDailyCheckInItems(),
  ).target;
  if (target === "today") {
    void openTodayWorkout();
  } else if (target === "week") {
    switchView(target);
    const heading = $(`#${target}-heading`);
    heading?.setAttribute("tabindex", "-1");
    heading?.focus({ preventScroll: true });
  } else if (target === "sleep" || target === "recovery") {
    openDailyCheckIn({ focusType: target });
  } else {
    const input = target === "sleep-history" ? $("#sleep-hours") : $("#stats-exercise");
    const details = input.closest("details");
    if (details) details.open = true;
    input.scrollIntoView({ block: "center", behavior: "instant" });
    input.focus({ preventScroll: true });
  }
}

function renderExerciseStats() {
  const exerciseId = $("#stats-exercise").value || getAllExercises(activePlan.days)[0]?.id;
  const stats = summarizeExercise(activeWorkoutLogs(), exerciseId);
  $("#stat-sessions").textContent = stats.sessions;
  $("#stat-latest").textContent = stats.latest;
  $("#stat-best").textContent = stats.best;
  $("#stat-volume").textContent = stats.volume;
  $("#stat-volume-label").textContent = stats.metric?.totalLabel || "Total work";
  const hasPoints = stats.points.length > 0;
  $(".exercise-stats-panel .metric-grid").classList.toggle("is-hidden", stats.sessions === 0);
  $(".exercise-stats-panel").classList.toggle("is-empty", !hasPoints);
  const title = stats.metric ? `${stats.metric.title} (${stats.metric.unit})` : "Exercise history";
  $("#exercise-trend-title").textContent = title;
  $("#exercise-chart-value-label").textContent = title;
  $("#exercise-trend-context").classList.toggle("is-hidden", !hasPoints);
  $("#exercise-chart-data").classList.toggle("is-hidden", !hasPoints);
  $("#exercise-chart").setAttribute("aria-hidden", String(!hasPoints));
  const latest = stats.points.at(-1);
  const previous = stats.points.at(-2);
  const datedResult = (point) => `${formatDate(point.date, { month: "short", day: "numeric", year: "numeric" })}: ${point.label}`;
  $("#exercise-trend-summary").textContent = previous
    ? `${datedResult(previous)} → ${datedResult(latest)}`
    : latest ? `${datedResult(latest)}. Log another session to compare.` : "";
  $("#exercise-trend-note").textContent = [
    stats.metric?.note,
    hasPoints ? "Points are spaced equally by session." : "",
    stats.sessions > stats.points.length ? `Showing ${stats.points.length} of ${stats.sessions} sessions with the measurements needed for this chart.` : "",
  ].filter(Boolean).join(" ");
  renderChartValues($("#exercise-chart-values"), stats.points.map((point) => [
    formatDate(point.date, { month: "short", day: "numeric", year: "numeric" }),
    point.label,
    numberFormatter.format(point.value),
  ]));
  const empty = $("#exercise-chart-empty");
  empty.textContent = stats.metric?.emptyHint || "Log a result for this exercise to start its history.";
  empty.classList.toggle("is-hidden", hasPoints);
  drawLineChart($("#exercise-chart"), [{ points: stats.points, color: "#386b45" }], { axes: true });
}

function renderChartValues(body, rows) {
  body.replaceChildren(...rows.map((values) => {
    const row = document.createElement("tr");
    values.forEach((value, index) => {
      const cell = document.createElement(index === 0 ? "th" : "td");
      if (index === 0) cell.scope = "row";
      cell.textContent = value;
      row.append(cell);
    });
    return row;
  }));
}

function renderCardioStats() {
  const currentWeek = startOfWeek(new Date());
  const summaries = Array.from({ length: 8 }, (_, index) => {
    const week = addDays(currentWeek, (index - 7) * 7);
    return { week, summary: cardioSummaryForWeek(week) };
  });
  const current = summaries.at(-1).summary;
  $("#cardio-stat-time").textContent = formatCardioTime(current.seconds);
  $("#cardio-stat-distance").textContent = formatCardioDistance(current.distance);
  $("#cardio-stat-sessions").textContent = current.sessions;
  $("#cardio-stat-rpe").textContent =
    current.averageRpe === null ? "—" : numberFormatter.format(current.averageRpe);
  const hasCardio = summaries.some(({ summary }) => summary.sessions > 0);
  const activityCount = summaries.reduce((sum, { summary }) => sum + summary.sessions, 0);
  syncProgressDisclosure("cardio", hasCardio, hasCardio
    ? `${activityCount} activit${activityCount === 1 ? "y" : "ies"} in the last eight weeks`
    : "No activities in the last eight weeks");
  $("#cardio-details").classList.toggle("is-empty", !hasCardio);
  $("#cardio-chart-empty").classList.toggle("is-hidden", hasCardio);
  $("#cardio-chart-data").classList.toggle("is-hidden", !hasCardio);
  $("#cardio-chart").setAttribute("aria-hidden", String(!hasCardio));
  renderChartValues($("#cardio-chart-values"), summaries.map(({ week, summary }) => [
    formatDate(toIsoDate(week), { month: "short", day: "numeric", year: "numeric" }),
    summary.sessions,
    numberFormatter.format(summary.minutes),
  ]));
  drawLineChart($("#cardio-chart"), [
    {
      points: summaries.map(({ week, summary }) => ({
        date: toIsoDate(week),
        value: Math.round(summary.minutes * 10) / 10,
      })),
      color: "#2f6bff",
    },
  ], { axes: true });
}

function upsertByDate(array, entry, key = "date") {
  const index = array.findIndex((item) => item[key] === entry[key]);
  if (index >= 0) array[index] = entry;
  else array.push(entry);
  array.sort((a, b) => a[key].localeCompare(b[key]));
}

function syncProgressDisclosure(name, hasData, status) {
  const details = $(`#${name}-details`);
  const scope = name === "cardio" ? activePlan.id : "all-plans";
  details.open = progressDisclosureOpen({
    open: details.open,
    hasData,
    previousHasData: details.dataset.hasData === "true",
    scopeChanged: details.dataset.scope !== scope,
  });
  details.dataset.scope = scope;
  details.dataset.hasData = String(hasData);
  $(`#${name}-details-status`).textContent = status;
}

function setBodyFormEntry(entry = null) {
  const form = $("#body-form");
  form.dataset.editing = entry ? "true" : "false";
  $("#body-date").value = entry?.date ?? toIsoDate();
  $("#body-date").disabled = Boolean(entry);
  $("#body-weight").value = entry?.weight ?? "";
  $("#body-waist").value = entry?.waist ?? "";
  $("button[type=submit]", form).textContent = entry ? "Update measurements" : "Save measurements";
  $("#body-cancel-edit").hidden = !entry;
  $("#body-form-error").hidden = true;
}

function renderBody() {
  const entries = [...state.bodyLogs].sort((a, b) => a.date.localeCompare(b.date));
  const summary = summarizeBodyMeasurements(entries, toIsoDate());
  const formatMeasurement = (value, unit) => bodyMeasurementValue(value) === null
    ? "—" : `${numberFormatter.format(bodyMeasurementValue(value))} ${unit}`;
  const latestDates = [summary.latestWeight ? `Weight: ${formatDate(summary.latestWeight.date)}` : "Weight: not logged",
    summary.latestWaist ? `Waist: ${formatDate(summary.latestWaist.date)}` : "Waist: not logged"];
  syncProgressDisclosure("body", entries.length > 0, entries.length ? latestDates.join(" · ") : "Optional · add a measurement");
  const current = summary.currentWeight;
  const latestReading = (entry, unit) => entry
    ? `${formatMeasurement(entry.value, unit)} · ${formatDate(entry.date, { year: "numeric", month: "short", day: "numeric" })}` : "Not logged";
  const trendCopy = summary.weightChange === null
    ? "Compare averages once each seven-day period has at least three readings. Missing days are not filled in."
    : `${summary.weightChange > 0 ? "+" : ""}${numberFormatter.format(summary.weightChange)} kg compared with the previous seven days (${summary.previousWeight.count} readings). This is a weight trend, not a measure of body fat or muscle.`;
  $("#body-trend-summary").innerHTML = `
    <div class="body-average"><span>Last 7 days · ${current.count === 1 ? "single weight reading" : "average weight"}</span><strong>${formatMeasurement(current.average, "kg")}</strong>
      <small>${current.count} ${current.count === 1 ? "reading" : "readings"} · ${formatDate(current.start)}–${formatDate(current.end)}</small></div>
    <p class="progress-detail-copy">${escapeHtml(trendCopy)}</p>
    <p class="body-latest"><span><strong>Last weight</strong> ${escapeHtml(latestReading(summary.latestWeight, "kg"))}</span>
      <span><strong>Last waist</strong> ${escapeHtml(latestReading(summary.latestWaist, "cm"))}</span></p>`;
  $("#body-chart").closest(".mini-chart-wrap").classList.toggle("is-hidden", !entries.length);
  const list = $("#body-log-list");
  list.replaceChildren();
  entries.slice(-5).reverse().forEach((entry) => {
    const row = document.createElement("div");
    row.className = "log-row body-log-row";
    row.innerHTML = `
      <span>${formatDate(entry.date)}</span>
      <strong aria-label="Weight: ${formatMeasurement(entry.weight, "kg")}">${formatMeasurement(entry.weight, "kg")}</strong>
      <strong aria-label="Waist: ${formatMeasurement(entry.waist, "cm")}">${formatMeasurement(entry.waist, "cm")}</strong>
    `;
    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "button button-secondary";
    edit.textContent = "Edit";
    edit.setAttribute("aria-label", `Edit measurements for ${formatDate(entry.date)}`);
    edit.addEventListener("click", () => {
      setBodyFormEntry(entry);
      $("#body-form").scrollIntoView({ block: "center" });
      $("#body-weight").focus();
    });
    row.append(edit);
    list.append(row);
  });
  if (!entries.length) list.innerHTML = `<p class="empty-copy">Your latest measurements will appear here.</p>`;
  drawLineChart($("#body-chart"), [
    { points: bodyMeasurementPoints(entries, "weight"), color: "#2f6bff" },
    { points: bodyMeasurementPoints(entries, "waist"), color: "#ff705d" },
  ]);
}

function renderSleep() {
  const entries = summarizeWeeklySleep(state.sleepLogs, state.dailySleepLogs);
  syncProgressDisclosure("sleep", entries.length > 0, entries.length
    ? `Latest average: ${numberFormatter.format(entries.at(-1).hours)} hr / night`
    : "Add nightly sleep or a weekly average");
  $("#sleep-chart").closest(".mini-chart-wrap").classList.toggle("is-hidden", !entries.length);
  const list = $("#sleep-log-list");
  list.replaceChildren();
  entries.slice(-5).reverse().forEach((entry) => {
    const row = document.createElement("div");
    row.className = "log-row";
    const total = Number(entry.hours) * Number(entry.nights || 7);
    row.innerHTML = `
      <span>Week of ${formatDate(entry.week)}</span>
      <strong>${numberFormatter.format(entry.hours)} hr / night</strong>
      <strong>${entry.source === "daily" ? `${entry.nights} night${entry.nights === 1 ? "" : "s"} logged` : `${numberFormatter.format(total)} hr total`}</strong>
    `;
    list.append(row);
  });
  if (!entries.length) list.innerHTML = `<p class="empty-copy">Add your weekly average to see the recovery trend.</p>`;
  drawLineChart($("#sleep-chart"), [
    { points: entries.map((entry) => ({ date: entry.week, value: Number(entry.hours) })), color: "#7b61ff" },
  ], { baseline: 7 });
}

function drawLineChart(canvas, datasets, options = {}) {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = rect.width;
  const height = rect.height || 220;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  const context = canvas.getContext("2d");
  context.scale(dpr, dpr);
  context.clearRect(0, 0, width, height);

  const padding = { top: 22, right: 18, bottom: 30, left: options.axes ? 62 : 18 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  context.strokeStyle = "rgba(23, 33, 27, 0.10)";
  context.lineWidth = 1;
  for (let line = 0; line < 4; line += 1) {
    const y = padding.top + (plotHeight / 3) * line;
    context.beginPath();
    context.moveTo(padding.left, y);
    context.lineTo(width - padding.right, y);
    context.stroke();
  }

  datasets.forEach((dataset) => {
    if (!dataset.points.length) return;
    const values = dataset.points.map((point) => Number(point.value));
    let min = Math.min(...values);
    let max = Math.max(...values);
    if (options.baseline) {
      min = Math.min(min, options.baseline);
      max = Math.max(max, options.baseline);
    }
    const range = max - min || Math.max(max * 0.1, 1);
    min -= range * 0.12;
    max += range * 0.12;
    if (options.axes) min = Math.max(0, min);

    if (options.axes) {
      context.fillStyle = "#48534d";
      context.font = `12px ${getComputedStyle(canvas).fontFamily}`;
      context.textAlign = "right";
      context.textBaseline = "middle";
      const tickFormatter = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1, notation: "compact" });
      for (let line = 0; line < 4; line += 1) {
        context.fillText(tickFormatter.format(max - (max - min) * line / 3), padding.left - 10, padding.top + plotHeight * line / 3);
      }
      const shortDate = (point) => formatDate(point.date, { month: "short", day: "numeric" });
      context.textBaseline = "bottom";
      context.textAlign = dataset.points.length === 1 ? "center" : "left";
      context.fillText(shortDate(dataset.points[0]), padding.left + (dataset.points.length === 1 ? plotWidth / 2 : 0), height - 2);
      if (dataset.points.length > 1) {
        context.textAlign = "right";
        context.fillText(shortDate(dataset.points.at(-1)), width - padding.right, height - 2);
      }
    }

    if (options.baseline) {
      const y = padding.top + plotHeight - ((options.baseline - min) / (max - min)) * plotHeight;
      context.save();
      context.setLineDash([5, 5]);
      context.strokeStyle = "rgba(23, 33, 27, 0.35)";
      context.beginPath();
      context.moveTo(padding.left, y);
      context.lineTo(width - padding.right, y);
      context.stroke();
      context.restore();
    }

    const coords = dataset.points.map((point, index) => ({
      x: padding.left + (point.position ?? (dataset.points.length === 1 ? 0.5 : index / (dataset.points.length - 1))) * plotWidth,
      y: padding.top + plotHeight - ((Number(point.value) - min) / (max - min)) * plotHeight,
    }));
    context.strokeStyle = dataset.color;
    context.lineWidth = 3;
    context.lineJoin = "round";
    context.lineCap = "round";
    context.beginPath();
    coords.forEach((point, index) => index ? context.lineTo(point.x, point.y) : context.moveTo(point.x, point.y));
    context.stroke();
    coords.forEach((point) => {
      context.fillStyle = "#f8f5ee";
      context.strokeStyle = dataset.color;
      context.lineWidth = 3;
      context.beginPath();
      context.arc(point.x, point.y, 4.5, 0, Math.PI * 2);
      context.fill();
      context.stroke();
    });
  });
}

async function exportData() {
  await saveWorkoutDraftNow();
  const payload = {
    ...state,
    version: APP_VERSION,
    exportedAt: new Date().toISOString(),
    app: "Form / Flow",
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = `form-flow-backup-${toIsoDate()}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  showToast("Backup downloaded.");
}

async function importData(file) {
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    const result = validateBackup(parsed);
    if (!result.valid) throw new Error(result.reason);
    const approved = window.confirm(
      "This will replace the records stored in this browser. Continue only if you have exported anything you want to keep.",
    );
    if (!approved) return;
    weeklyReviewUi?.cancel();
    state = result.state;
    state.aiReviewConsent = null;
    await changePlan(state.settings.activePlanId || "form-flow", false, true);
    showToast("Backup restored.");
  } catch (error) {
    showToast(error.message || "That backup could not be imported.", "error");
  } finally {
    $("#import-data").value = "";
  }
}

function syncPrivacyUi() {
  updateVaultSessionStatus();
  const protectedMode = storageMode === "encrypted";
  $("#privacy-mode-title").textContent = protectedMode
    ? "Passphrase protection is on."
    : "Passphrase protection is optional.";
  $("#privacy-mode-copy").textContent = protectedMode
    ? "Records are encrypted before browser storage. You will need the passphrase again after locking or when the temporary unlock expires."
    : "Records are saved only in this browser without a login prompt. Enable a passphrase if this is a shared device or you want encrypted browser storage.";
  $("#toggle-passphrase").textContent = protectedMode ? "Remove passphrase" : "Enable passphrase";
  $("#lock-app").classList.toggle("is-hidden", !protectedMode);
}

async function enablePassphraseProtection() {
  if (storageMode === "encrypted") return;
  await saveWorkoutDraftNow();
  await saveQueue;
  const access = await openVaultDialog("create", null, structuredClone(state));
  if (access.kind !== "success") return;
  storageMode = "encrypted";
  vaultKey = access.result.key;
  vaultSalt = access.result.salt;
  vaultIterations = access.result.iterations;
  localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(access.result.vault));
  localStorage.removeItem(STORAGE_KEY);
  await configureRememberedUnlock(access.result, access.remember);
  syncPrivacyUi();
  showToast("Passphrase protection enabled.");
}

async function removePassphraseProtection() {
  if (storageMode !== "encrypted") return;
  const approved = window.confirm(
    "Remove the passphrase from this device? Your records will remain stored in this browser, but they will no longer be encrypted with a passphrase.",
  );
  if (!approved) return;
  await saveWorkoutDraftNow();
  await saveQueue;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  localStorage.removeItem(VAULT_STORAGE_KEY);
  localStorage.removeItem(UNLOCK_BLOCK_STORAGE_KEY);
  await clearRememberedUnlock();
  storageMode = "local";
  vaultKey = null;
  vaultSalt = null;
  vaultIterations = PBKDF2_ITERATIONS;
  scheduleUnlockExpiry();
  syncPrivacyUi();
  showToast("Passphrase removed. Records remain saved on this device.");
}

async function togglePassphraseProtection() {
  if (storageMode === "encrypted") await removePassphraseProtection();
  else await enablePassphraseProtection();
}

async function eraseLocalData() {
  const approved = window.confirm(
    "Permanently erase every workout, body measurement, sleep record, and preference stored by this app in this browser?",
  );
  if (!approved) return;
  weeklyReviewUi?.cancel();
  localStorage.removeItem(VAULT_STORAGE_KEY);
  localStorage.removeItem(STORAGE_KEY);
  localStorage.setItem(UNLOCK_BLOCK_STORAGE_KEY, "1");
  await clearRememberedUnlock();
  scheduleUnlockExpiry();
  vaultKey = null;
  vaultSalt = null;
  storageMode = "local";
  window.location.reload();
}

async function lockApp() {
  if (storageMode !== "encrypted") return;
  weeklyReviewUi?.cancel();
  await saveWorkoutDraftNow();
  await saveQueue;
  localStorage.setItem(UNLOCK_BLOCK_STORAGE_KEY, "1");
  await clearRememberedUnlock();
  scheduleUnlockExpiry();
  vaultKey = null;
  vaultSalt = null;
  state = createDefaultState();
  window.location.reload();
}

const timer = {
  total: 90,
  remaining: 90,
  running: false,
  interval: null,
  endsAt: null,
};

function clearTimerFinishedState() {
  $("#rest-timer").classList.remove("is-finished");
  $("#timer-label").textContent = "REST";
  syncTimerVisibility();
}

function syncTimerVisibility() {
  const restTimer = $("#rest-timer");
  restTimer.classList.toggle(
    "is-context-hidden",
    !shouldShowRestTimer(activeView, timer.running, restTimer.classList.contains("is-finished")),
  );
}

function setTimer(seconds, start = false) {
  clearInterval(timer.interval);
  clearTimerFinishedState();
  timer.total = seconds;
  timer.remaining = seconds;
  timer.running = false;
  timer.endsAt = null;
  updateTimerUi();
  if (start) startTimer();
}

function startTimer() {
  clearTimerFinishedState();
  if (timer.running) {
    timer.remaining = Math.max(0, Math.ceil((timer.endsAt - Date.now()) / 1000));
    timer.running = false;
    clearInterval(timer.interval);
    if (timer.remaining <= 0) timerFinished();
    else updateTimerUi();
    return;
  }
  if (timer.remaining <= 0) timer.remaining = timer.total;
  timer.running = true;
  timer.endsAt = Date.now() + timer.remaining * 1000;
  timer.interval = setInterval(() => {
    timer.remaining = Math.max(0, Math.ceil((timer.endsAt - Date.now()) / 1000));
    updateTimerUi();
    if (timer.remaining <= 0) {
      clearInterval(timer.interval);
      timer.running = false;
      timerFinished();
    }
  }, 250);
  updateTimerUi();
}

function updateTimerUi() {
  const restTimer = $("#rest-timer");
  const ending = timer.remaining > 0 && timer.remaining <= 10;
  const progress = timer.total > 0 ? Math.min(1, Math.max(0, timer.remaining / timer.total)) : 0;
  $("#timer-time").textContent = formatTimer(timer.remaining);
  $("#timer-play").textContent = timer.running ? "Ⅱ" : "▶";
  $("#timer-play").setAttribute("aria-label", timer.running ? "Pause rest timer" : "Start rest timer");
  restTimer.style.setProperty("--timer-progress", String(progress));
  restTimer.classList.toggle("has-countdown", timer.running || timer.remaining < timer.total);
  restTimer.classList.toggle("is-ending", ending);
  $("#timer-label").textContent = restTimer.classList.contains("is-finished") ? "REST DONE" : ending ? "FINAL 10s" : "REST";
  $$("[data-timer]").forEach((button) => button.classList.toggle("is-active", Number(button.dataset.timer) === timer.total));
  syncTimerVisibility();
}

function formatTimer(seconds) {
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

function timerFinished() {
  $("#rest-timer").classList.add("is-finished");
  updateTimerUi();
  try {
    const audio = new AudioContext();
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.frequency.value = 740;
    gain.gain.setValueAtTime(0.08, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.35);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start();
    oscillator.stop(audio.currentTime + 0.35);
  } catch {
    // Visual and vibration feedback remain available if audio is blocked.
  }
  navigator.vibrate?.([120, 80, 120]);
  showToast("Rest complete · Ready for your next set", "timer-finished");
}

function bindEvents() {
  document.fonts.addEventListener("loadingdone", () => {
    if (activeView === "progress") {
      renderExerciseStats();
      renderCardioStats();
    }
  });
  $$(".progress-disclosure").forEach((details) => {
    details.addEventListener("toggle", () => {
      if (!details.open || activeView !== "progress") return;
      if (details.id === "cardio-details") renderCardioStats();
      if (details.id === "body-details") renderBody();
      if (details.id === "sleep-details") renderSleep();
    });
  });
  $("#open-coaching").addEventListener("click", () => openCoaching());
  $("#coaching-close").addEventListener("click", () => $("#coaching-dialog").close());
  $$("[data-nav]").forEach((button) => button.addEventListener("click", () => {
    if (button.dataset.nav === "today") void openTodayWorkout();
    else switchView(button.dataset.nav);
  }));
  $("#plan-select").addEventListener("change", async (event) => {
    await saveWorkoutDraftNow();
    await changePlan(event.target.value);
  });
  els.trainingDate.addEventListener("change", async () => {
    const nextDate = els.trainingDate.value || toIsoDate();
    await selectWorkoutDate(nextDate);
  });
  $$("[data-block]").forEach((button) => button.addEventListener("click", async () => {
    const nextBlock = Number(button.dataset.block);
    if (
      nextBlock === 2 &&
      Number(state.settings.block) !== 2 &&
      activePlan.id === BUILT_IN_PLAN.id &&
      qualifiedTenKmRuns() < 2 &&
      !window.confirm(
        `Block 2 is recommended after two easy 10 km runs with stable symptoms and normal recovery the next morning. You currently have ${qualifiedTenKmRuns()} of 2. Switch anyway?`,
      )
    ) {
      return;
    }
    await saveWorkoutDraftNow();
    state.settings.block = nextBlock;
    await persistState();
    renderToday();
  }));
  $$(".workout-steps a").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      const target = $(link.getAttribute("href"));
      if (target.tagName === "DETAILS") target.open = true;
      target.scrollIntoView({ block: "start" });
      (target.tagName === "DETAILS" ? target.querySelector("summary") : target).focus({ preventScroll: true });
    });
  });
  els.warmupList.addEventListener("change", updateWarmupCount);
  els.loadSession.addEventListener("click", loadLastSession);
  $("#save-workout").addEventListener("click", saveWorkout);
  els.mobileSaveButton.addEventListener("click", saveWorkout);
  $("#daily-checkin-reminder").addEventListener("click", () => openDailyCheckIn());
  $("#daily-checkin-close").addEventListener("click", dismissDailyCheckIn);
  $("#daily-checkin-later").addEventListener("click", () => void deferDailyCheckIn());
  $("#daily-checkin-skip").addEventListener("click", () => void skipDailyCheckIn());
  $("#daily-checkin-unknown").addEventListener("click", () => void saveDailyCheckInAnswer({ unknown: true }));
  $("#daily-checkin-save").addEventListener("click", (event) => {
    if (event.currentTarget.dataset.action === "done") closeDailyCheckIn();
    else void saveDailyCheckInAnswer();
  });
  $("#daily-checkin-dialog").addEventListener("cancel", (event) => {
    event.preventDefault();
    dismissDailyCheckIn();
  });
  $("#daily-checkin-dialog").addEventListener("keydown", (event) => {
    if (event.key === "Enter" && event.target.matches("#daily-sleep-hours")) {
      event.preventDefault();
      void saveDailyCheckInAnswer();
    }
  });
  $("#view-today").addEventListener("input", (event) => {
    if (event.target.matches(".set-row input, #session-notes")) markWorkoutDirty();
  });
  $("#view-today").addEventListener("change", (event) => {
    if (
      event.target.matches(
        ".set-row input, [data-warmup-index], .response-option input, .progression-performance-qualified, .progression-recovery-qualified",
      )
    ) {
      markWorkoutDirty();
    }
  });

  $("#add-extra-activity").addEventListener("click", openExtraActivityDialog);
  $("#extra-activity-form").addEventListener("submit", addExtraActivity);
  $("#extra-activity-cancel").addEventListener("click", closeExtraActivityDialog);
  $("#extra-activity-cancel-icon").addEventListener("click", closeExtraActivityDialog);
  $("#forget-saved-activity").addEventListener("click", forgetSavedActivity);
  $("#extra-activity-type").addEventListener("change", (event) => {
    $("#extra-activity-name").value =
      event.target.value === "custom" ? "" : ACTIVITY_TYPE_LABELS[event.target.value];
  });
  $("#saved-activity-select").addEventListener("change", (event) => {
    const activity = state.savedActivities.find((item) => item.id === event.target.value);
    if (!activity) {
      setNewActivityDefaults();
      renderSavedActivityOptions();
      return;
    }
    $("#extra-activity-type").value = activity.type;
    $("#extra-activity-name").value = activity.name;
    $("#extra-activity-measurement").value = activity.measurement;
    $("#save-extra-activity").checked = false;
    renderSavedActivityOptions(activity.id);
  });

  $("#previous-week").addEventListener("click", () => {
    state.settings.weekOffset -= 1;
    persistState();
    renderWeek();
  });
  $("#next-week").addEventListener("click", () => {
    state.settings.weekOffset += 1;
    persistState();
    renderWeek();
  });
  $("#current-week").addEventListener("click", () => {
    state.settings.weekOffset = 0;
    persistState();
    renderWeek();
  });
  $("#long-run-week").addEventListener("change", (event) => {
    longRunPreviewStage = Number(event.target.value);
    longRunViewedPhase = longRunPhaseForStage(longRunPreviewStage)?.id || 1;
    renderLongRunRoadmap();
  });

  $("#stats-exercise").addEventListener("change", (event) => {
    progressSelections.set(activePlan.id, event.target.value);
    renderExerciseStats();
  });
  $("#progress-insight-action").addEventListener("click", followProgressInsight);
  $("#body-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const editing = event.target.dataset.editing === "true";
    const date = $("#body-date").value;
    const entry = mergeBodyMeasurement(state.bodyLogs.find((log) => log.date === date), {
      date,
      weight: $("#body-weight").value,
      waist: $("#body-waist").value,
    });
    if (!entry) {
      $("#body-form-error").hidden = false;
      $("#body-weight").focus();
      return;
    }
    $("#body-form-error").hidden = true;
    upsertByDate(state.bodyLogs, entry);
    const saved = await persistState();
    renderBody();
    if (saved) {
      setBodyFormEntry();
      showToast(editing ? "Body measurements updated." : "Body measurements saved.");
    }
  });
  $("#body-cancel-edit").addEventListener("click", () => {
    setBodyFormEntry();
    $("#body-weight").focus();
  });
  $("#body-form").addEventListener("input", () => { $("#body-form-error").hidden = true; });
  $("#sleep-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    upsertByDate(state.sleepLogs, {
      week: $("#sleep-week").value,
      hours: Number($("#sleep-hours").value),
    }, "week");
    const saved = await persistState();
    renderSleep();
    event.target.reset();
    $("#sleep-week").value = toIsoDate(startOfWeek(new Date()));
    if (saved) showToast("Weekly sleep saved.");
  });

  $("#export-data").addEventListener("click", exportData);
  $("#import-data").addEventListener("change", (event) => importData(event.target.files[0]));
  $("#toggle-passphrase").addEventListener("click", () => void togglePassphraseProtection());
  $("#erase-data").addEventListener("click", eraseLocalData);
  $("#lock-app").addEventListener("click", lockApp);

  $("#timer-toggle").addEventListener("click", () => {
    const expanded = $("#rest-timer").classList.toggle("is-expanded");
    $("#timer-toggle").setAttribute("aria-expanded", String(expanded));
  });
  $("#timer-play").addEventListener("click", startTimer);
  $("#timer-reset").addEventListener("click", () => setTimer(timer.total));
  $$("[data-timer]").forEach((button) => button.addEventListener("click", () => setTimer(Number(button.dataset.timer))));

  window.addEventListener("resize", () => {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(() => {
      if (activeView === "progress") renderProgress();
    });
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") saveWorkoutDraftNow();
    else if (!$("#coaching-dialog").open && !(storageMode === "encrypted" && !vaultKey)) {
      savedThisVisit.clear();
      updateDailyCheckInReminder();
      maybeOpenDailyCheckIn();
    }
  });
  window.addEventListener("pagehide", () => {
    saveWorkoutDraftNow();
  });
}

async function init() {
  await initializeVault();
  weeklyReviewUi = mountReviewUi({ host: $("#weekly-ai-review"), getState: () => state,
    getPlan: () => activePlan, persist: persistState, openWorkout: openTodayWorkout,
    isUnlocked: () => storageMode !== "encrypted" || Boolean(vaultKey), config: reviewConfig });
  syncPrivacyUi();
  document.body.dataset.activeView = activeView;
  els.trainingDate.value = selectedDate;
  $("#body-date").value = selectedDate;
  $("#sleep-week").value = toIsoDate(startOfWeek(new Date()));
  renderResponseScales();
  bindEvents();
  mountMobileInputUi();
  await discoverPlans();
  const requestedPlan = state.settings.activePlanId || "form-flow";
  try {
    activePlan = await loadPlan(requestedPlan);
  } catch {
    activePlan = BUILT_IN_PLAN;
    state.settings.activePlanId = BUILT_IN_PLAN.id;
    persistState();
  }
  renderPlanSelect();
  renderLongRunOptions();
  renderToday();
  updateTimerUi();
  maybeOpenDailyCheckIn();
}

init();
