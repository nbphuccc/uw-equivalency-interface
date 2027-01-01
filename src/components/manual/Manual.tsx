import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import PlannerFlow from "./PlannerFlow";
import ImportFlow from "./ImportFlow";
import UWDetailFlow from "./UWDetailFlow";
import "./Manual.css";

export default function Manual({ children, onStartBasic }: { children: ReactNode; onStartBasic: () => void }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [showComingUp, setShowComingUp] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  function close() {
    setOpen(false);
    trigger.current?.focus();
  }

  const showUnavailableMessage = () => setShowComingUp(true);

  useEffect(() => {
    if (!open) return;
    panel.current?.focus();
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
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
  }, [open]);

  return (
    <div className="manual-controls">
      <div className="manual-anchor" ref={root}>
        <button type="button" ref={trigger} aria-expanded={open}
          aria-haspopup="dialog" onClick={() => {
            if (open) close();
            else {
              setShowComingUp(false);
              setOpen(true);
            }
          }}>
          {t("manual.title")}
        </button>
        {open && <div className="manual-panel" role="dialog" aria-label={t("manual.title")} tabIndex={-1} ref={panel}>
          <h2>{t("manual.modules")}</h2>
          <button type="button" data-topic="basic" onClick={() => { close(); onStartBasic(); }}>
            {t("manual.basic")}
          </button>
          <PlannerFlow onSelect={showUnavailableMessage} />
          <ImportFlow onSelect={showUnavailableMessage} />
          <UWDetailFlow onSelect={showUnavailableMessage} />
          <div className="manual-actions">
            <button type="button" onClick={close}>{t("manual.close")}</button>
          </div>
          <div className="manual-status" role="status">{showComingUp && t("manual.comingUp")}</div>
        </div>}
      </div>
      {children}
    </div>
  );
}
