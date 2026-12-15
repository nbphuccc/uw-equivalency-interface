import { useTranslation } from "react-i18next";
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
import QuarterYearFilter from "./components/QuarterYearFilter";
import { matchesQuarterYear, type QuarterYear } from "./utils/determineEffectiveDateRange";

function App() {
  const { t, i18n } = useTranslation();
  useEffect(() => {
    document.title = t("app.title");
    document.documentElement.lang = i18n.resolvedLanguage ?? i18n.language;
  }, [t, i18n]);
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
  const [searchDate, setSearchDate] = useState<QuarterYear>({});
  const dateFilterActive = Boolean(searchDate.quarter) && searchDate.year !== undefined;
  const displayedRows = dateFilterActive
    ? searchResult.rows.filter(row => matchesQuarterYear(row.effective_date, searchDate))
    : searchResult.rows;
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
    setIsUwSearch(isUw);
    setLoading(true);
    try {
      const query = isUw ? searchUwCourses : searchCcCourses;
      const rows = await query(college, course, activeOnly);
      if (request !== latestSearch.current) return;
      setSearchResult({ rows, fromPlanner });
    } finally {
      if (request === latestSearch.current) setLoading(false);
    }
  };

  const handleSearchByCcCourse = (course: string, activeOnly: boolean, college?: string) =>
    searchCourses(false, course, activeOnly, college);
  const handleSearchByUwCourse = (course: string, activeOnly: boolean, college?: string) =>
    searchCourses(true, course, activeOnly, college);

  const handleToggleCourse = async (checked: boolean) => {
    if (checked) setSearchDate({});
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
    <div className="app-container">
      <header className="dashboard">
        <label htmlFor="dashboard-language">{t("dashboard.language")}</label>
        <select
          id="dashboard-language"
          value={i18n.resolvedLanguage}
          onChange={event => void i18n.changeLanguage(event.target.value)}
        >
          <option value="en" lang="en">{t("dashboard.english")}</option>
          <option value="vi" lang="vi">{t("dashboard.vietnamese")}</option>
        </select>
      </header>
      <h1>{t("app.title")}</h1>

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

      <section className="course-search-panel" aria-label={t("app.courseSearch")}>
        <SearchInput
          selectedCollege={selectedCollege}
          tooltipHandlers={tooltipHandlers}
          query={searchCourse}
          onChange={(value) => setSearchCourse(value)}
          onSearchCc={handleSearchByCcCourse}
          onSearchUw={handleSearchByUwCourse}
          showActiveOnly={showActiveOnly}
        />

        <div className="search-filter-card search-date-row" data-active={dateFilterActive} role="group" aria-label={t("app.optionalQuarterAndYear")}>
          <QuarterYearFilter
            extraHint={t("dateFilter.searchHint")}
            key={String(showActiveOnly)}
            {...searchDate}
            tooltipHandlers={tooltipHandlers}
            onChange={date => {
              if (showActiveOnly && date.quarter && date.year !== undefined) {
                void handleToggleCourse(false);
              }
              setSearchDate(date);
            }}
          />
          <span className="search-filter-optional">{t("app.optional")}</span>
        </div>

        <div className="search-filter-card" data-active={showActiveOnly}>
          <CurrentCourseToggler
            tooltipHandlers={tooltipHandlers}
            setShowActiveOnly={handleToggleCourse}
            showActiveOnly={showActiveOnly}
          />
        </div>
      </section>

      {/* Loading */}
      {loading && <p>{t("app.loading")}</p>}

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
          results={displayedRows}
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
