import { useSearchResultScroll } from "./hooks/useScrolling";
import { useTranslation } from "react-i18next";
import { useEffect, useMemo, useRef, useState } from "react";
import SearchInput from "./components/SearchInput";
import { PlannerMembershipContext } from "./components/PlannerMembershipContext";
import SearchHistory from "./components/SearchHistory";
import ResultsTable from "./components/ResultsTable";
import CurrentCourseToggler from "./components/CurrentCourseToggler";
import { searchCcCourses, searchUwCourses } from "./db/queries";
import type { Equivalency, ReviewCourse, ValidatedCourse, QuarterYear } from "./types/type";
import Planner from "./components/Planner";
import CollegeSelector from "./components/CollegeSelector";
import { useAdvisoryTooltip } from "./hooks/useAdvisoryTooltip";
import AdvisoryTooltip from "./components/AdvisoryTooltip";
import ImportControls from "./components/ImportControls";
import "./App.css";
import TranscriptImportModal from "./components/TranscriptImportModal";
import QuarterYearFilter from "./components/QuarterYearFilter";

import { useDatabaseLanguage } from "./hooks/useDatabaseLanguage";

type CourseSearch = {
  isUw: boolean;
  college: string;
  collegeLabel: string;
  course: string;
  activeOnly: boolean;
  fromPlanner: boolean;
};

