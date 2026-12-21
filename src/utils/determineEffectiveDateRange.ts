import { getDB } from "../db/loadDB";
import type { Quarter, QuarterYear, TermRange } from "../types/type";

export type QuarterMatcher = (rowid: number, date: QuarterYear) => boolean;

export async function loadQuarterMatcher(): Promise<QuarterMatcher> {
  const db = await getDB("en");
  const [result] = db.exec("SELECT rowid, effective_date FROM equivalencies");
  const dates = new Map<number, string>();
  for (const [rowid, date] of result?.values ?? []) {
    dates.set(Number(rowid), String(date ?? "").trim());
  }
  return (rowid, { quarter, year }) => {
    if (!quarter || year === undefined) return true;
    const date = dates.get(rowid);
    return date !== undefined && (!date || matchesEffectiveDate(quarter as Quarter, year, date));
  };
}

const quarterOrder: Record<Quarter, number> = {
  WIN: 0,
  SPR: 1,
  SUM: 2,
  AUT: 3,
};

function toValue(quarter: Quarter, year: number): number {
  return year * 4 + quarterOrder[quarter];
}

const term = String.raw`(AUT|WIN|SPR|SUM) Qtr\. (\d{4})`;
const boundedRange = new RegExp(`^${term} thru ${term}$`);
const startingTerm = new RegExp(`^${term}$`);
const singleTerm = new RegExp(`^${term} only$`);
const beforeTerm = new RegExp(`^Prior to ${term}$`);
const sharedStartRange = new RegExp(
  `^${term} thru ${term} for [^;]+?,\\s*thru ${term} for [^;]+$`
);

function termAt(match: RegExpMatchArray, index: number): number {
  return toValue(match[index] as Quarter, Number(match[index + 1]));
}

function parseRange(clause: string): TermRange | undefined {
  // A course list such as "for 231, 232" qualifies the entire preceding range.
  const dates = clause.trim().replace(/ for [^;]+$/, "");
  const bounded = dates.match(boundedRange);
  if (bounded) return { start: termAt(bounded, 1), end: termAt(bounded, 3) };

  const starting = dates.match(startingTerm);
  if (starting) return { start: termAt(starting, 1), end: Infinity };

  const single = dates.match(singleTerm);
  if (single) {
    const value = termAt(single, 1);
    return { start: value, end: value };
  }

  const before = dates.match(beforeTerm);
  if (before) return { start: -Infinity, end: termAt(before, 1) - 1 };
}

function matchesEffectiveDate(
  inputQuarter: Quarter,
  inputYear: number,
  effectiveDate: string
): boolean {
  const text = effectiveDate.trim();
  if (text.toLowerCase() === "see individual entries") return true;

  const input = toValue(inputQuarter, inputYear);
  const shared = text.match(sharedStartRange);
  if (shared) {
    const terms = [termAt(shared, 1), termAt(shared, 3), termAt(shared, 5)];
    return input >= Math.min(...terms) && input <= Math.max(...terms);
  }

  const ranges = text.split(/;|,\s*and\s+/).map(parseRange);
  return ranges.every(range => range !== undefined) &&
    ranges.some(range => input >= range.start && input <= range.end);
}
