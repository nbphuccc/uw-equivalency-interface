import { useEffect, useState } from "react";
import { loadQuarterMatcher, type QuarterMatcher } from "../utils/determineEffectiveDateRange";

export function useQuarterMatcher() {
  const [matchesQuarterYear, setMatcher] = useState<QuarterMatcher>();
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    loadQuarterMatcher().then(matcher => {
      if (active) setMatcher(() => matcher);
    }).catch(error => {
      if (active) setError(String(error));
    });
    return () => { active = false; };
  }, []);

  return { matchesQuarterYear, error };
}
