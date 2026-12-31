import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import PlannerFlow from "./PlannerFlow";
import ImportFlow from "./ImportFlow";
import UWDetailFlow from "./UWDetailFlow";
import "./Manual.css";

export default function Manual({ children, onStartBasic }: { children: ReactNode; onStartBasic: () => void }) {
  const { t } = useTranslation();
  const [step, setStep] = useState<"comingSoon" | "language" | "topics" | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  function close() {
    setStep(null);
    trigger.current?.focus();
  }

  useEffect(() => {
    if (!step) return;
    if (step === "language") root.current?.querySelector("select")?.focus();
    else panel.current?.focus();
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setStep(null);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") close();
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [step]);

  return (
    <div className="manual-controls" ref={root} data-step={step}
      onChange={() => { if (step === "language") setStep("topics"); }}>
      {children}
      <div className="manual-anchor">
        <button type="button" ref={trigger} aria-expanded={!!step}
          aria-haspopup="dialog" onClick={() => step ? close() : setStep("comingSoon")}>
          {t("manual.title")}
        </button>
        {step && <div className="manual-panel" role="dialog" aria-label={t("manual.title")} tabIndex={-1} ref={panel}>
          {step === "comingSoon" ? <p>{t("manual.comingSoon")}</p> : step === "language" ? <>
            <p id="manual-language-prompt">{t("manual.language")}</p>
            <button type="button" onClick={() => setStep("topics")}>{t("manual.continue")}</button>
          </> : <>
            <button type="button" data-topic="basic" onClick={() => { close(); onStartBasic(); }}>
              {t("manual.basic")}
            </button>
            <PlannerFlow />
            <ImportFlow />
            <UWDetailFlow />
          </>}
          <button type="button" onClick={close}>{t("manual.close")}</button>
        </div>}
      </div>
    </div>
  );
}
