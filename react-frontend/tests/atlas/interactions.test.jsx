// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { StrictMode } from "react";
import { MemoryRouter } from "react-router-dom";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import HistoricalMapV2Page from "../../src/pages/HistoricalMapV2Page";

afterEach(() => {
  cleanup();
  document.body.style.overflow = "";
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const button = (name) => screen.getByRole("button", { name });
const click = (name) => fireEvent.click(button(name));
const selection = () => document.querySelector("#atlas-selection");

async function visit(year) {
  vi.stubGlobal("fetch", vi.fn(async (url) => new Response(readFileSync(`public${url}`), {
    headers: { "Content-Type": "application/geo+json" },
  })));
  render(
    <StrictMode>
      <MemoryRouter initialEntries={[`/historical-map-v2?year=${year}`]}>
        <HistoricalMapV2Page />
      </MemoryRouter>
    </StrictMode>
  );
  return screen.findByRole("img", { name: /Political map/ });
}

test("hover and selection use dated evidence, pause playback and clear on expiry", async () => {
  const svg = await visit(-31);
  const egypt = svg.querySelector("[data-region=egypt] path");
  fireEvent.pointerMove(egypt, { clientX: 100, clientY: 100 });
  expect(screen.getByRole("tooltip").textContent).toMatch(/Egypt.*31 BC.*Ptolemaic/);
  click("Play");
  fireEvent.click(egypt);
  expect(button("Play")).toBeTruthy();
  expect(screen.queryByRole("tooltip")).toBeNull();
  expect(selection().textContent).toContain("Ptolemaic Kingdom");
  expect(egypt.parentNode.dataset.selected).toBe("true");
  click("Next year");
  expect(selection().textContent).toContain("Rome");
  expect(selection().querySelector("strong").textContent).toBe("Rome");
  expect(screen.getByRole("link", { name: "Cleopatra VII" }).getAttribute("href")).toBe("/figure/21");
  fireEvent.click(within(selection()).getByRole("button", { name: /31 BC/ }));
  expect(selection().textContent).toContain("Ptolemaic Kingdom");
  click("Next milestone");
  expect(selection()).toBeNull();
  expect(svg.querySelector("[data-selected]")).toBeNull();
});

test("province, city and event targets stay independent of linework and text", async () => {
  const svg = await visit(200);
  const marker = () => svg.querySelector("[data-site=alexandria]");
  fireEvent.click(marker().querySelector("[data-kind=province] path"));
  expect(selection().textContent).toContain("Aegyptus");
  click("Explore Alexandria");
  expect(selection().querySelector("h2").textContent).toBe("Alexandria");
  click("Layers");
  const toggle = (name) => fireEvent.click(screen.getByRole("checkbox", { name }));
  toggle("Cities");
  expect(selection()).toBeNull();
  expect(marker().querySelector("[data-kind=province]")).toBeTruthy();
  expect(svg.querySelector("[data-kind=city]")).toBeNull();
  toggle("Geographical labels");
  expect(svg.querySelector(".atlas-labels, .atlas-region-label")).toBeNull();
  toggle("Political territories");
  expect(svg.querySelector("[data-region]")).toBeNull();
  expect(svg.querySelector(".atlas-province-lines")).toBeTruthy();
  toggle("Province divisions");
  expect(svg.querySelector(".atlas-province-lines, [data-kind=province]")).toBeNull();
  fireEvent.change(screen.getByRole("slider"), { target: { value: "724" } });
  fireEvent.click(marker().querySelector("[data-kind=event]"));
  expect(selection().textContent).toContain("Rome annexes Egypt");
  toggle("Historical events");
  expect(selection()).toBeNull();
  expect(svg.querySelector("[data-site]")).toBeNull();
  toggle("Cities");
  toggle("Political territories");
  expect(marker().querySelector("text")).toBeNull();
  expect(svg.querySelector("[data-region=egypt]")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Explore a settlement"), { target: { value: "roma" } });
  expect(selection().querySelector("h2").textContent).toBe("Rome");
});

test("fullscreen preserves camera, selection and year, traps focus and cleans up", async () => {
  document.body.style.overflow = "auto";
  const svg = await visit(200);
  const frame = screen.getByRole("region", { name: "Atlas map" });
  const wheel = vi.spyOn(frame, "removeEventListener");
  const outside = vi.spyOn(document, "removeEventListener");
  const original = svg.style.transform;
  fireEvent.click(within(screen.getByLabelText("Political legend")).getByRole("button", { name: /Roman sphere/ }));
  fireEvent.keyDown(frame, { key: "+" });
  const zoomed = svg.style.transform;
  expect(zoomed).not.toBe(original);
  fireEvent.keyDown(frame, { key: "ArrowRight" });
  const panned = svg.style.transform;
  expect(panned).not.toBe(zoomed);
  click("Fullscreen");
  const dialog = screen.getByRole("dialog");
  expect(document.activeElement).toBe(button("Exit fullscreen"));
  expect(document.body.style.overflow).toBe("hidden");
  expect(document.querySelector("nav").hasAttribute("inert")).toBe(true);
  const last = [...dialog.querySelectorAll("details.atlas-evidence > summary")].at(-1);
  fireEvent.keyDown(button("Previous year"), { key: "Tab", shiftKey: true });
  expect(document.activeElement.tagName).toBe("SUMMARY");
  expect(document.activeElement).toBe(last);
  fireEvent.keyDown(last, { key: "Tab" });
  expect(document.activeElement).toBe(button("Previous year"));
  click("Next year");
  click("Layers");
  fireEvent.keyDown(button("Layers"), { key: "Escape" });
  expect(screen.queryByRole("checkbox")).toBeNull();
  expect(screen.getByRole("dialog")).toBe(dialog);
  fireEvent.keyDown(dialog, { key: "Escape" });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(document.activeElement).toBe(button("Fullscreen"));
  expect(document.body.style.overflow).toBe("auto");
  expect(document.querySelector("nav").hasAttribute("inert")).toBe(false);
  expect(selection().textContent).toContain("Roman sphere");
  expect(screen.getByRole("img", { name: /201 AD/ })).toBe(svg);
  expect(svg.style.transform).toBe(panned);
  click("Reset map view");
  expect(svg.style.transform).toBe(original);
  click("Fullscreen");
  click("Layers");
  cleanup();
  expect(document.body.style.overflow).toBe("auto");
  expect(wheel).toHaveBeenCalledWith("wheel", expect.any(Function));
  expect(outside).toHaveBeenCalledWith("pointerdown", expect.any(Function));
});

test("the historical comparisons navigate through the same timeline and return focus to the map", async () => {
  const svg = await visit(200);
  fireEvent.click(screen.getByText("Compare nine turning points"));
  const link = await screen.findByRole("link", { name: /Hadrian’s Travels/ });
  expect(link.getAttribute("href")).toBe("https://www.worldhistory.org/article/1892/hadrians-travels/");
  const dates = within(link.closest("section"));
  fireEvent.click(dates.getByRole("button", { name: "117 AD" }));
  expect(svg.querySelector("[data-campaign]")).toBeTruthy();
  expect(document.activeElement).toBe(svg.parentNode);
  fireEvent.click(dates.getByRole("button", { name: "118 AD" }));
  expect(svg.querySelector("[data-campaign]")).toBeNull();
  expect(screen.getByRole("slider").getAttribute("aria-valuetext")).toBe("118 AD");
});
