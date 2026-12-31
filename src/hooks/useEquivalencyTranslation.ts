import { useTranslation } from "react-i18next";
import { es } from "../scripts/es";
import { vi } from "../scripts/vi";
import { createTranslator, type Translator } from "../scripts/translateEquivalency";

const spanish = createTranslator(es);
const vietnamese = createTranslator(vi);
const english: Translator = (_, value) => value;

export function useEquivalencyTranslation(): Translator {
  const { i18n } = useTranslation();
  switch (i18n.resolvedLanguage) {
    case "es": return spanish;
    case "vi": return vietnamese;
    default: return english;
  }
}
