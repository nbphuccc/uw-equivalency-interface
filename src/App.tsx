import { useEffect, useRef, useState } from "react";
import SearchInput from "./components/SearchInput";
import ResultsTable from "./components/ResultsTable";
import CurrentCourseToggler from "./components/CurrentCourseToggler";
import { searchCcCourses, searchUwCourses } from "./db/queries";
import type { Equivalency, ReviewCourse, ValidatedCourse } from "./types/type";
import Planner from "./components/Planner";
import CollegeSelector from "./components/CollegeSelector";
import { useAdvisoryTooltip } from "./hooks/useAdvisoryTooltip";
import AdvisoryTooltip from "./components/AdvisoryTooltip";
import ImportControls from "./components/ImportControls";
import "./App.css";
import TranscriptImportModal from "./components/TranscriptImportModal";

function App() {
  const [selectedLabel, setSelectedLabel] = useState("");
  const [selectedCollege, setSelectedCollege] = useState("");
  const [searchCourse, setSearchCourse] = useState("");
  const [searchResult, setSearchResult] = useState({ rows: [] as Equivalency[], fromPlanner: false });
  const resultsSection = useRef<HTMLDivElement>(null);
  const latestSearch = useRef(0);

  useEffect(() => {
    if (searchResult.fromPlanner && searchResult.rows.length > 0) {
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      resultsSection.current?.scrollIntoView({
        behavior: reduceMotion ? "instant" : "smooth",
        block: "start",
      });
    }
  }, [searchResult]);
  const [loading, setLoading] = useState(false);
  const [showActiveOnly, setShowActiveOnly] = useState(true);
  const [isUWSearch, setIsUwSearch] = useState(false);
  const [planner, setPlanner] = useState<Equivalency[]>([]);

  const {tooltip, tooltipHandlers} = useAdvisoryTooltip();
  const [transcripts, setTranscripts] = useState<Record<string, ReviewCourse[]>>({});
  const transcriptCandidates = transcripts[selectedLabel];
  const [showTranscriptModal, setShowTranscriptModal] = useState(false);

  const searchCourses = async (
    isUw: boolean,
    course: string,
    activeOnly: boolean,
    collegeName?: string,
    fromPlanner = false
  ) => {
    const college = collegeName || selectedCollege;
    if (!college || !course) return;

    const request = ++latestSearch.current;
    setLoading(true);
    try {
      const query = isUw ? searchUwCourses : searchCcCourses;
      const rows = await query(college, course, activeOnly);
      if (request !== latestSearch.current) return;
      setSearchResult({ rows, fromPlanner });
      setIsUwSearch(isUw);
    } finally {
      if (request === latestSearch.current) setLoading(false);
    }
  };

  const handleSearchByCcCourse = (course: string, activeOnly: boolean, college?: string) =>
    searchCourses(false, course, activeOnly, college);
  const handleSearchByUwCourse = (course: string, activeOnly: boolean, college?: string) =>
    searchCourses(true, course, activeOnly, college);

  const handleToggleCourse = async (checked: boolean) => {
    setShowActiveOnly(checked);

    if (isUWSearch) {
      handleSearchByUwCourse(searchCourse, checked);
    } else {
      handleSearchByCcCourse(searchCourse, checked);
    }
  };

  const handleSelectCollege = (collegeName: string, collegeGroup: string) => {
    setSelectedLabel(collegeName);
    setSelectedCollege(collegeGroup);
  }

  const handleTranscriptImported = (
    courses: ValidatedCourse[]
  ) => {
    setTranscripts(current => ({ ...current, [selectedLabel]: courses }));
    setShowTranscriptModal(true);
  };

  return (
    <div style={{ padding: 20 }}>
      <h1>UW Equivalency Interface</h1>

      {/* School Dropdown */}
      <div className="college-tools">
        <CollegeSelector
          selected={selectedLabel}
          pendingCount={transcriptCandidates?.length}
          onOpenTranscript={() => setShowTranscriptModal(true)}
          onChange={handleSelectCollege}
        />

        <ImportControls
          tooltipHandlers={tooltipHandlers}
          selectedCollege={selectedCollege}
          planner={planner}
          onPlannerImported={(courses) => setPlanner(courses)}
          onTranscriptImported={handleTranscriptImported}
        />
      </div>

      {/* Search Input */}
      <SearchInput
        selectedCollege={selectedCollege}
        tooltipHandlers={tooltipHandlers}
        query={searchCourse}
        onChange={(value) => setSearchCourse(value)}
        onSearchCc={handleSearchByCcCourse}
        onSearchUw={handleSearchByUwCourse}
        showActiveOnly={showActiveOnly}
      />

      <CurrentCourseToggler
        tooltipHandlers={tooltipHandlers}
        setShowActiveOnly={handleToggleCourse}
        showActiveOnly={showActiveOnly}
      />

      {/* Loading */}
      {loading && <p>Loading...</p>}

      {/* Planner */}
      <div className="planner-section">
        <Planner
          showActiveOnly={showActiveOnly}
          planner={planner}
          setSearchCourse={setSearchCourse}
          setSelectedCollege={handleSelectCollege}
          onSearchCc={(course, activeOnly, college) => searchCourses(false, course, activeOnly, college, true)}
          onSearchUw={(course, activeOnly, college) => searchCourses(true, course, activeOnly, college, true)}
          setPlanner={setPlanner}
          tooltipHandlers={tooltipHandlers}
        />
      </div>

      {/* Results */}
      <div className="results-section" ref={resultsSection}>
        <ResultsTable
          showActiveOnly={showActiveOnly}
          results={searchResult.rows}
          setSearchCourse={setSearchCourse}
          onSearchCc={handleSearchByCcCourse}
          onSearchUw={handleSearchByUwCourse}
          planner={planner}
          setPlanner={setPlanner}
          tooltipHandlers={tooltipHandlers}
         />
      </div>

      {showTranscriptModal && transcriptCandidates && (
        <TranscriptImportModal
          tooltipHandlers={tooltipHandlers}
          courses={transcriptCandidates}
          planner={planner}
          onSavePending={pending => setTranscripts(current => ({ ...current, [selectedLabel]: pending }))}
          onPlannerImported={setPlanner}
          onClose={() => setShowTranscriptModal(false)}
        />
      )}

      <AdvisoryTooltip tooltip={tooltip} />

    </div>
  );
}

export default App;
