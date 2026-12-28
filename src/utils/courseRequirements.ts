export function courseRequirements(text: string) {
  const corequisite = /\bco-?requisites?\b/i;
  if (!corequisite.test(text)) return { kind: "prerequisite" as const, lines: [text] };

  const lines = text.trim().split(/\s+(?=(?:co-?requisites?|prerequisites?)\s*:)|(?<=[.!?])\s+(?=[^.!?]*\b(?:co-?requisites?|prerequisites?)\b)/i);
  const mixed = lines.some((line, index) => corequisite.test(line) &&
    lines.some((other, j) => j !== index && /\bprerequisites?\b/i.test(other)));
  if (mixed) return { kind: "requirements" as const, lines };

  const content = text.trim().replace(/^co-?requisites?\s*:\s*/i, "")
    .replace(/\p{L}/u, letter => letter.toUpperCase());
  return { kind: "corequisite" as const, lines: [content] };
}