function App() {
  const { t, i18n } = useTranslation();
  const { language, changeLanguage, lookup, matchesQuarterYear, error } = useDatabaseLanguage();
  const [lightMode, setLightMode] = useState(false);
  useEffect(() => {
    document.documentElement.dataset.theme = lightMode ? "light" : "dark";
  }, [lightMode]);
  const themeLabel = t(lightMode ? "dashboard.switchToDark" : "dashboard.switchToLight");
  useEffect(() => {
    document.title = t("app.title");
    document.documentElement.lang = i18n.resolvedLanguage ?? i18n.language;
  }, [t, i18n]);
  const [selectedLabel, setSelectedLabel] = useState("");
  const [selectedCollege, setSelectedCollege] = useState("");
  const [searchCourse, setSearchCourse] = useState("");
  const [history, setHistory] = useState({ entries: [] as CourseSearch[], index: -1 });
  const search = history.entries.at(history.index);
  const activeLanguage = i18n.resolvedLanguage;
  const [searchResult, setSearchResult] = useState({ rows: [] as Equivalency[], pastOnly: false, fromPlanner: false, search, language: activeLanguage, error: "" });
  const { resultsSection, requestSearchScroll } = useSearchResultScroll(searchResult);
  const loading = !!search && (searchResult.search !== search || searchResult.language !== activeLanguage);
  const [showActiveOnly, setShowActiveOnly] = useState(true);
  const [searchDate, setSearchDate] = useState<QuarterYear>({});
  const dateFilterActive = Boolean(searchDate.quarter) && searchDate.year !== undefined;
  const displayedRows = loading ? [] : dateFilterActive
    ? searchResult.rows.filter(row => matchesQuarterYear?.(row.rowid, searchDate))
    : searchResult.rows;
  let emptyMessage = "";
  if (search && !loading && !searchResult.error && displayedRows.length === 0) {
    const reason = searchResult.rows.length ? "outsideDate" : searchResult.pastOnly ? "pastOnly" : "noMatch";
    const quarters: Record<string, string> = { AUT: "autumn", WIN: "winter", SPR: "spring", SUM: "summer" };
    emptyMessage = t(`search.${reason}`, {
      source: search.isUw ? "UW" : search.collegeLabel,
      target: search.isUw ? search.collegeLabel : "UW",
      course: search.course,
      quarter: searchDate.quarter && t(`dateFilter.${quarters[searchDate.quarter]}`),
      year: searchDate.year,
    });
  }
  const [plannerRows, setPlanner] = useState<Equivalency[]>([]);
  const plannerIds = useMemo(() => new Set(plannerRows.map(row => row.rowid)), [plannerRows]);

  const planner = useMemo(() => plannerRows.map(row => ({ ...row, ...lookup(row) })), [plannerRows, lookup]);

  const {tooltip, tooltipHandlers} = useAdvisoryTooltip();
  const [transcripts, setTranscripts] = useState<Record<string, ReviewCourse[]>>({});
  const transcriptCandidates = useMemo(() => transcripts[selectedLabel]?.map(course => ({
    ...course, candidates: course.candidates.map(lookup), selected: course.selected && lookup(course.selected),
  })), [transcripts, selectedLabel, lookup]);
  const [showTranscriptModal, setShowTranscriptModal] = useState(false);

  const collegeLogo = useRef<HTMLImageElement>(null);
  const [importResult, setImportResult] = useState<{ college: string; count: number } | null>(null);
  useEffect(() => {
    if (!importResult) return;
    const timer = window.setTimeout(() => setImportResult(null), 2200);
    return () => window.clearTimeout(timer);
  }, [importResult]);

  const searchCourses = async (
    isUw: boolean,
    course: string,
    activeOnly: boolean,
    collegeName?: string,
    fromPlanner = false,
    scrollIfHidden = true,
    label?: string
  ) => {
    const college = collegeName || selectedCollege;
    if (!college || !course) return;

    const collegeLabel = label ?? (college === selectedCollege ? selectedLabel : college);
    const entry = { isUw, college, collegeLabel, course, activeOnly, fromPlanner };
    requestSearchScroll(scrollIfHidden && !fromPlanner ? entry : undefined);
    setHistory(({ entries, index }) => {
      const current = entries[index];
      if (current && current.course === course && current.college === college &&
          current.collegeLabel === collegeLabel && current.isUw === isUw && current.activeOnly === activeOnly) {
        const updated = [...entries];
        updated[index] = entry;
        return { entries: updated, index };
      }
      return { entries: [...entries, entry], index: entries.length };
    });
  };

  const navigateSearch = (index: number) => {
    const entry = history.entries[index];
    if (!entry) return;
    requestSearchScroll();
    setHistory(current => ({ ...current, index }));
    setSearchCourse(entry.course);
    setSelectedCollege(entry.college);
    setSelectedLabel(entry.collegeLabel);
    setShowActiveOnly(entry.activeOnly);
    if (entry.activeOnly) setSearchDate({});
  };

  useEffect(() => {
    if (!search) return;
    let active = true;
    const query = search.isUw ? searchUwCourses : searchCcCourses;
    void query(search.college, search.course, search.activeOnly).then(async rows => {
      if (!active) return;
      const pastOnly = search.activeOnly && rows.length === 0 &&
        (await query(search.college, search.course, false)).length > 0;
      if (active) setSearchResult({ rows, pastOnly, fromPlanner: search.fromPlanner, search, language: activeLanguage, error: "" });
    }).catch(error => {
      if (active) setSearchResult({ rows: [], pastOnly: false, fromPlanner: false, search, language: activeLanguage, error: String(error) });
    });
    return () => { active = false; };
  }, [search, activeLanguage]);

  const handleSearchByCcCourse = (course: string, activeOnly: boolean, college?: string) =>
    searchCourses(false, course, activeOnly, college);
  const handleSearchByUwCourse = (course: string, activeOnly: boolean, college?: string) =>
    searchCourses(true, course, activeOnly, college);

  const handleToggleCourse = async (checked: boolean) => {
    if (checked) setSearchDate({});
    setShowActiveOnly(checked);

    searchCourses(search?.isUw ?? false, searchCourse, checked, undefined, false, false);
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
    <PlannerMembershipContext.Provider value={plannerIds}>
    <div className="app-container">
      <header className="dashboard">
        <label htmlFor="dashboard-language">{t("dashboard.language")}</label>
        <select
          id="dashboard-language"
          value={language}
          onChange={event => void changeLanguage(event.target.value)}
        >
          <option value="en" lang="en">{t("dashboard.english")}</option>
          <option value="vi" lang="vi">{t("dashboard.vietnamese")}</option>
          <option value="es" lang="es">{t("dashboard.spanish")}</option>
        </select>
        <button type="button" className="theme-toggle" aria-label={themeLabel} title={themeLabel}
          onClick={() => setLightMode(current => !current)}>
          <span aria-hidden="true">{lightMode ? "\u263e" : "\u2600"}</span>
        </button>
      </header>
      {error && <p role="alert">{error}</p>}
      <h1>{t("app.title")}</h1>

      {/* School Dropdown */}
      <div className="college-tools">
        <CollegeSelector
          selected={selectedLabel}
          logoRef={collegeLogo}
          showCaption={!showTranscriptModal}
          importedCount={importResult?.college === selectedLabel ? importResult.count : undefined}
          pendingCount={transcriptCandidates?.length}
          onOpenTranscript={() => setShowTranscriptModal(true)}
          onChange={(name, group) => {
            handleSelectCollege(name, group);
            if (search) {
              setSearchCourse(search.course);
              void searchCourses(search.isUw, search.course, showActiveOnly, group, false, true, name);
            }
          }}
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
          onImportCandidates={candidates => setPlanner(previous => {
            const rows = new Map(previous.map(row => [row.rowid, row]));
            for (const candidate of candidates) {
              if (!rows.has(candidate.rowid)) rows.set(candidate.rowid, candidate);
            }
            return [...rows.values()];
          })}
          collegeLabel={selectedLabel || selectedCollege}
          searchIndex={history.index}
          uwCourse={search?.isUw ? search.course : undefined}
          selectedCollege={selectedCollege}
          tooltipHandlers={tooltipHandlers}
          query={searchCourse}
          onChange={(value) => setSearchCourse(value)}
          onSearchCc={handleSearchByCcCourse}
          onSearchUw={handleSearchByUwCourse}
          showActiveOnly={showActiveOnly}
        />

        <fieldset className="search-filters">
          <legend>{t("app.filters")}</legend>
          <div className="search-filter-card search-date-row" data-active={dateFilterActive} role="group" aria-label={t("app.quarterAndYear")}>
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
          </div>

          <div className="search-filter-card" data-active={showActiveOnly}>
            <CurrentCourseToggler
              tooltipHandlers={tooltipHandlers}
              setShowActiveOnly={handleToggleCourse}
              showActiveOnly={showActiveOnly}
            />
          </div>
        </fieldset>
        <SearchHistory index={history.index} count={history.entries.length} onNavigate={navigateSearch} />
      </section>

      {/* Loading */}
      {!loading && searchResult.error && <p role="alert">{searchResult.error}</p>}
      {loading && <p>{t("app.loading")}</p>}

      {/* Planner */}
      <div className="planner-section">
        <Planner
          matchesQuarterYear={matchesQuarterYear}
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
        {emptyMessage && <p role="status">{emptyMessage}</p>}
        <ResultsTable
          showActiveOnly={showActiveOnly}
          results={displayedRows}
          plannerDate={dateFilterActive ? searchDate : undefined}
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
          collegeLabel={selectedLabel || selectedCollege}
          matchesQuarterYear={matchesQuarterYear}
          tooltipHandlers={tooltipHandlers}
          courses={transcriptCandidates}
          planner={planner}
          onSavePending={pending => setTranscripts(current => ({ ...current, [selectedLabel]: pending }))}
          logoRef={collegeLogo}
          onPlannerImported={(rows, count) => {
            setPlanner(rows);
            setImportResult({ college: selectedLabel, count });
          }}
          onClose={() => setShowTranscriptModal(false)}
        />
      )}

      <AdvisoryTooltip tooltip={tooltip} />

    </div>
    </PlannerMembershipContext.Provider>
  );
}

export default App;
