import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { workoutRecordKind } from "../lib.js";

const source = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const date = "2026-12-01";

// Run the production save queue, status controller, and save/date actions. Storage is the
// only boundary replaced: it can reject writes or wait while the user edits the form.
function setup(storageMode = "local") {
  const classes = new Set();
  const state = { workoutLogs: {}, workoutDrafts: {} };
  const els = {
    saveBar: { dataset: {}, classList: {
      contains: (name) => classes.has(name),
      toggle(name, enabled) { if (enabled) classes.add(name); else classes.delete(name); },
    } },
    saveStatus: {}, saveButton: {}, mobileSaveLabel: {}, mobileSaveStatus: {},
    mobileSaveButton: { dataset: {}, setAttribute(key, value) { this[key] = value; } },
    trainingDate: { value: date },
  };
  let reps = 5;
  let writesFail = false;
  let failuresLeft = 0;
  let stored;
  let renderCount = 0;
  let coachingCount = 0;
  let writeCount = 0;
  const timers = new Map();
  const context = vm.createContext({
    state, els, selectedDate: date, storageMode, structuredClone, workoutRecordKind,
    workoutLogKey: (day) => day, toIsoDate: () => "2026-12-06",
    workoutDirty: true, draftRevision: 1, draftSaveTimer: null, finalSavePending: null,
    saveQueue: Promise.resolve(), savedThisVisit: new Set(),
    STORAGE_KEY: "local", VAULT_STORAGE_KEY: "vault", vaultKey: {}, vaultSalt: {}, vaultIterations: 1,
    encryptState: async (snapshot) => ({ encryptedTestSnapshot: snapshot }),
    localStorage: {
      setItem(key, value) {
        writeCount++;
        if (writesFail || failuresLeft-- > 0) throw new Error("Storage unavailable");
        const parsed = JSON.parse(value);
        stored = key === "vault" ? parsed.encryptedTestSnapshot : parsed;
      },
      removeItem() {},
    },
    setTimeout(fn) { const id = Symbol(); timers.set(id, fn); return id; },
    clearTimeout(id) { timers.delete(id); },
    $$: () => [], showToast() {},
    collectWorkoutRecord: () => ({ date: context.selectedDate,
      exercises: { row: { measurement: "reps", coachingPlan: {}, sets: [{ reps, completed: true }] } },
    }),
    renderToday() {
      renderCount++;
      context.workoutDirty = false;
      const draft = state.workoutDrafts[context.selectedDate];
      const log = draft || state.workoutLogs[context.selectedDate] || {};
      context.updateSaveAction(log, Boolean(draft));
      context.setSaveStatus(draft ? "Draft restored" : "Workout saved", draft ? "restored" : "saved");
    },
    openCoaching() { coachingCount++; },
    switchView() {},
    $: () => ({ setAttribute() {}, focus() {} }),
  });
  for (const [start, end] of [
    ["function persistState()", "function showToast("],
    ["function markWorkoutDirty()", "function getPullupStep("],
    ["async function saveWorkoutDraftNow()", "function selectedResponseRating("],
    ["async function openTodayWorkout()", "function followProgressInsight("],
  ]) {
    vm.runInContext(source.slice(source.indexOf(start), source.indexOf(end)), context);
  }
  return {
    state, els, context,
    get stored() { return stored; },
    get renderCount() { return renderCount; },
    get coachingCount() { return coachingCount; },
    get writeCount() { return writeCount; },
    edit(value) { reps = value; context.markWorkoutDirty(); },
    fail() { writesFail = true; },
    failNext() { failuresLeft = 1; },
    recover() { writesFail = false; },
    delay() {
      let release;
      context.saveQueue = new Promise((resolve) => { release = resolve; });
      return release;
    },
    save: () => context.saveWorkout(),
    draft: () => context.saveWorkoutDraftNow(),
    selectDate: (nextDate) => context.selectWorkoutDate(nextDate),
  };
}

