import type { Quarter } from "../types/type";

export type QuarterYear = { quarter?: string; year?: number };

export function matchesQuarterYear(effectiveDate: string, { quarter, year }: QuarterYear): boolean {
  const date = effectiveDate?.trim();
  return !quarter || year === undefined || !date || matchesEffectiveDate(quarter as Quarter, year, date);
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

export function matchesEffectiveDate(
  inputQuarter: Quarter,
  inputYear: number,
  effectiveDate: string
): boolean {
  const input = toValue(inputQuarter, inputYear);

  // <QTR> Qtr. <Year>
  const startMatch = effectiveDate.match(
    /^(AUT|WIN|SPR|SUM) Qtr\. (\d{4})$/
  );

  if (startMatch) {
    const [, quarter, year] = startMatch;

    // Effective from this quarter onward
    return input >= toValue(
      quarter as Quarter,
      Number(year)
    );
  }

  // <QTR> Qtr. <Year> thru <QTR> Qtr. <Year>
  const rangeMatch = effectiveDate.match(
    /^(AUT|WIN|SPR|SUM) Qtr\. (\d{4}) thru (AUT|WIN|SPR|SUM) Qtr\. (\d{4})$/
  );

  if (rangeMatch) {
    const [, startQuarter, startYear, endQuarter, endYear] =
      rangeMatch;

    const start = toValue(
      startQuarter as Quarter,
      Number(startYear)
    );

    const end = toValue(
      endQuarter as Quarter,
      Number(endYear)
    );

    return input >= start && input <= end;
  }

  // <QTR> Qtr. <Year> only
  const onlyMatch = effectiveDate.match(
    /^(AUT|WIN|SPR|SUM) Qtr\. (\d{4}) only$/
  );

  if (onlyMatch) {
    const [, quarter, year] = onlyMatch;

    return input === toValue(
      quarter as Quarter,
      Number(year)
    );
  }

  // Prior to <QTR> Qtr. <Year>
  const priorMatch = effectiveDate.match(
    /^Prior to (AUT|WIN|SPR|SUM) Qtr\. (\d{4})$/
  );

  if (priorMatch) {
    const [, quarter, year] = priorMatch;

    return input < toValue(
      quarter as Quarter,
      Number(year)
    );
  }

  // Unknown effective-date format
  return false;
}
