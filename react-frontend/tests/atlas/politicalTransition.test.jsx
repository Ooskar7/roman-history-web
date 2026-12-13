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
  expect(territory("domain-rome")).toBeTruthy();
  expect(territory("egypt")).toBeNull();
  expect(screen.queryByRole("heading", { name: "Rome annexes Egypt" })).toBeNull();
  expect(screen.getByText(/Sources and border uncertainty · 27 BC/)).toBeTruthy();

  const picker = screen.getByLabelText("Jump to event");
  const jump = (label) => fireEvent.change(picker, {
    target: { value: [...picker.options].find((o) => o.text.startsWith(label)).value },
  });
  jump("200 AD");
  expect(map.querySelector(".atlas-province-lines")).toBeTruthy();
  expect(map.querySelector('[data-site="dacia"]')).toBeTruthy();
  jump("117 AD");
  expect(map.querySelector(".atlas-province-lines")).toBeNull();
  expect(map.querySelector("[data-campaign]")).toBeTruthy();
  expect(screen.getByRole("link", { name: /Five Good Emperors/ }).getAttribute("href")).toBe("/event/25");
  jump("754 BC");
  expect(screen.getByText(/Early Rome is shown as a settlement/)).toBeTruthy();
  expect(territory("domain-rome")).toBeNull();
  expect(map.querySelector("[data-campaign]")).toBeNull();
  expect(map.querySelector('[data-site="roma"]')).toBeTruthy();
  expect(map.querySelector('[data-site="dacia"]')).toBeNull();
  jump("31 BC");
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
  expect(screen.getByRole("heading", { name: "The Augustan settlement" })).toBeTruthy();
  expect(territory("egypt")).toBeNull();
  expect(map.querySelector("#atlas-land")).toBe(coast);
  expect(request).toHaveBeenCalledTimes(3);
});
