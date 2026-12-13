// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { StrictMode } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import App from "../../src/App";

const asset = "/atlas/physical-v1/base.geojson";
const territories = "/atlas/political-v2/territories.geojson";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test("V2 shares the load, handles failures, retries and preserves the SVG on layout changes", async () => {
  const pending = Promise.withResolvers();
  const physical = vi.fn()
    .mockReturnValueOnce(pending.promise)
    .mockResolvedValueOnce(new Response("<html></html>", { headers: { "Content-Type": "text/html" } }))
    .mockResolvedValueOnce(new Response("{}", { headers: { "Content-Type": "application/json" } }))
    .mockResolvedValueOnce(new Response(readFileSync(`public${asset}`), {
      headers: { "Content-Type": "application/geo+json" },
    }));
  const request = vi.fn((url) => url === asset ? physical() : Promise.resolve(
    new Response(readFileSync(`public${url}`), { headers: { "Content-Type": "application/geo+json" } })
  ));
  vi.stubGlobal("fetch", request);
  window.history.replaceState({}, "", "/historical-map-v2");
  render(<StrictMode><App /></StrictMode>);
  await screen.findByText("Drawing the physical map…");
  expect(request).toHaveBeenCalledTimes(3);
  for (const url of ["/atlas/awmc-200/provinces.geojson", asset, territories]) {
    expect(request).toHaveBeenCalledWith(url, { headers: { Accept: "application/geo+json, application/json" } });
  }
  pending.resolve(new Response(null, { status: 503 }));
  for (let count = 1; count <= 3; count++) {
    await screen.findByRole("alert");
    expect(physical).toHaveBeenCalledTimes(count);
    expect(screen.getByRole("link", { name: "Home" }).getAttribute("href")).toBe("/");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  }

  const svg = await screen.findByRole("img", { name: /Political map.*30 BC/ });
  const land = svg.querySelector("#atlas-land");
  const path = land.getAttribute("d");
  expect(path).toMatch(/^M/);
  fireEvent.click(screen.getByRole("button", { name: "Fit map" }));
  expect(screen.getByRole("button", { name: "Show detail" })).toBeTruthy();
  expect(svg.querySelector("#atlas-land")).toBe(land);
  expect(land.getAttribute("d")).toBe(path);
  expect(request).toHaveBeenCalledTimes(6);

  fireEvent.click(screen.getByRole("link", { name: "Home" }));
  expect(window.location.pathname).toBe("/");
});

test("home offers just the interactive atlas without preloading map data", () => {
  const request = vi.fn();
  vi.stubGlobal("fetch", request);
  window.history.replaceState({}, "", "/");
  render(<App />);
  const atlas = screen.getByRole("link", { name: "Open interactive atlas" });
  expect(atlas.getAttribute("href")).toBe("/historical-map-v2");
  expect(document.querySelectorAll('a[href^="/historical-map"]')).toHaveLength(1);
  expect(request).not.toHaveBeenCalled();
});

test("old bookmarks open the atlas and retain the year, query and fragment", async () => {
  vi.stubGlobal("fetch", vi.fn(async (url) => new Response(readFileSync(`public${url}`), {
    headers: { "Content-Type": "application/geo+json" },
  })));
  window.history.replaceState({}, "", "/historical-map?year=117&source=bookmark#atlas-title");
  render(<App />);
  await screen.findByRole("img", { name: /Political map.*117 AD/ });
  expect(window.location.pathname).toBe("/historical-map-v2");
  expect(window.location.search).toBe("?year=117&source=bookmark");
  expect(window.location.hash).toBe("#atlas-title");
  expect(screen.getByRole("slider").max).toBe("1229");
  expect(document.querySelector('a[href="/historical-map"]')).toBeNull();
});
