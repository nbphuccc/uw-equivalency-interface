type Dictionary = Record<string, string>;
type Rule = [RegExp, (match: RegExpExecArray) => string];

export interface TranslationRules {
  courses: Dictionary;
  phrases: Dictionary;
  advisories: Dictionary;
  quarters: Dictionary;
  individual: string;
  only: string;
  connectors: Dictionary;
  rules: Rule[];
}

export type TranslationField = "community_college_course" | "uw_equivalent" | "effective_date" | "advisory";
export type Translator = (field: TranslationField, value: string) => string;

function escapePattern(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const courseRef = String.raw`(?:§\s*)?[A-Z][A-Z&-]*\s*(?:§\s*)?\d{1,3}[A-Z]?(?:-[A-Z])?`;
const number = String.raw`\d{1,3}[A-Z]?(?:-[A-Z])?`;
const refs = courseRef + "(?:(?:\\s*,\\s*|\\s+and\\s+|\\s+or\\s+|\\s*/\\s*)(?:" + courseRef + "|" + number + "))*";
const combined = new RegExp("(?<![A-Za-z])(see also|see now|see)\\s+(" + refs + ")\\s+combined\\s*(entry|entries)\\b(?:\\s+(for (?:Central|North|South) campus|above|below))?", "g");
const previous = new RegExp("\\bsee also previous (" + courseRef + "(?:-\\d{1,3})?) combined entry\\b", "g");
const term = String.raw`(?:AUT|WIN|SPR|SUM) Qtr\. \d{4}`;
const course = String.raw`(?:[A-Z][A-Z&-]*\s+)?\d{1,3}[A-Z]?`;
const clause = `(?:Prior to ${term}|${term}(?: thru ${term})?(?: only)?|thru ${term})(?: for ${course}(?:,\\s*${course})*)?`;
const validDate = new RegExp(`^${clause}(?:(?:;\\s*|,\\s*(?:and\\s+)?|\\s+and\\s+)${clause})*$`);

export function createTranslator(locale: TranslationRules): Translator {
  const byLength = (a: string, b: string) => b.length - a.length;
  const courseNames = Object.keys(locale.courses).sort(byLength);
  const alternatives = courseNames.map(name => {
    const pattern = escapePattern(name);
    return name.includes("campus")
      ? pattern.replace(/[a-z]/gi, c => `[${c.toLowerCase()}${c.toUpperCase()}]`)
      : pattern;
  });
  const coursePattern = new RegExp("(?<![A-Za-z])(?:" + alternatives.join("|") + ")(?![a-z])", "g");
  const courseLabels = new Map(courseNames.map(name => [name.toLowerCase(), locale.courses[name]]));
  const rules = [...locale.rules];
  for (const phrase of Object.keys(locale.phrases).sort(byLength)) {
    const pattern = escapePattern(phrase).replaceAll(" ", "\\s+");
    rules.push([new RegExp("(?<![A-Za-z])" + pattern + "(?![A-Za-z])", "y"), () => locale.phrases[phrase]]);
  }

  function translateCourse(original: string) {
    const text = original.replace(previous, "see also previous combined entry of $1")
      .replace(combined, (_, action, courses, entry, qualifier: string | undefined) =>
        `${action} combined ${entry} of ${courses}` + (qualifier ? " " + qualifier.replace(/^for /, "at ") : ""));
    const remaining = text.replace(coursePattern, " ").replace(/\b([A-Z][A-Z&-]*\s+\d{1,3})\s+[a-z]-[a-z]\b/g, "$1");
    if (/\p{L}/u.test(remaining.replace(/[A-Z]/g, ""))) return original;
    return text.replace(coursePattern, (phrase, offset: number) => {
      const before = text[offset - 1] === ")" ? " " : "";
      const after = /\p{Lu}/u.test(text[offset + phrase.length] ?? "") ? " " : "";
      return before + courseLabels.get(phrase.toLowerCase()) + after;
    });
  }

  function translateEquivalent(text: string) {
    let output = "";
    for (let pos = 0; pos < text.length;) {
      let longest = 0;
      let replacement = "";
      for (const [pattern, render] of rules) {
        pattern.lastIndex = pos;
        const match = pattern.exec(text);
        if (match && match[0].length > longest) {
          longest = match[0].length;
          replacement = render(match);
        }
      }
      if (longest) {
        output += replacement;
        pos += longest;
      } else {
        if (/\p{Ll}/u.test(text[pos])) return text;
        output += text[pos++];
      }
    }
    return output;
  }

  function translateDate(original: string) {
    const text = original.trim();
    if (!text) return "";
    if (text.toLowerCase() === "see individual entries") return locale.individual;
    if (!validDate.test(text)) return original;
    return text.replace(/(AUT|WIN|SPR|SUM) Qtr\. (\d{4})( only\b)?/g,
      (_, quarter: string, year: string, only: string | undefined) =>
        (only ? locale.only : "") + locale.quarters[quarter] + " " + year)
      .replace(/\b(Prior to|thru|for|and)\b/g, word => locale.connectors[word]);
  }

  const translate = {
    community_college_course: translateCourse,
    uw_equivalent: translateEquivalent,
    effective_date: translateDate,
    advisory: (value: string) => Object.hasOwn(locale.advisories, value) ? locale.advisories[value] : value,
  };
  const cache = new Map<string, string>();
  return (field, value) => {
    if (!value) return value;
    const key = field + ":" + value;
    const cached = cache.get(key);
    if (cached !== undefined) return cached;
    const result = translate[field](value);
    cache.set(key, result);
    return result;
  };
}
