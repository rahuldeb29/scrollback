"use client";
/**
 * Single-series bar chart and calendar heatmap. One hue each, hover tooltip on
 * every mark, and a table view so values are never colour- or hover-only.
 */
import { useState } from "react";
import { dayKey, formatDayKey, keyToDate, nextDayKey } from "@/lib/analytics/dates";

const fmt = (n: number) => Math.round(n).toLocaleString("en-US");

export function BarChart({ title, labels, values, unit = "", highlight, height = 180, tickEvery = 1 }: { title: string; labels: string[]; values: number[]; unit?: string; highlight?: number; height?: number; tickEvery?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...values);
  const total = values.reduce((a, b) => a + b, 0);
  const shown = hover ?? highlight ?? null;
  return (
    <figure className="min-w-0">
      <figcaption className="flex items-baseline justify-between gap-3">
        <span className="font-grotesk text-lg font-extrabold uppercase">{title}</span>
        <span className="min-h-5 text-sm text-white/70" aria-live="polite">
          {shown !== null && values[shown] !== undefined ? (
            <>
              <b className="text-white">{labels[shown]}</b> · {fmt(values[shown])}
              {unit} {total > 0 && <span className="text-white/50">({Math.round((values[shown] / total) * 100)}%)</span>}
            </>
          ) : null}
        </span>
      </figcaption>
      {total === 0 ? (
        <p className="mt-3 rounded-xl bg-white/5 p-4 text-sm text-white/60">No records in this period.</p>
      ) : (
        <>
          <div className="relative mt-3 border-b border-white/25" style={{ height }} onMouseLeave={() => setHover(null)}>
            {/* recessive gridlines */}
            {[0.5, 1].map((g) => (
              <div key={g} className="pointer-events-none absolute inset-x-0 border-t border-dashed border-white/10" style={{ bottom: `${g * 100}%` }} />
            ))}
            <div className="absolute inset-0 flex items-end gap-[2px]">
              {values.map((v, i) => (
                <button
                  key={i}
                  type="button"
                  className="group relative flex h-full flex-1 items-end focus:outline-none"
                  onMouseEnter={() => setHover(i)}
                  onFocus={() => setHover(i)}
                  onBlur={() => setHover(null)}
                  aria-label={`${labels[i]}: ${fmt(v)}${unit}`}
                >
                  <span
                    className={`block w-full rounded-t-[4px] transition-colors ${i === shown ? "bg-pink" : "bg-acid group-hover:bg-pink"}`}
                    style={{ height: `${v > 0 ? Math.max(1.5, (v / max) * 100) : 0}%` }}
                  />
                </button>
              ))}
            </div>
          </div>
          <div className="mt-1 flex gap-[2px] text-[10px] text-white/55" aria-hidden>
            {labels.map((l, i) => (
              <span key={i} className="flex flex-1 justify-center overflow-visible whitespace-nowrap">
                {i % tickEvery === 0 ? l : ""}
              </span>
            ))}
          </div>
          <details className="mt-2 text-xs text-white/70">
            <summary className="cursor-pointer select-none underline-offset-2 hover:underline">View as table</summary>
            <table className="mt-2 w-full text-left">
              <tbody>
                {labels.map((l, i) => (
                  <tr key={i} className="border-t border-white/10">
                    <th className="py-0.5 font-medium">{l}</th>
                    <td className="py-0.5 text-right tabular-nums">{fmt(values[i])}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      )}
    </figure>
  );
}

/** Sequential, single-hue (acid) calendar heatmap: one column per week. */
export function Heatmap({ daily, start, end }: { daily: Record<string, number>; start: number; end: number }) {
  const [hover, setHover] = useState<{ key: string; v: number } | null>(null);
  const first = dayKey(start);
  const last = dayKey(end - 1);
  const pad = keyToDate(first).getDay();
  const keys: (string | null)[] = Array(pad).fill(null);
  for (let k = first; k <= last; k = nextDayKey(k)) keys.push(k);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < keys.length; i += 7) weeks.push(keys.slice(i, i + 7));
  const vals = Object.values(daily).filter((v) => v > 0).sort((a, b) => a - b);
  // Quantile steps so one huge day doesn't wash everything out.
  const q = (p: number) => vals[Math.min(vals.length - 1, Math.floor(p * vals.length))] ?? 0;
  const steps = [q(0.25), q(0.5), q(0.75), q(0.93)];
  const level = (v: number) => (v <= 0 ? 0 : v <= steps[0] ? 1 : v <= steps[1] ? 2 : v <= steps[2] ? 3 : v <= steps[3] ? 4 : 5);
  const OPAC = [0, 0.18, 0.36, 0.56, 0.78, 1];
  const active = vals.length;
  return (
    <figure className="min-w-0">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-3">
        <span className="font-grotesk text-lg font-extrabold uppercase">Activity calendar</span>
        <span className="min-h-5 text-sm text-white/70" aria-live="polite">
          {hover ? (
            <>
              <b className="text-white">{formatDayKey(hover.key, { weekday: "short", month: "short", day: "numeric" })}</b> · {fmt(hover.v)} actions
            </>
          ) : (
            `${fmt(active)} active days`
          )}
        </span>
      </figcaption>
      <div className="no-scrollbar mt-3 overflow-x-auto pb-1">
        <div
          className="grid min-w-[560px] gap-[3px]"
          style={{ gridTemplateColumns: `repeat(${weeks.length}, minmax(0, 1fr))`, gridTemplateRows: "repeat(7, auto)", gridAutoFlow: "column" }}
          role="img"
          aria-label={`Calendar heatmap of daily activity, ${active} active days.`}
          onMouseLeave={() => setHover(null)}
        >
          {weeks.flatMap((w, i) =>
            Array.from({ length: 7 }, (_, d) => {
              const k = w[d];
              if (!k) return <span key={`${i}-${d}`} className="aspect-square" />;
              const v = daily[k] ?? 0;
              const l = level(v);
              return (
                <span
                  key={k}
                  onMouseEnter={() => setHover({ key: k, v })}
                  className="aspect-square rounded-[2px] ring-white/80 hover:ring-2"
                  style={{ background: l === 0 ? "rgba(255,255,255,.07)" : `rgba(229,255,50,${OPAC[l]})` }}
                />
              );
            }),
          )}
        </div>
      </div>
      <div className="mt-2 flex items-center gap-1.5 text-[11px] text-white/60" aria-hidden>
        Less
        {OPAC.map((o, i) => (
          <span key={i} className="h-[11px] w-[11px] rounded-[2px]" style={{ background: i === 0 ? "rgba(255,255,255,.07)" : `rgba(229,255,50,${o})` }} />
        ))}
        More
      </div>
    </figure>
  );
}

/** Proportional bar list for ranked items (e.g. emoji distribution). */
export function RankBars({ items, emoji }: { items: { name: string; count: number }[]; emoji?: boolean }) {
  const max = Math.max(1, ...items.map((i) => i.count));
  if (!items.length) return <p className="text-sm text-white/60">Nothing recorded.</p>;
  return (
    <ol className="flex flex-col gap-2">
      {items.map((it, i) => (
        <li key={it.name} className="grid grid-cols-[28px_minmax(0,9rem)_1fr_auto] items-center gap-3 text-sm">
          <span className="font-grotesk font-extrabold text-white/50">{i + 1}</span>
          <span className={`truncate font-semibold ${emoji ? "text-xl" : ""}`} title={it.name}>
            {it.name}
          </span>
          <span className="h-3 overflow-hidden rounded-full bg-white/10">
            <span className="block h-full rounded-full bg-lav" style={{ width: `${(it.count / max) * 100}%` }} />
          </span>
          <span className="tabular-nums text-white/80">{fmt(it.count)}</span>
        </li>
      ))}
    </ol>
  );
}
