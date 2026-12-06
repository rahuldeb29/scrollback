"use client";
/** Small shared controls for the in-app pages (dashboard, friendship, share). */
import { useState } from "react";
import { ownerName, setOwner, setPersist, setScreenTime, setYear, useApp, useYears } from "@/lib/store";

export function YearSelect({ className }: { className?: string }) {
  const app = useApp();
  const years = useYears();
  if (years.length === 0) return null;
  return (
    <label className={`inline-flex items-center gap-2 font-grotesk text-sm font-bold uppercase ${className ?? ""}`}>
      Year
      <select
        value={app.year ?? ""}
        onChange={(e) => setYear(Number(e.target.value))}
        className="rounded-xl border-[3px] border-ink bg-acid px-3 py-1.5 font-grotesk text-base font-extrabold text-ink"
      >
        {years.map((y) => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Lets the user say which DM participant they are, when the export is ambiguous. */
export function OwnerChooser({ compact }: { compact?: boolean }) {
  const app = useApp();
  const owner = app.archive?.owner;
  if (!owner || owner.candidates.length === 0) return null;
  const current = ownerName(app);
  return (
    <fieldset className={`rounded-[20px] border-[3px] border-ink bg-cream p-4 text-ink ${compact ? "" : "shadow-[6px_6px_0_#141019]"}`}>
      <legend className="sr-only">Which participant is you?</legend>
      <p className="font-grotesk text-lg font-extrabold uppercase">Which name is you?</p>
      <p className="mt-1 text-sm text-ink/70">Message files don&apos;t say who the owner is. Pick yourself so sent/received counts are right.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {owner.candidates.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setOwner(c)}
            aria-pressed={current === c}
            className={`rounded-full border-[3px] border-ink px-3 py-1.5 font-grotesk text-sm font-bold ${current === c ? "bg-pink" : "bg-white hover:bg-lav"}`}
          >
            {c}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function ScreenTimeField({ id = "screen-time" }: { id?: string }) {
  const app = useApp();
  const [draft, setDraft] = useState<string | null>(null);
  const value = draft ?? (app.screenTime ? String(app.screenTime.minutes) : "");
  return (
    <div>
      <label htmlFor={id} className="font-grotesk text-lg font-extrabold uppercase">
        Daily screen time <span className="text-sm font-medium normal-case opacity-70">(you enter it)</span>
      </label>
      <p className="mt-1 text-sm opacity-75">Not in the export. Copy your average daily Instagram minutes from Screen Time or Digital Wellbeing.</p>
      <div className="mt-2 flex items-center gap-2">
        <input
          id={id}
          inputMode="numeric"
          value={value}
          placeholder="e.g. 95"
          onChange={(e) => {
            const v = e.target.value.replace(/[^\d]/g, "").slice(0, 4);
            setDraft(v);
            const n = Number(v);
            setScreenTime(n > 0 && n <= 1440 ? { kind: "daily", minutes: n } : null);
          }}
          className="w-28 rounded-xl border-[3px] border-ink bg-white px-3 py-1.5 font-grotesk text-lg font-bold text-ink"
        />
        <span className="font-bold">min / day</span>
        {app.screenTime && (
          <button
            type="button"
            className="ml-2 text-sm underline underline-offset-4"
            onClick={() => {
              setDraft("");
              setScreenTime(null);
            }}
          >
            Remove
          </button>
        )}
      </div>
    </div>
  );
}

export function PersistToggle() {
  const app = useApp();
  if (app.archive?.source === "demo") return null;
  return (
    <label className="flex cursor-pointer items-start gap-3 text-sm">
      <input type="checkbox" checked={app.persist} onChange={(e) => void setPersist(e.target.checked)} className="mt-0.5 h-5 w-5 accent-violet" />
      <span>
        <b>Remember on this device.</b> Off by default. Stores the processed data in this browser only (IndexedDB). Turning it off deletes the saved copy.
      </span>
    </label>
  );
}

export function Toggle({ checked, onChange, label, id }: { checked: boolean; onChange: (v: boolean) => void; label: string; id: string }) {
  return (
    <label htmlFor={id} className="flex cursor-pointer items-center justify-between gap-3 py-1.5 text-sm font-semibold">
      <span>{label}</span>
      <span className="relative inline-flex">
        <input id={id} type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="h-7 w-12 rounded-full border-[3px] border-ink bg-white transition peer-checked:bg-acid peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-pink" />
        <span className="pointer-events-none absolute left-1 top-1 h-5 w-5 rounded-full border-2 border-ink bg-ink transition peer-checked:translate-x-5 peer-checked:bg-pink" />
      </span>
    </label>
  );
}
