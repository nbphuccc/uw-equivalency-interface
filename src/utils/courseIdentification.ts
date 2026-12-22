import type { Token } from "../types/type";

export function tokenize(text: string): Token[] {
  return text
    .split(/(\s+|,|;|\/|\(|\)|\[|\])/)
    .filter(Boolean)
    .map((text) => ({
      text,
      type: /^\s+$/.test(text)
        ? "space"
        : /^[A-Z0-9.&-]+$/.test(text)
          ? "word"
          : "other",
    }));
}

export function isSingleLetter(text: string): boolean {
  return /^[A-Z]$/.test(text);
}

export function isPrefix(text: string): boolean {
  return /^[A-Z&-]{2,}$/.test(text);
}

export function isSuffix(text: string): boolean {
  // Exclude uppercase letters only
  if (/^[A-Z]+$/.test(text)) {
    return false;
  }

  // Special case: exactly ###A-B
  if (/^\d{3}[A-Z]-[A-Z]$/.test(text)) {
    return true;
  }

  return text.includes(".")
    ? /^[A-Z0-9.]{4,}$/.test(text)
    : /^[A-Z0-9.]{3,}$/.test(text);
}
