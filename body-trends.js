import { addDays, bodyMeasurementValue, toIsoDate } from "./lib.js";

function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00`);
  return Number.isFinite(date.getTime()) && toIsoDate(date) === value;
}

/**
 * Summarize recorded measurements without filling gaps or rewriting history.
 * Weight windows are the seven dates ending today and the preceding seven dates.
 * A change is returned only with at least three distinct weigh-in dates in each
 * window; this is a reporting rule, not evidence of a change in body composition.
 */
export function summarizeBodyMeasurements(entries = [], today = toIsoDate()) {
  if (!validDate(today)) throw new RangeError("A valid YYYY-MM-DD date is required.");
  const date = new Date(`${today}T12:00:00`);
  const daysAgo = (days) => toIsoDate(addDays(date, -days));
  const byDate = new Map();
  for (const entry of Array.isArray(entries) ? entries : []) {
    if (!validDate(entry?.date) || entry.date > today) continue;
    const row = byDate.get(entry.date) || { date: entry.date };
    for (const field of ["weight", "waist"]) {
      const value = bodyMeasurementValue(entry[field]);
      if (value !== null) row[field] = value;
    }
    byDate.set(entry.date, row);
  }
  const recorded = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
  const latest = (field) => {
    const entry = recorded.findLast((row) => row[field] !== undefined);
    return entry ? { date: entry.date, value: entry[field] } : null;
  };
  const weightWindow = (start, end) => {
    const values = recorded.filter((row) => row.date >= start && row.date <= end && row.weight !== undefined)
      .map((row) => row.weight);
    return {
      start,
      end,
      average: values.length ? values.reduce((total, value) => total + value, 0) / values.length : null,
      count: values.length,
    };
  };
  const currentWeight = weightWindow(daysAgo(6), today);
  const previousWeight = weightWindow(daysAgo(13), daysAgo(7));
  return {
    currentWeight,
    previousWeight,
    latestWeight: latest("weight"),
    latestWaist: latest("waist"),
    weightChange: currentWeight.count >= 3 && previousWeight.count >= 3
      ? currentWeight.average - previousWeight.average : null,
  };
}
