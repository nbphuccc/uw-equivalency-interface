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

export type HighlightMap = Map<number, number[]>;

function findPrefixEnd(tokens: Token[], start: number): number {
  let end = start;

  while (true) {
    const space = tokens[end + 1];
    const next = tokens[end + 2];

    if (
      !space ||
      !next ||
      space.type !== "space" ||
      next.type !== "word" ||
      (!isPrefix(next.text) && !isSingleLetter(next.text))
    ) {
      return end;
    }

    end += 2;
  }
}

export function buildHighlightMap(tokens: Token[]): HighlightMap {
  const highlightMap: HighlightMap = new Map();
  let currentPrefix: [number, number] | null = null;
  let firstSuffix = true;

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];

    if (token.type !== "word") continue;

    if (isPrefix(token.text) || isSingleLetter(token.text)) {
      const end = findPrefixEnd(tokens, i);
      currentPrefix = [i, end];
      firstSuffix = true;
      i = end;
      continue;
    }

    if (!isSuffix(token.text) || !currentPrefix) continue;

    const [start, end] = currentPrefix;
    const highlightedIndices: number[] = [];

    for (let j = start; j <= end; j++) {
      highlightedIndices.push(j);
    }

    highlightedIndices.push(i);

    if (firstSuffix) {
      for (let j = start; j <= end; j++) {
        highlightMap.set(j, highlightedIndices);
      }

      firstSuffix = false;
    }

    highlightMap.set(i, highlightedIndices);
  }

  return highlightMap;
}
