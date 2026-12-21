export function isValidYear(value: string): boolean {
  return /^\d{4}$/.test(value) && Number(value) >= 1900 && Number(value) <= 2100;
}

export function showYearError(value: string, blurred: boolean): boolean {
  return !isValidYear(value) && (blurred ? value !== "" : !/^\d{0,3}$/.test(value));
}
