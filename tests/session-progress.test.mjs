import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import { OPTIONAL_RECOVERY_RULE, STRENGTH_PROGRESSION, startOfWeek, summarizeWeeklySleep, toIsoDate } from "../lib.js";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const updateProgress = app.slice(app.indexOf("function updateSessionProgress("), app.indexOf("function loadLastSession("));

test("a stale week or one recorded night cannot clear the optional-work recovery check", () => {
  const sleep = app.slice(app.indexOf("function selectedWeekSleep("), app.indexOf("function dailyCheckInRecord("));
  const rules = app.slice(app.indexOf("function renderTrainingRules("), app.indexOf("function coachingPlanFor("));
  const elements = {};
  const state = { sleepLogs: [{ week: "2026-12-07", hours: 8 }], dailySleepLogs: [{ date: "2026-12-15", hours: 9 }] };
  const context = vm.createContext({
    state, selectedDate: "2026-12-14", startOfWeek, summarizeWeeklySleep, toIsoDate,
    OPTIONAL_RECOVERY_RULE, STRENGTH_PROGRESSION, numberFormatter: new Intl.NumberFormat("en"),
    $: (id) => elements[id] ||= { dataset: {}, classList: { toggle() {} } }, setProgressionGuidance() {},
  });
  vm.runInContext(sleep + rules, context);
  const title = () => {
    context.renderTrainingRules({ exercises: [{ category: "Strength" }] });
    return elements["#recovery-gate-title"].textContent;
  };
  assert.match(title(), /No sleep logged this week/);
  state.dailySleepLogs.push({ date: "2026-12-14", hours: 8 });
  assert.match(title(), /1 night.*check two weeks/);
  state.dailySleepLogs[1].hours = 6;
  assert.match(title(), /keep optional work off/);
});

test("the ring and set count agree when a workout starts, gains sets, and finishes", () => {
  const attributes = new Map();
  const styles = new Map();
  const els = {
    exerciseList: [], extraActivityList: [], progressValue: {}, setCount: {},
    progressRing: { style: { setProperty: (key, value) => styles.set(key, value) },
      setAttribute: (key, value) => attributes.set(key, value) },
  };
  const context = vm.createContext({ els, $$: (_selector, list) => list });
  vm.runInContext(updateProgress, context);
  function check(percent, label) {
    context.updateSessionProgress();
    assert.equal(els.progressValue.textContent, `${percent}%`);
    assert.equal(styles.get("--progress"), `${percent}%`);
    assert.equal(attributes.get("aria-valuenow"), String(percent));
    assert.equal(attributes.get("aria-valuetext"), label);
    assert.equal(els.setCount.textContent, label);
  }
  check(0, "No sets planned");
  const required = () => ({ checked: false, closest: () => null });
  els.exerciseList.push(required());
  check(0, "0 of 1 set complete");
  els.exerciseList[0].checked = true;
  check(100, "1 of 1 set complete");
  els.exerciseList.push(required());
  els.extraActivityList.push({ checked: false });
  check(33, "1 of 3 sets complete");
  els.exerciseList[1].checked = true;
  els.extraActivityList[0].checked = true;
  check(100, "3 of 3 sets complete");
  const optional = { checked: false, closest: (selector) => selector === "[data-optional]" };
  els.exerciseList.push(optional);
  check(100, "3 of 3 sets complete");
  optional.checked = true;
  check(100, "4 of 4 sets complete");
  optional.checked = false;
  check(100, "3 of 3 sets complete");
});
