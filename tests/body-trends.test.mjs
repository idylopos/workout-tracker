import test from "node:test";
import assert from "node:assert/strict";
import { summarizeBodyMeasurements } from "../body-trends.js";

test("rolling weight averages use distinct dates in adjacent seven-day windows", () => {
  const result = summarizeBodyMeasurements([
    { date: "2026-12-10", weight: 72 },
    { date: "2026-12-04", weight: 74 },
    { date: "2026-12-07", weight: 73 },
    { date: "2026-12-03", weight: 74 },
    { date: "2026-11-27", weight: 76 },
    { date: "2026-11-30", weight: 75 },
    { date: "2026-11-26", weight: 90 },
    { date: "2026-12-11", weight: 100, waist: 100 },
  ], "2026-12-10");
  assert.deepEqual(result.currentWeight, { start: "2026-12-04", end: "2026-12-10", average: 73, count: 3 });
  assert.deepEqual(result.previousWeight, { start: "2026-11-27", end: "2026-12-03", average: 75, count: 3 });
  assert.equal(result.weightChange, -2);
  assert.deepEqual(result.latestWeight, { date: "2026-12-10", value: 72 });
  assert.equal(result.latestWaist, null);
});

test("recent waist measurements do not make an old weight current", () => {
  const result = summarizeBodyMeasurements([
    { date: "2026-09-16", weight: 74.5 },
    { date: "2026-12-10", waist: 85 },
  ], "2026-12-10");
  assert.equal(result.currentWeight.average, null);
  assert.equal(result.currentWeight.count, 0);
  assert.equal(result.previousWeight.average, null);
  assert.equal(result.weightChange, null);
  assert.deepEqual(result.latestWeight, { date: "2026-09-16", value: 74.5 });
  assert.deepEqual(result.latestWaist, { date: "2026-12-10", value: 85 });
});

test("single or sparse readings remain visible without a weight-change claim", () => {
  const entries = [
    { date: "2026-12-10", weight: 72 },
    { date: "2026-12-03", weight: 73 },
    { date: "2026-12-02", weight: 74 },
    { date: "2026-12-01", weight: 75 },
  ];
  const result = summarizeBodyMeasurements(entries, "2026-12-10");
  assert.equal(result.currentWeight.average, 72);
  assert.equal(result.currentWeight.count, 1);
  assert.equal(result.previousWeight.count, 3);
  assert.equal(result.weightChange, null);
  const reverse = summarizeBodyMeasurements([
    { date: "2026-12-10", weight: 72 },
    { date: "2026-12-09", weight: 73 },
    { date: "2026-12-08", weight: 74 },
    { date: "2026-12-01", weight: 75 },
  ], "2026-12-10");
  assert.equal(reverse.weightChange, null);
});

test("duplicate dates merge measurements once without mutating source entries", () => {
  const entries = [
    { date: "2026-12-10", weight: 72, waist: 84 },
    { date: "2026-12-10", weight: "71.5", waist: "" },
    { date: "2026-12-10", weight: null, waist: 83.5 },
    { date: "2026-12-10", weight: "invalid", waist: -5 },
  ];
  const before = structuredClone(entries);
  const result = summarizeBodyMeasurements(entries, "2026-12-10");
  assert.equal(result.currentWeight.average, 71.5);
  assert.equal(result.currentWeight.count, 1);
  assert.deepEqual(result.latestWaist, { date: "2026-12-10", value: 83.5 });
  assert.deepEqual(entries, before);
  result.latestWeight.value = 1;
  assert.deepEqual(entries, before);
});

test("missing, invalid, and future measurements do not become zero readings", () => {
  const entries = [
    null, {}, { date: "2026-12-10", weight: " " },
    { date: "2026-12-09", weight: false, waist: Infinity },
    { date: "2026-12-08", weight: -1 },
    { date: "2026-12-07", weight: NaN },
    { date: "2026-12-11", weight: 72 },
    { date: "2026-02-30", weight: 72 },
    { date: "2026-2-03", weight: 72 },
    { date: "2026-12-10T00:00:00", weight: 72 },
    { date: 20261210, weight: 72 },
  ];
  const result = summarizeBodyMeasurements(entries, "2026-12-10");
  assert.equal(result.currentWeight.average, null);
  assert.equal(result.currentWeight.count, 0);
  assert.equal(result.latestWeight, null);
  assert.equal(result.latestWaist, null);
  assert.deepEqual(summarizeBodyMeasurements(null, "2026-12-10"), summarizeBodyMeasurements([], "2026-12-10"));
});

test("an explicitly recorded zero retains existing measurement semantics", () => {
  const result = summarizeBodyMeasurements([{ date: "2026-12-10", weight: 0, waist: "0" }], "2026-12-10");
  assert.equal(result.currentWeight.average, 0);
  assert.equal(result.currentWeight.count, 1);
  assert.deepEqual(result.latestWeight, { date: "2026-12-10", value: 0 });
  assert.deepEqual(result.latestWaist, { date: "2026-12-10", value: 0 });
});

test("date windows cross leap days and year boundaries without dropping dates", () => {
  const leap = summarizeBodyMeasurements([{ date: "2024-02-29", weight: 72 }], "2024-03-01");
  assert.equal(leap.currentWeight.start, "2024-02-24");
  assert.equal(leap.currentWeight.count, 1);
  const year = summarizeBodyMeasurements([{ date: "2025-12-31", weight: 72 }], "2026-01-01");
  assert.equal(year.currentWeight.start, "2025-12-26");
  assert.equal(year.previousWeight.end, "2025-12-25");
  assert.equal(year.currentWeight.count, 1);
  assert.throws(() => summarizeBodyMeasurements([], "2026-02-30"), RangeError);
  assert.throws(() => summarizeBodyMeasurements([], "not-a-date"), RangeError);
});
