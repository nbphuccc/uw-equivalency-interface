import { useTranslation } from "react-i18next";
import { colleges, getCollegeLogo } from "../utils/collegeGrouping";
import "./CollegeSelector.css";

type Props = {
  selected: string;
  pendingCount: number | undefined;
  onOpenTranscript: () => void;
  onChange: (collegeName: string, collegeGroup: string) => void;
};

export default function CollegeSelector({ selected, onChange, pendingCount, onOpenTranscript }: Props) {
  const { t } = useTranslation();
  const isListedCollege = colleges.some((college) => college.name === selected);
  const selectedLogo = getCollegeLogo(selected);

  return (
  <div className="college-selector">
    <label
      className="college-selector-label"
      htmlFor="college-select"
    >
      {t("college.selectCollege")}
    </label>

    <div className="college-select-column">
      <div className="college-select-wrapper">
        <select
          id="college-select"
          className="college-select"
          value={selected}
          onChange={(e) => {
            const opt = colleges.find(
              (college) => college.name === e.target.value
            );

            if (opt) {
              onChange(opt.name, opt.group);
            }
          }}
        >
          <option value="">{t("college.placeholder")}</option>

          {selected && !isListedCollege && (
            <option value={selected} disabled>
              {selected}
            </option>
          )}

          {colleges.map((college) => (
            <option key={college.name} value={college.name}>
              {college.name}
            </option>
          ))}
        </select>

        <span className="college-select-arrow" aria-hidden="true">
          ▼
        </span>
      </div>

      {selectedLogo && (pendingCount !== undefined ? (
        <button
          type="button"
          className="college-transcript-button"
          onClick={onOpenTranscript}
          aria-label={t("college.reopen", { college: selected, count: pendingCount })}
        >
          <img className="college-selected-logo" src={selectedLogo} alt={t("college.logo", { college: selected })} />
          {pendingCount > 0 && (
            <span className="college-transcript-pending">
              {t("college.pending", { count: pendingCount })}
            </span>
          )}
        </button>
      ) : (
        <img
          className="college-selected-logo"
          src={selectedLogo}
          alt={t("college.logo", { college: selected })}
        />
      ))}

      
    </div>
  </div>
);
}
