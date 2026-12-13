// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { MemoryRouter } from "react-router-dom";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import HistoricalMapV2Page from "../../src/pages/HistoricalMapV2Page";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

test("year changes synchronize the legend, paths and evidence without refetching or moving land", async () => {
  const request = vi.fn(async (url) => new Response(readFileSync(`public${url}`), {
    headers: { "Content-Type": "application/geo+json" },
  }));
  vi.stubGlobal("fetch", request);
  render(<MemoryRouter initialEntries={["/historical-map-v2?year=-31"]}><HistoricalMapV2Page /></MemoryRouter>);
  const map = await screen.findByRole("img", { name: /Political map.*31 BC/ });
  const coast = map.querySelector("#atlas-land");
  const original = coast.getAttribute("d");
  const territory = (region) => map.querySelector(`[data-region="${region}"] path`);
  const egypt = territory("egypt").getAttribute("d");
  const rome = territory("roman-extent").getAttribute("d");
  const before = territory("egypt").getAttribute("fill");
  const key = () => within(screen.getByRole("list", { name: "Political legend" }));
  expect(key().getByText("Ptolemaic Kingdom")).toBeTruthy();
  expect(screen.getByRole("heading", { name: "The Battle of Actium" })).toBeTruthy();

  fireEvent.click(screen.getByRole("button", { name: "Next year" }));
  expect(territory("egypt").getAttribute("d")).toBe(egypt);
  expect(territory("egypt").getAttribute("fill")).not.toBe(before);
  expect(territory("roman-extent").getAttribute("d")).not.toBe(rome);
  expect(key().getByText("Client of Rome")).toBeTruthy();
  expect(key().queryByText("Ptolemaic Kingdom")).toBeNull();
  expect(screen.getByRole("heading", { name: "Rome annexes Egypt" })).toBeTruthy();
  fireEvent.click(screen.getByText(/Sources and border uncertainty/));
  expect(screen.getByText(/Cliopatria still calls/)).toBeTruthy();
  expect(within(screen.getByRole("list", { name: "References" })).getByRole("link", { name: "CC BY 4.0" }).getAttribute("href"))
    .toBe("https://creativecommons.org/licenses/by/4.0/");

  fireEvent.click(screen.getByRole("button", { name: "Next milestone" }));
  expect(screen.getByText(/No reviewed territorial coverage/)).toBeTruthy();
  expect(territory("egypt")).toBeNull();
  expect(screen.queryByText(/Rome annexes Egypt/)).toBeNull();
  expect(screen.queryByText(/Sources and border uncertainty/)).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "31 BC" }));
  expect(territory("egypt").getAttribute("fill")).toBe(before);
  expect(territory("roman-extent").getAttribute("d")).toBe(rome);
  expect(screen.getByRole("img", { name: /31 BC/ })).toBe(map);
  expect(map.querySelector("#atlas-land")).toBe(coast);
  expect(coast.getAttribute("d")).toBe(original);

  vi.useFakeTimers();
  fireEvent.click(screen.getByRole("button", { name: "Play" }));
  act(() => vi.advanceTimersByTime(1000));
  expect(territory("egypt").getAttribute("fill")).not.toBe(before);
  expect(screen.getByRole("heading", { name: "Rome annexes Egypt" })).toBeTruthy();
  act(() => vi.advanceTimersByTime(3000));
  expect(screen.getByText("No reviewed territorial coverage for 27 BC.")).toBeTruthy();
  expect(territory("egypt")).toBeNull();
  expect(map.querySelector("#atlas-land")).toBe(coast);
  expect(request).toHaveBeenCalledTimes(2);
});
