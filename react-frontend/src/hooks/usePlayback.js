import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useNavigationType } from "react-router-dom";
import { FIRST_YEAR, YEAR_COUNT, indexToYear, yearToIndex } from "../utils/atlas/years";
import { readYear, yearSearch } from "../utils/atlas/yearQuery";

const lastIndex = YEAR_COUNT - 1;

function fromLocation(location) {
  const year = readYear(location.search);
  return { index: yearToIndex(year ?? FIRST_YEAR), playing: false, action: year === null ? "replace" : null };
}

export default function usePlayback() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const navigate = useNavigate();
  const [previous, setPrevious] = useState(location);
  const [cursor, setCursor] = useState(() => fromLocation(location));
  const [speed, setSpeed] = useState(1);
  const [restartCount, setRestartCount] = useState(0);
  const lastWrite = useRef(0);

  // Restore Back/Forward before drawing. Our own PUSH and REPLACE writes
  // acknowledge the cursor and must not interrupt a running clock.
  if (previous !== location) {
    setPrevious(location);
    if (navigationType === "POP") setCursor(fromLocation(location));
  }

  const { index, playing, action } = cursor;
  const year = indexToYear(index);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      setCursor((current) => {
        if (!current.playing) return current;
        const next = current.index + 1;
        return { index: next, playing: next < lastIndex, action: "replace" };
      });
    }, 1000 / speed);
    return () => clearInterval(timer);
  }, [playing, speed, restartCount]);

  useEffect(() => {
    if (!action || readYear(location.search) === year) return;
    function write() {
      lastWrite.current = Date.now();
      navigate({ search: yearSearch(location.search, year) }, { replace: action !== "push" });
    }
    // Browser history has rate limits. Coalesce continuous input while
    // drawing every selection, and flush immediately on pause or at the end.
    if (action === "scrub" || (playing && action === "replace")) {
      const delay = lastWrite.current + 400 - Date.now();
      if (delay > 0) {
        const pending = setTimeout(write, delay);
        return () => clearTimeout(pending);
      }
    }
    write();
  }, [action, location.search, navigate, playing, year]);

  function seek(index, action = "push") {
    setCursor({ index, playing: false, action });
  }

  function pause() {
    setCursor((current) => ({ ...current, playing: false, action: "replace" }));
  }

  function restart() {
    setRestartCount((count) => count + 1);
    setCursor({ index: 0, playing: true, action: "push" });
  }

  function toggle() {
    if (playing) pause();
    else if (index === lastIndex) restart();
    else setCursor({ index, playing: true, action: null });
  }

  return { index, year, playing, speed, setSpeed, seek, pause, restart, toggle };
}
