import { useLayoutEffect, useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

type Props = { active: boolean; onFinish: () => void; children: ReactNode };

export default function BasicSearchFlow({ active, onFinish, children }: Props) {
  const { t } = useTranslation();
  const slot = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const host = slot.current;
    const modal = dialog.current;
    if (!active || !host || !modal) return;
    host.scrollIntoView({ block: "nearest" });
    function position() {
      if (!host || !modal) return;
      const bounds = host.getBoundingClientRect();
      modal.style.left = bounds.left + "px";
      modal.style.width = bounds.width + "px";
      modal.style.top = Math.max(8, Math.min(bounds.top, window.innerHeight - modal.offsetHeight - 12)) + "px";
    }
    modal.showModal();
    position();
    const observer = new ResizeObserver(position);
    observer.observe(host);
    observer.observe(modal);
    window.addEventListener("scroll", position, true);
    window.addEventListener("resize", position);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", position, true);
      window.removeEventListener("resize", position);
      modal.close();
    };
  }, [active]);

  if (!active) return children;
  return (
    <div ref={slot} className="college-guide-slot">
      <dialog ref={dialog} className="college-guide" aria-labelledby="college-guide-prompt"
        onCancel={onFinish}>
        {children}
        <div className="college-guide-note">
          <p id="college-guide-prompt">{t("manual.selectCollege")}</p>
          <button type="button" onClick={onFinish}>{t("manual.close")}</button>
        </div>
      </dialog>
    </div>
  );
}
