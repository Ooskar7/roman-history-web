import { formatHistoricalYear } from "../historicalYearUtils.js";

export const FIRST_YEAR = -754;
export const LAST_YEAR = 476;
export const YEAR_COUNT = LAST_YEAR - FIRST_YEAR;

export function yearToIndex(year) {
  if (!Number.isInteger(year) || year === 0 || year < FIRST_YEAR || year > LAST_YEAR) {
    throw new RangeError("Invalid atlas year");
  }
  return year - FIRST_YEAR - (year > 0 ? 1 : 0);
}

export function indexToYear(index) {
  if (!Number.isInteger(index) || index < 0 || index >= YEAR_COUNT) {
    throw new RangeError("Invalid timeline index");
  }
  return FIRST_YEAR + index + (index >= -FIRST_YEAR ? 1 : 0);
}

export function formatYear(year) {
  yearToIndex(year);
  return formatHistoricalYear(year);
}

export function stepYear(year, offset) {
  return indexToYear(yearToIndex(year) + offset);
}

export function compareYears(a, b) {
  return Math.sign(yearToIndex(a) - yearToIndex(b));
}