for (const mode of ["local", "encrypted"]) {
  test(`${mode}: explicit save commits separately from draft and disables both save controls`, async () => {
    const ui = setup(mode);
    await ui.draft();
    assert.ok(ui.stored.workoutDrafts[date]);
    assert.equal(ui.stored.workoutLogs[date], undefined);
    const release = ui.delay();
    const save = ui.save();
    assert.equal(ui.els.saveButton.disabled, true);
    assert.equal(ui.els.mobileSaveButton.disabled, true);
    const duplicate = ui.save();
    release();
    await Promise.all([save, duplicate]);
    assert.equal(ui.writeCount, 2); // One draft, one final write despite two final-save calls.
    assert.ok(ui.stored.workoutLogs[date].savedAt);
    assert.equal(ui.stored.workoutDrafts[date], undefined);
    assert.equal(ui.els.saveButton.disabled, false);
    assert.equal(ui.els.mobileSaveButton.disabled, true);
    assert.equal(ui.els.mobileSaveStatus.textContent, "Saved");
  });

  test(`${mode}: failed final save keeps the old workout and draft, with a usable retry`, async () => {
    const ui = setup(mode);
    await ui.save();
    const previous = ui.state.workoutLogs[date];
    ui.edit(8);
    await ui.draft();
    const draft = ui.state.workoutDrafts[date];
    ui.fail();
    assert.equal(await ui.save(), false);
    assert.equal(ui.state.workoutLogs[date], previous);
    assert.equal(ui.state.workoutDrafts[date], draft);
    assert.equal(ui.context.workoutDirty, true);
    assert.equal(ui.els.saveBar.dataset.status, "error");
    assert.equal(ui.els.mobileSaveStatus.textContent, "Retry save");
    assert.equal(ui.els.saveButton.disabled, false);
    assert.equal(ui.els.mobileSaveButton.disabled, false);
    ui.edit(9);
    assert.match(ui.els.saveStatus.textContent, /Workout not saved/);
    ui.recover();
    await ui.save();
    assert.equal(ui.stored.workoutLogs[date].exercises.row.sets[0].reps, 9);
    assert.equal(ui.stored.workoutDrafts[date], undefined);
    assert.equal(ui.els.mobileSaveStatus.textContent, "Saved");
  });

  for (const success of [true, false]) {
    test(`${mode}: edits during a ${success ? "successful" : "failed"} final save remain a separate draft`, async () => {
      const ui = setup(mode);
      const release = ui.delay();
      if (!success) ui.failNext();
      const save = ui.save();
      ui.edit(9);
      const autosave = ui.draft();
      assert.equal(ui.els.mobileSaveButton.disabled, true);
      release();
      await Promise.all([save, autosave]);
      assert.equal(ui.stored.workoutLogs[date]?.exercises.row.sets[0].reps, success ? 5 : undefined);
      assert.equal(ui.stored.workoutDrafts[date].exercises.row.sets[0].reps, 9);
      assert.equal(ui.renderCount, 0);
      assert.equal(ui.coachingCount, 0);
      assert.equal(ui.els.mobileSaveButton.disabled, false);
      assert.equal(ui.els.mobileSaveStatus.textContent, "Draft");
      await ui.save();
      assert.equal(ui.stored.workoutLogs[date].exercises.row.sets[0].reps, 9);
    });
  }

  test(`${mode}: a failed draft or a newer edit prevents date selection from replacing the form`, async () => {
    const ui = setup(mode);
    ui.fail();
    assert.equal(await ui.selectDate("2026-12-02"), false);
    assert.equal(ui.context.selectedDate, date);
    assert.equal(ui.els.trainingDate.value, date);
    assert.equal(ui.renderCount, 0);
    assert.match(ui.els.saveStatus.textContent, /Draft not saved/);
    ui.recover();
    const release = ui.delay();
    const navigation = ui.selectDate("2026-12-02");
    ui.edit(9);
    assert.match(ui.els.saveStatus.textContent, /Draft not saved/);
    release();
    assert.equal(await navigation, false);
    assert.equal(ui.context.selectedDate, date);
    assert.equal(ui.context.workoutDirty, true);
    assert.equal(ui.renderCount, 0);
    assert.equal(await ui.selectDate("2026-12-02"), true);
    assert.equal(ui.stored.workoutDrafts[date].exercises.row.sets[0].reps, 9);
    assert.equal(ui.context.selectedDate, "2026-12-02");
  });
}

test("Today navigation also keeps the current form when its draft cannot be stored", async () => {
  const ui = setup();
  ui.fail();
  await ui.context.openTodayWorkout();
  assert.equal(ui.context.selectedDate, date);
  assert.equal(ui.renderCount, 0);
});

test("a clean workout can change dates even after an unrelated storage failure", async () => {
  const ui = setup();
  ui.context.workoutDirty = false;
  ui.context.saveQueue = Promise.resolve(false);
  assert.equal(await ui.selectDate("2026-12-02"), true);
  assert.equal(ui.context.selectedDate, "2026-12-02");
});

test("date selection waits for a pending final save and stores intervening edits before navigating", async () => {
  const ui = setup();
  const release = ui.delay();
  const save = ui.save();
  ui.edit(9);
  const navigation = ui.selectDate("2026-12-02");
  assert.equal(ui.context.selectedDate, date);
  release();
  await save;
  assert.equal(await navigation, true);
  assert.equal(ui.stored.workoutLogs[date].exercises.row.sets[0].reps, 5);
  assert.equal(ui.stored.workoutDrafts[date].exercises.row.sets[0].reps, 9);
  assert.equal(ui.context.selectedDate, "2026-12-02");
});
