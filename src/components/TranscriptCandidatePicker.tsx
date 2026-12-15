import type { Equivalency } from "../types/type";

type Props = {
  candidates: Equivalency[];
  selected?: Equivalency;
  onSelect: (candidate: Equivalency | undefined) => void;
};

export default function TranscriptCandidatePicker({ candidates, selected, onSelect }: Props) {
  return (
    <div className="transcript-candidates">
      <h4>Choose an equivalency</h4>

      {candidates.length === 0 ? (
        <p>No candidates found.</p>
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
              UW Equivalent: {candidate.uw_equivalent}
            </div>

            <div>
              UW Requirement: {candidate.uw_req}
            </div>

            <div>
              Effective Date: {candidate.effective_date}
            </div>
          </button>
        ))
      )}
    </div>
  );
}
