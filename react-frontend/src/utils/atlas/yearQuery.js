import { FIRST_YEAR, LAST_YEAR } from "./years.js";

export const DEFAULT_YEAR = -30;

export function parseYear(value) {
  if (!/^-?[1-9]\d{0,2}$/.test(value)) return null;
  const year = Number(value);
  return year >= FIRST_YEAR && year <= LAST_YEAR ? year : null;
}

export function readYear(search) {
  const values = new URLSearchParams(search).getAll("year");
  if (!values.length) return DEFAULT_YEAR;
  return values.length === 1 ? parseYear(values[0]) : null;
}

export function yearSearch(search, year) {
  const params = new URLSearchParams(search);
  params.set("year", String(year));
  return `?${params}`;
}
