// @vitest-environment jsdom
import { StrictMode } from "react";
import { MemoryRouter, useLocation, useNavigate } from "react-router-dom";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import Timeline from "../../src/components/HistoricalMapV2/Timeline";
import usePlayback from "../../src/hooks/usePlayback";

function Journey() {
  const playback = usePlayback();
  const location = useLocation();
  const navigate = useNavigate();
  return (
    <>
      <Timeline playback={playback} />
      <span data-testid="query">{location.search}</span>
      <button onClick={() => navigate(-1)}>Back</button>
      <button onClick={() => navigate(1)}>Forward</button>
    </>
  );
}

function start(search = "") {
  vi.useFakeTimers();
  return render(
    <StrictMode>
      <MemoryRouter initialEntries={[`/historical-map-v2${search}`]}>
        <Journey />
      </MemoryRouter>
    </StrictMode>
  );
}

const slider = () => screen.getByRole("slider");
const date = () => slider().getAttribute("aria-valuetext");
const query = () => screen.getByTestId("query").textContent;
const button = (name) => screen.getByRole("button", { name });
const click = (name) => fireEvent.click(button(name));
const change = (element, value) => fireEvent.change(element, { target: { value } });
const advance = (ms) => act(() => vi.advanceTimersByTime(ms));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

test("invalid links recover at the first year and milestones use strict neighbors", () => {
  start("?view=full&year=0");
  expect(query()).toBe("?view=full&year=-754");
  expect(button("Previous year").disabled).toBe(true);
  expect(button("Previous milestone").disabled).toBe(true);
  click("Next milestone");
  expect(date()).toBe("509 BC");
  click("Next year");
  click("Previous milestone");
  expect(date()).toBe("509 BC");
  change(screen.getByLabelText("Milestones"), "1229");
  expect(query()).toBe("?view=full&year=476");
  expect(button("Next year").disabled).toBe(true);
  expect(button("Next milestone").disabled).toBe(true);
});

test("direct entry rejects signed numbers, zero and years outside the selected era", () => {
  start();
  const number = screen.getByLabelText("Year number");
  const era = screen.getByLabelText("Era");
  for (const raw of ["0", "-1", "3.5", "755"]) {
    change(number, raw);
    click("Go");
    expect(number.validity.valid).toBe(false);
    expect(date()).toBe("30 BC");
  }
  change(number, "500");
  change(era, "AD");
  click("Go");
  expect(number.validity.valid).toBe(false);
  change(number, "117");
  click("Go");
  expect(date()).toBe("117 AD");
  expect(query()).toBe("?year=117");
  expect(screen.getByLabelText("Era").value).toBe("AD");
});

test("scrubs replace history, explicit seeks push and Back cancels the running clock", () => {
  start("?year=-31");
  click("Next year");
  change(slider(), "753");
  change(slider(), "754");
  expect(date()).toBe("1 AD");
  fireEvent.pointerUp(slider());
  expect(query()).toBe("?year=1");
  click("Play");
  advance(1000);
  expect(query()).toBe("?year=2");
  click("Back");
  advance(2000);
  expect(date()).toBe("31 BC");
  click("Forward");
  expect(date()).toBe("2 AD");
  expect(button("Play")).toBeTruthy();
});

test("one StrictMode clock crosses eras, switches speed and pauses on a manual seek", () => {
  start("?year=-1");
  advance(3000);
  expect(date()).toBe("1 BC");
  click("Play");
  advance(999);
  expect(date()).toBe("1 BC");
  advance(1);
  expect(date()).toBe("1 AD");
  change(screen.getByLabelText("Playback speed"), "10");
  advance(300);
  expect(date()).toBe("4 AD");
  click("Pause");
  expect(query()).toBe("?year=4");
  advance(5000);
  expect(date()).toBe("4 AD");
  click("Play");
  click("Previous year");
  advance(1000);
  expect(date()).toBe("3 AD");
  expect(vi.getTimerCount()).toBe(0);
});

test("playback stops exactly at the end, restarts from 754 BC and cleans up on unmount", () => {
  const { unmount } = start("?year=475");
  click("Play");
  advance(5000);
  expect(date()).toBe("476 AD");
  expect(query()).toBe("?year=476");
  expect(button("Play")).toBeTruthy();
  expect(vi.getTimerCount()).toBe(0);
  click("Restart playback");
  expect(date()).toBe("754 BC");
  advance(900);
  click("Restart playback");
  advance(100);
  expect(date()).toBe("754 BC");
  advance(900);
  expect(date()).toBe("753 BC");
  unmount();
  expect(vi.getTimerCount()).toBe(0);
});
