import type { Equivalency } from "../types/type";

export function inactiveWithoutDate(row: Equivalency) {
  return row.current_course === 0 && !row.effective_date?.trim();
}
