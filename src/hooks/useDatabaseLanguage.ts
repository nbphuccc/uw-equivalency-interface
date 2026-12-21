import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { getDB } from "../db/loadDB";
import type { Equivalency } from "../types/type";

import { loadQuarterMatcher, type QuarterMatcher } from "../utils/determineEffectiveDateRange";

function rowLookup(db: Awaited<ReturnType<typeof getDB>>) {
  const cache = new Map<number, Equivalency>();
  return (row: Equivalency) => {
    const cached = cache.get(row.rowid);
    if (cached) return cached;
    const stmt = db.prepare("SELECT rowid, * FROM equivalencies WHERE rowid = ?", [row.rowid]);
    try {
      if (!stmt.step()) throw new Error(`Missing equivalency ${row.rowid}`);
      const localized = stmt.getAsObject() as Equivalency;
      cache.set(row.rowid, localized);
      return localized;
    } finally {
      stmt.free();
    }
  };
}

export function useDatabaseLanguage() {
  const { i18n } = useTranslation();
  const [language, setLanguage] = useState("en");
  const [lookup, setLookup] = useState(() => (row: Equivalency) => row);
  const [error, setError] = useState("");
  const [matchesQuarterYear, setMatcher] = useState<QuarterMatcher>();
  const request = useRef(0);

  useEffect(() => {
    let active = true;
    loadQuarterMatcher().then(matcher => { if (active) setMatcher(() => matcher); }).catch(error => { if (active) setError(String(error)); });
    return () => { active = false; };
  }, []);

  async function changeLanguage(next: string) {
    const id = ++request.current;
    setLanguage(next);
    setError("");
    try {
      const db = await getDB(next);
      if (id !== request.current) return;
      setLookup(() => rowLookup(db));
      void i18n.changeLanguage(next);
    } catch (error) {
      if (id !== request.current) return;
      setLanguage(i18n.resolvedLanguage ?? "en");
      setError(String(error));
    }
  }

  return { language, changeLanguage, lookup, matchesQuarterYear, error };
}
