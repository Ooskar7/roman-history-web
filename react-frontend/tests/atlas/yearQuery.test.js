import { expect, test } from "vitest";
import { readYear, yearSearch } from "../../src/utils/atlas/yearQuery";
import { indexToYear, YEAR_COUNT } from "../../src/utils/atlas/years";
import { milestones } from "../../src/data/atlas/milestones";

test("year URLs round-trip every selectable year and preserve unrelated parameters", () => {
  expect(readYear("?view=full")).toBe(-30);
  for (let index = 0; index < YEAR_COUNT; index++) {
    const year = indexToYear(index);
    const search = yearSearch("?view=full&year=10&year=11", year);
    expect(search).toBe(`?view=full&year=${year}`);
    expect(readYear(search)).toBe(year);
  }
});

test("year URLs reject ambiguous, invalid and out-of-range values", () => {
  for (const raw of ["", "0", "-0", "1.5", "1e2", "+2", "%2B2", "-755", "477", "117AD", "-31&year=-31", " 2", "02"]) {
    expect(readYear(`?year=${raw}`)).toBeNull();
  }
});

test("the ten V1 bookmarks have proportional positions on the annual range", () => {
  expect(milestones.map(({ index }) => indexToYear(index))).toEqual([-754, -509, -264, -146, -44, -27, 117, 284, 395, 476]);
});
