import PlannerColorPicker from "./PlannerColorPicker";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useEquivalencyTranslation } from "../hooks/useEquivalencyTranslation";
import { buildPlannerPdf, defaultPalette, quarterPalette, type ExportProps, type Palette } from "../utils/buildPlannerPdf";

const quarterLabels = {
  AUT: "dateFilter.autumn", WIN: "dateFilter.winter", SPR: "dateFilter.spring",
  SUM: "dateFilter.summer", pending: "planner.pendingCourses",
};
const fields = Object.keys(defaultPalette) as (keyof Palette)[];

export default function PlannerExportPreview({ planner, quarters, onClose }: ExportProps & { onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const translate = useEquivalencyTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  const [byQuarter, setByQuarter] = useState(!!quarters);
  const includedSeasons = new Set(quarters?.map(quarter => quarter.season ?? "pending"));
  const options = Object.entries(quarterLabels).filter(([key]) => includedSeasons.has(key));
  const [preferredSeason, setSelected] = useState(quarters?.[0]?.season ?? "pending");
  const selected = includedSeasons.has(preferredSeason) ? preferredSeason : options[0]?.[0] ?? "";
  const [uniform, setUniform] = useState(defaultPalette);
  const [palettes, setPalettes] = useState<Record<string, Palette>>({});
  const palette = byQuarter ? palettes[selected] ?? quarterPalette(selected) : uniform;
  const build = useMemo(() => () => buildPlannerPdf({ planner, quarters }, uniform,
    byQuarter ? palettes : undefined, t, i18n.language, translate),
    [planner, quarters, uniform, byQuarter, palettes, t, i18n.language, translate]);
  const [result, setResult] = useState<{ build: typeof build; url?: string }>();
  const current = result?.build === build ? result : undefined;

  useEffect(() => {
    const modal = dialog.current!;
    modal.showModal();
    return () => modal.close();
  }, []);

  useEffect(() => {
    let active = true;
    let url: string | undefined;
    const timer = window.setTimeout(async () => {
      try {
        const blob = await build();
        if (active) {
          url = URL.createObjectURL(blob);
          setResult({ build, url });
        }
      } catch {
        if (active) setResult({ build });
      }
    }, 100);
    return () => {
      active = false;
      clearTimeout(timer);
      if (url) URL.revokeObjectURL(url);
    };
  }, [build]);

  function applyPalette(updated: Palette) {
    if (byQuarter) setPalettes(previous => ({ ...previous, [selected]: updated }));
    else setUniform(updated);
  }

  return <dialog className="pdf-preview" ref={dialog} aria-labelledby="pdf-preview-title"
    onCancel={event => { event.preventDefault(); onClose(); }}>
    <header><h2 id="pdf-preview-title">{t("plannerExport.preview")}</h2>
      <button type="button" onClick={onClose} aria-label={t("manual.close")}>×</button>
    </header>
    <div className="pdf-preview-content">
      <section>
        <div className="pdf-preview-modes" role="group" aria-label={t("plannerExport.scheme")}>
          {[false, true].map(mode => <button type="button" key={String(mode)} disabled={mode && !quarters}
            aria-pressed={byQuarter === mode} onClick={() => setByQuarter(mode)}>
            {t(mode ? "planner.byQuarter" : "plannerExport.uniform")}
          </button>)}
        </div>
        {byQuarter && <select aria-label={t("planner.byQuarter")} value={selected}
          onChange={e => setSelected(e.target.value)}>
          {options.map(([key, label]) =>
            <option key={key} value={key}>{t(label, { count: 2 })}</option>)}
        </select>}
        {fields.map(field =>
          <PlannerColorPicker key={field} label={t("plannerExport." + field)} value={palette[field]}
            onChange={value => applyPalette({ ...palette, [field]: value })} />)}
        <button type="button" className="pdf-preview-uw-color" disabled={fields.every(field => palette[field] === defaultPalette[field])}
          onClick={() => applyPalette(defaultPalette)}>{t("plannerExport.useUwColor")}</button>
      </section>
      {current?.url ? <iframe title={t("plannerExport.preview")} src={current.url + "#toolbar=0&view=FitH"} /> :
        <p role="status">{t(current ? "plannerExport.failed" : "app.loading")}</p>}
    </div>
    <footer>{current?.url ? <a className="export-planner-button" href={current.url} download={t("plannerExport.filename")}>
      {t("plannerExport.download")}</a> : <button className="export-planner-button" disabled>{t("plannerExport.download")}</button>}</footer>
  </dialog>;
}

