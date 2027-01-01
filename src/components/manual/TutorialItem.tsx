import { useTranslation } from "react-i18next";

export default function TutorialItem({ topic, onSelect }: { topic: "planner" | "imports" | "detail"; onSelect: () => void }) {
  const { t } = useTranslation();
  return (
    <button type="button" data-topic={topic} onClick={onSelect}>
      {t("manual." + topic)}
    </button>
  );
}
