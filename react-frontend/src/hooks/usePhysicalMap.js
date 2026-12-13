import { useEffect, useState } from "react";
import { loadPhysicalMap } from "../utils/atlas/physicalMap";

export default function usePhysicalMap() {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({ status: "loading" });

  useEffect(() => {
    let active = true;
    loadPhysicalMap().then(
      (map) => { if (active) setState({ status: "ready", map }); },
      () => { if (active) setState({ status: "error" }); },
    );
    return () => { active = false; };
  }, [attempt]);

  function retry() {
    setState({ status: "loading" });
    setAttempt((previous) => previous + 1);
  }

  return { ...state, retry };
}
