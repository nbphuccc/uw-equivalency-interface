import { useTranslation } from "react-i18next";
import "./SearchHistory.css";

type Props = {
  index: number;
  count: number;
  labels?: [string, string];
  onNavigate: (index: number) => void;
};

export default function SearchHistory({ index, count, onNavigate, labels }: Props) {
  const { t } = useTranslation();
  return (
    <div className="search-history">
      <button type="button" disabled={index <= 0} onClick={() => onNavigate(index - 1)}>
        {labels?.[0] ?? t("search.prevSearch")}
      </button>
      <button type="button" disabled={index >= count - 1} onClick={() => onNavigate(index + 1)}>
        {labels?.[1] ?? t("search.nextSearch")}
      </button>
    </div>
  );
}
