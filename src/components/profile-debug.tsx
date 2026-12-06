"use client";
/**
 * Development-only profile resolution debugger. Never rendered in production
 * builds (the NODE_ENV check is replaced at build time, so the panel is removed).
 * Shows usernames and lookup states only: no credentials, images or archive data.
 */
import { useState } from "react";
import { useProfileDebug } from "@/lib/avatars/service";

const TONE: Record<string, string> = {
  resolved: "#E5FF32",
  resolving: "#C7A5FF",
  pending: "#ffffff",
  permission: "#FF9A3C",
  fallback: "#FF9A3C",
  unavailable: "#FF56C7",
  failed: "#FF5A5A",
  unidentified: "#9a93a8",
};

function Panel() {
  const [open, setOpen] = useState(false);
  const d = useProfileDebug();
  const resolved = d.rows.filter((r) => r.hasImage).length;
  return (
    <div className="fixed bottom-3 right-3 z-[200] font-mono text-[11px] text-white" data-testid="profile-debug">
      <button type="button" onClick={() => setOpen((o) => !o)} className="rounded-full border-2 border-white/40 bg-ink/90 px-3 py-1.5 font-bold shadow-lg">
        👤 Profiles {resolved}/{d.rows.length}
      </button>
      {open && (
        <div className="absolute bottom-10 right-0 max-h-[70dvh] w-[min(760px,calc(100vw-24px))] overflow-auto rounded-xl border-2 border-white/30 bg-ink/95 p-3 shadow-2xl">
          <p className="mb-2 font-bold">
            Profile resolution · dev only · lookup {d.lookupEnabled ? "on" : "off"} · server{" "}
            {d.lookupAvailable === null ? "unchecked" : d.lookupAvailable ? "configured" : "NOT configured"}
            {d.stopped && ` · stopped: ${d.stopped}`} · {d.lookups}/{d.cap} lookups
          </p>
          <table className="w-full border-collapse text-left">
            <thead className="text-white/60">
              <tr>
                <th className="pr-2">username</th>
                <th className="pr-2">status</th>
                <th className="pr-2">provider</th>
                <th className="pr-2">image</th>
                <th className="pr-2">cache</th>
                <th>reason / fallback</th>
              </tr>
            </thead>
            <tbody>
              {d.rows.map((r) => (
                <tr key={r.key} className="border-t border-white/10 align-top">
                  <td className="py-1 pr-2">{r.username ? `@${r.username}` : <span className="text-white/50">{r.key.startsWith("p:") ? "(display name only)" : r.key}</span>}</td>
                  <td className="pr-2" style={{ color: TONE[r.status] }}>
                    {r.status}
                  </td>
                  <td className="pr-2">{r.provider ?? "—"}</td>
                  <td className="pr-2">{r.hasImage ? "real" : "fallback"}</td>
                  <td className="pr-2">{r.cached}</td>
                  <td className="text-white/75">{r.reason ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function ProfileDebugger() {
  if (process.env.NODE_ENV === "production") return null;
  return <Panel />;
}
