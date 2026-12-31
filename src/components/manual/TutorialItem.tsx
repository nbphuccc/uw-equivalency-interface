import { useTranslation } from "react-i18next";

export default function TutorialItem({ topic }: { topic: "basic" | "planner" | "imports" | "detail" }) {
  const { t } = useTranslation();
  return (
    <details name="manual-topics" data-topic={topic}>
      <summary>{t("manual." + topic)}</summary>
      <p>{t("manual." + topic + "Help")}</p>
    </details>
  );
}
