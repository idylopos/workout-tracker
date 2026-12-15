import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { createDefaultState, normalizeState, validateBackup, WEEK_PLAN } from "../lib.js";
import { createVault, encryptState, unlockVault, unlockVaultWithKey } from "../crypto-vault.js";

const slot = "assisted-nordic";
const machine = "seated-or-lying-leg-curl";
const original = WEEK_PLAN.monday.exercises.find(exercise => exercise.id === slot);

function oldState() {
  const state = createDefaultState();
  state.settings.builtInPlanRevision = 2;
  state.exerciseConfigs = { [slot]: "weight_reps", ["custom::" + slot]: "weight_reps", "box-squat": "reps" };
  state.workoutLogs.a = { date: "2026-12-07", exercises: { [slot]: {
    variantId: machine, measurement: "weight_reps", sets: [{ completed: true, reps: 10, weight: 30 }],
  } } };
  state.workoutDrafts.b = { date: "2026-12-14", exercises: { [slot]: {
    measurement: "weight_reps", sets: [{ completed: false, reps: 5, weight: 2 }],
  } } };
  return state;
}

test("device and backup repair the leaked default once without changing logs, drafts or other preferences", () => {
  const input = oldState();
  const before = structuredClone(input);
  for (const state of [normalizeState(input), validateBackup(input).state]) {
    assert.equal(state.exerciseConfigs[slot] ?? original.measurement, "reps");
    assert.deepEqual(state.exerciseConfigs, { ["custom::" + slot]: "weight_reps", "box-squat": "reps" });
    assert.deepEqual(state.workoutLogs, before.workoutLogs);
    assert.deepEqual(state.workoutDrafts, before.workoutDrafts);
    assert.deepEqual(normalizeState(state), state);
    state.exerciseConfigs[slot] = "weight_reps";
    assert.equal(normalizeState(state).exerciseConfigs[slot], "weight_reps");
  }
  assert.deepEqual(input, before);
  input.exerciseConfigs[slot] = "assisted_reps";
  assert.equal(normalizeState(input).exerciseConfigs[slot], "assisted_reps");
});

test("unlock writes the recovered defaults to the encrypted vault once, then accepts the same key", async () => {
  const source = readFileSync(new URL("../app.js", import.meta.url), "utf8");
  const input = oldState();
  const password = "test-vault-passphrase";
  const { vault } = await createVault(input, password);
  const writes = [];
  const context = vm.createContext({
    normalizeState, structuredClone, encryptState, saveQueue: Promise.resolve(),
    VAULT_STORAGE_KEY: "vault", STORAGE_KEY: "plain",
    localStorage: { setItem: (key, value) => writes.push({ key, value }), removeItem() {} },
    showToast: assert.fail,
  });
  vm.runInContext(source.slice(source.indexOf("function persistState()"), source.indexOf("function setSaveStatus(")) +
    source.slice(source.indexOf("async function useUnlockedVault("), source.indexOf("async function initializeVault(")), context);
  const unlocked = await unlockVault(vault, password);
  await context.useUnlockedVault(unlocked);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].key, "vault");
  assert.ok(!writes[0].value.includes(machine));
  const recovered = await unlockVaultWithKey(JSON.parse(writes[0].value), unlocked.key);
  assert.deepEqual(recovered.state, normalizeState(input));
  await context.useUnlockedVault(recovered);
  assert.equal(writes.length, 1);
});
