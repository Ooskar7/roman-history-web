import { historicalMapStages } from "../historicalMapStages.js";
import { yearToIndex } from "../../utils/atlas/years.js";

// Reuse V1's bookmarks only. Their artwork and descriptions are not evidence
// for the political layer. The opening bookmark denotes the foundation era.
export const milestones = historicalMapStages.map(({ year, label, title }) => ({
  index: yearToIndex(year),
  label,
  title: year === -754 ? "Foundation era" : title,
}));

// Shortcuts back to the reviewed pilot from years with no political overlay.
export const featuredYears = [-31, -30, -29, -28];
