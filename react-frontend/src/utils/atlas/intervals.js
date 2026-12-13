import { LAST_YEAR, YEAR_COUNT, yearToIndex } from "./years.js";

// Records describe the close of each civil year. Only an exclusive end may
// extend one year beyond the last selectable year.
export function withInterval(record) {
  const start = yearToIndex(record.validFrom);
  const end = record.validUntil === LAST_YEAR + 1 ? YEAR_COUNT : yearToIndex(record.validUntil);
  if (end <= start) throw new RangeError(`Invalid interval for ${record.id}`);
  return { ...record, start, end };
}

export function activeAt(record, index) {
  return record.start <= index && index < record.end;
}

export function overlap(a, b) {
  return a.start < b.end && b.start < a.end;
}
