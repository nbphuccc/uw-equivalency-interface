import { useEquivalencyTranslation } from "../hooks/useEquivalencyTranslation";
import { useTranslation } from "react-i18next";
import { useContext } from "react";
import { PlannerMembershipContext } from "./PlannerMembershipContext";
import type { Equivalency } from "../types/type";

type Props = {
  emptyMessage: string;
  candidates: Equivalency[];
  selected?: Equivalency;
  onSelect: (candidate: Equivalency | undefined) => void;
};

export default function TranscriptCandidatePicker({ candidates, selected, onSelect, emptyMessage }: Props) {
  const { t } = useTranslation();
  const translate = useEquivalencyTranslation();
  const plannerIds = useContext(PlannerMembershipContext);
  return (
    <div className="transcript-candidates">
      <h4>{t("candidates.chooseAnEquivalency")}</h4>

      {candidates.length === 0 ? (
        <p>{emptyMessage}</p>
      ) : (
        candidates.map((candidate) => (
          <button
            key={candidate.rowid}
            type="button"
            className="transcript-candidate"
            data-in-planner={plannerIds.has(candidate.rowid)}
            aria-pressed={selected?.rowid === candidate.rowid}
            onClick={() => onSelect(selected?.rowid === candidate.rowid ? undefined : candidate)}
          >
            <div className="transcript-candidate-title">
              <strong>
                {translate("community_college_course", candidate.community_college_course)}
              </strong>
              {plannerIds.has(candidate.rowid) && (
                <span className="candidate-planner-badge">{t("candidates.alreadyInPlanner")}</span>
              )}
            </div>

            <div>
              {t("candidates.equivalent", { value: translate("uw_equivalent", candidate.uw_equivalent) })}
            </div>

            <div>
              {t("candidates.requirement", { value: candidate.uw_req })}
            </div>

            <div>
              {t("candidates.effectiveDate", { value: translate("effective_date", candidate.effective_date) })}
            </div>
          </button>
        ))
      )}
    </div>
  );
}
