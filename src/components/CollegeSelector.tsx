import { colleges, getCollegeLogo } from "../utils/collegeGrouping";
import "./CollegeSelector.css";

type Props = {
  selected: string;
  pendingCount: number | undefined;
  onOpenTranscript: () => void;
  onChange: (collegeName: string, collegeGroup: string) => void;
};

export default function CollegeSelector({ selected, onChange, pendingCount, onOpenTranscript }: Props) {
  const isListedCollege = colleges.some((college) => college.name === selected);
  const selectedLogo = getCollegeLogo(selected);

  return (
  <div className="college-selector">
    <label
      className="college-selector-label"
      htmlFor="college-select"
    >
      Select College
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
          <option value="">Choose a college</option>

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
          aria-label={`Reopen ${selected} transcript importer, ${pendingCount} pending`}
        >
          <img className="college-selected-logo" src={selectedLogo} alt={`${selected} logo`} />
          {pendingCount > 0 && (
            <span className="college-transcript-pending">
              {pendingCount} {pendingCount === 1 ? "course" : "courses"} pending...
            </span>
          )}
        </button>
      ) : (
        <img
          className="college-selected-logo"
          src={selectedLogo}
          alt={`${selected} logo`}
        />
      ))}

      
    </div>
  </div>
);
}
