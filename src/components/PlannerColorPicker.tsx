import { useEffect, useId, useRef, useState, type PointerEvent } from "react";
import { useTranslation } from "react-i18next";

type Props = { label: string; value: string; onChange: (value: string) => void };
type HSV = { h: number; s: number; v: number };

function fromHex(hex: string, fallbackHue: number): HSV {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  const v = Math.max(r, g, b);
  const delta = v - Math.min(r, g, b);
  if (!delta) return { h: fallbackHue, s: 0, v };
  const sector = v === r ? (g - b) / delta : v === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
  return { h: (sector * 60 + 360) % 360, s: delta / v, v };
}

function toHex({ h, s, v }: HSV) {
  const channel = (offset: number) => {
    const k = (offset + h / 60) % 6;
    return Math.round(255 * v * (1 - s * Math.max(0, Math.min(k, 4 - k, 1))))
      .toString(16).padStart(2, "0");
  };
  return "#" + channel(5) + channel(3) + channel(1);
}

const clamp = (n: number) => Math.max(0, Math.min(1, n));

export default function PlannerColorPicker({ label, value, onChange }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const [draft, setDraft] = useState<string>();
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<HSV>();
  const color = picked && toHex(picked) === value ? picked : fromHex(value, picked?.h ?? 0);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: globalThis.PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", dismiss, true);
    return () => document.removeEventListener("pointerdown", dismiss, true);
  }, [open]);

  function choose(next: HSV) {
    setPicked(next);
    setDraft(undefined);
    onChange(toHex(next));
  }

  function pickPoint(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    choose({ h: color.h, s: clamp((event.clientX - box.left) / box.width),
      v: 1 - clamp((event.clientY - box.top) / box.height) });
  }

  function updateHex(text: string, commit = false) {
    const hex = text.replace(/^#/, "");
    if (/^[\da-f]{6}$/i.test(hex)) onChange("#" + hex.toLowerCase());
    else if (commit && /^[\da-f]{3}$/i.test(hex)) {
      onChange("#" + [...hex.toLowerCase()].map(char => char + char).join(""));
    }
    setDraft(commit ? undefined : text);
  }

  return <div ref={root}
    onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}
    onKeyDown={e => {
      if (open && e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        trigger.current?.focus();
      }
    }}>
    <div className="planner-color-row">
      <label htmlFor={id}>{label}</label>
      <div className="planner-color-control">
        <button type="button" ref={trigger} className="planner-color-swatch" aria-label={label}
          aria-expanded={open} aria-controls={id + "-picker"} style={{ backgroundColor: value }}
          onClick={() => setOpen(!open)} />
        <input id={id} type="text" aria-label={label + " (HEX)"} spellCheck={false}
          autoComplete="off" maxLength={7} value={draft ?? value.toUpperCase()}
          onChange={e => updateHex(e.target.value)}
          onBlur={e => updateHex(e.target.value, true)}
          onKeyDown={e => { if (e.key === "Enter") trigger.current?.focus(); }} />
      </div>
    </div>
    {open && <div id={id + "-picker"} className="planner-color-picker">
      <div className="planner-color-plane" tabIndex={0} role="group"
        aria-label={t("plannerExport.colorPlane")} title={t("plannerExport.colorPlane")}
        style={{ backgroundColor: "hsl(" + color.h + " 100% 50%)" }}
        onPointerDown={e => {
          if (!e.isPrimary || e.button !== 0) return;
          e.currentTarget.focus();
          e.currentTarget.setPointerCapture(e.pointerId);
          pickPoint(e);
        }}
        onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) pickPoint(e); }}
        onKeyDown={e => {
          const step = e.shiftKey ? 0.1 : 0.01;
          const dx = Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft");
          const dy = Number(e.key === "ArrowUp") - Number(e.key === "ArrowDown");
          if (!dx && !dy) return;
          e.preventDefault();
          choose({ ...color, s: clamp(color.s + dx * step), v: clamp(color.v + dy * step) });
        }}>
        <span style={{ left: color.s * 100 + "%", top: (1 - color.v) * 100 + "%" }} />
      </div>
      <input className="planner-color-hue" type="range" min="0" max="360" aria-label={t("plannerExport.hue")}
        value={Math.round(color.h)} onChange={e => choose({ ...color, h: Number(e.target.value) })} />
    </div>}
  </div>;
}
