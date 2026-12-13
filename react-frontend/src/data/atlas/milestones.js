import { formatYear, yearToIndex } from "../../utils/atlas/years.js";

export const milestones = [
  [-754, "Foundation era"],
  [-509, "Beginning of the Republic"],
  [-264, "Before the First Punic War"],
  [-146, "Destruction of Carthage"],
  [-44, "Caesar"],
  [-27, "Augustus"],
  [117, "Trajan's Maximum Extent"],
  [284, "Diocletian"],
  [395, "East and West Division"],
  [476, "Fall of the Western Roman Empire"],
].map(([year, title]) => ({
  index: yearToIndex(year),
  label: formatYear(year),
  title,
}));

// Selected entry points for the years without territorial polygons.
export const featuredYears = [-338, -241, 117, 395];
