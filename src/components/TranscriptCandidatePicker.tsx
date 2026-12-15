import { useTranslation } from "react-i18next";
import type { Equivalency } from "../types/type";

type Props = {
  candidates: Equivalency[];
  selected?: Equivalency;
  onSelect: (candidate: Equivalency | undefined) => void;
};

export default function TranscriptCandidatePicker({ candidates, selected, onSelect }: Props) {
  const { t } = useTranslation();
  return (
    <div className="transcript-candidates">
      <h4>{t("candidates.chooseAnEquivalency")}</h4>

      {candidates.length === 0 ? (
        <p>{t("candidates.noCandidatesFound")}</p>
      ) : (
        candidates.map((candidate) => (
          <button
            key={candidate.rowid}
            type="button"
            className="transcript-candidate"
            aria-pressed={selected?.rowid === candidate.rowid}
            onClick={() => onSelect(selected?.rowid === candidate.rowid ? undefined : candidate)}
          >
            <div>
              <strong>
                {candidate.community_college_course}
              </strong>
            </div>

            <div>
              {t("candidates.equivalent", { value: candidate.uw_equivalent })}
            </div>

            <div>
              {t("candidates.requirement", { value: candidate.uw_req })}
            </div>

            <div>
              {t("candidates.effectiveDate", { value: candidate.effective_date })}
            </div>
          </button>
        ))
      )}
    </div>
  );
}
