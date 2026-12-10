import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const render = source.slice(source.indexOf("function renderNextSessionTarget("), source.indexOf("function renderLoadGuidance("));

function setup(target = {}) {
  const rows = Array.from({ length: 3 }, () => ({ inputs: ["weight", "reps", "rir"].map((field) => ({
    dataset: { field }, value: "", placeholder: "",
  })) }));
  const note = { hidden: true, textContent: "" };
  const card = { dataset: { exerciseId: "bench", measurement: "weight_reps" }, rows };
  const state = { settings: { nextSessionTargets: { "form-flow:bench": {
    sourceDate: "2026-09-01", measurement: "weight_reps", field: "weight", value: 20,
    title: "Add one total rep", detail: "Keep two reps in reserve.", perSetReps: [9, 8, 8], ...target,
  } } }, workoutLogs: {} };
  const context = vm.createContext({
    state, activePlan: { id: "form-flow" }, selectedDate: "2026-09-08", workoutLogKey: date => date,
    $: () => note,
    $$: (selector, node) => selector === ".set-row" ? node.rows : selector === "[data-field]" ? node.inputs :
      node.rows.flatMap(row => row.inputs).filter(input => input.dataset.acceptedTarget !== undefined),
  });
  vm.runInContext(render, context);
  return { state, context, card, rows, note, render: () => context.renderNextSessionTarget(card) };
}

test("accepted rep targets map to each set without overwriting results or effort", () => {
  const ui = setup();
  ui.rows[0].inputs[0].value = "22";
  ui.rows[1].inputs[1].value = "0";
  ui.rows[2].inputs[2].value = "2";
  ui.render();
  assert.equal(ui.note.hidden, false);
  assert.deepEqual(ui.rows.map(row => row.inputs[1].placeholder), ["9", "8", "8"]);
  assert.deepEqual(ui.rows.map(row => row.inputs[0].dataset.acceptedTarget), ["20", "20", "20"]);
  assert.equal(ui.rows[0].inputs[0].value, "22");
  assert.equal(ui.rows[1].inputs[1].value, "0");
  assert.equal(ui.rows[2].inputs[2].value, "2");
  assert.ok(ui.rows.every(row => row.inputs[2].dataset.acceptedTarget === undefined));
});

test("legacy scalar rep targets still apply and changed set counts suppress per-set suggestions", () => {
  const scalar = setup({ perSetReps: undefined, reps: 6, value: 22.5 });
  scalar.render();
  assert.deepEqual(scalar.rows.map(row => row.inputs[1].placeholder), ["6", "6", "6"]);
  const perSet = setup({ perSetReps: [9] });
  perSet.render();
  assert.equal(perSet.note.hidden, true);
  assert.deepEqual(perSet.rows.map(row => row.inputs[1].placeholder), ["", "", ""]);
});

test("changing scope or opening a saved session clears stale target values", () => {
  for (const change of [
    ui => { ui.card.dataset.variantId = "different-press"; },
    ui => { ui.card.dataset.measurement = "reps"; },
    ui => { ui.context.activePlan.id = "custom"; },
    ui => { ui.context.selectedDate = "2026-09-01"; },
    ui => { ui.state.workoutLogs["2026-09-08"] = { exercises: { bench: {} } }; },
    ui => { delete ui.state.settings.nextSessionTargets["form-flow:bench"]; },
    ui => { ui.card.rows.pop(); },
  ]) {
    const ui = setup();
    ui.render();
    change(ui);
    ui.render();
    assert.equal(ui.note.hidden, true);
    assert.ok(ui.rows.flatMap(row => row.inputs).every(input => input.dataset.acceptedTarget === undefined && input.placeholder === ""));
  }
});

test("a newer completed matching workout retires an old target without rewriting it", () => {
  const ui = setup();
  const newer = { date: "2026-09-05", exercises: { bench: { measurement: "weight_reps", sets: [{ reps: 9, completed: true }] } } };
  ui.state.workoutLogs.newer = newer;
  const before = structuredClone(ui.state.settings.nextSessionTargets);
  ui.render();
  assert.equal(ui.note.hidden, true);
  assert.deepEqual(ui.state.settings.nextSessionTargets, before);
  newer.exercises.bench.sets[0].completed = false;
  ui.render();
  assert.equal(ui.note.hidden, false);
  newer.exercises.bench.sets[0].completed = true;
  newer.planId = "custom";
  ui.render();
  assert.equal(ui.note.hidden, false);
  newer.planId = "form-flow";
  newer.exercises.bench.variantId = "different-press";
  ui.render();
  assert.equal(ui.note.hidden, false);
});
