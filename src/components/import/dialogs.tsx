"use client";
import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { startImport } from "@/lib/store";
import { importFromDrive, getDriveConfig, DriveError, type DrivePhase } from "@/lib/drive";
import { C, DriveIcon, Lock, Starburst, ZipIcon } from "../graphics/art";
import { StickerButton } from "../ui";

function Modal({ label, onClose, children, shadow = C.pink }: { label: string; onClose: () => void; children: ReactNode; shadow?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const on = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", on);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", on);
      document.body.style.overflow = "";
      prev?.focus?.();
    };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-ink/75 backdrop-blur-sm sm:items-center sm:p-6" onClick={onClose}>
      <motion.div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className="relative max-h-[94dvh] w-full max-w-2xl overflow-y-auto rounded-t-[30px] border-[3px] border-ink bg-cream p-5 text-ink outline-none sm:rounded-[30px] sm:p-8"
        style={{ boxShadow: `10px 10px 0 ${shadow}` }}
        initial={{ y: 80, opacity: 0, rotate: 1 }}
        animate={{ y: 0, opacity: 1, rotate: 0 }}
        onClick={(e) => e.stopPropagation()}
      >
        <button onClick={onClose} className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full border-2 border-ink bg-white font-black" aria-label="Close">
          ✕
        </button>
        {children}
      </motion.div>
    </div>
  );
}

// ───────────────────────────── ZIP upload ─────────────────────────────

type Check = { state: "checking" } | { state: "ok"; kind: "zip" | "json" } | { state: "warn"; msg: string } | { state: "error"; msg: string; html?: boolean };

async function quickCheck(f: File): Promise<Check> {
  const name = f.name.toLowerCase();
  if (f.size === 0) return { state: "error", msg: "This file is empty." };
  if (f.size > 4 * 1024 ** 3) return { state: "error", msg: "Larger than 4 GB — request a smaller export (shorter date range, lower media quality)." };
  if (name.endsWith(".html") || name.endsWith(".htm")) return { state: "error", msg: "This is an HTML export. Scrollback needs JSON.", html: true };
  if (name.endsWith(".json")) return { state: "ok", kind: "json" };
  const head = new Uint8Array(await f.slice(0, 4).arrayBuffer());
  if (!(head[0] === 0x50 && head[1] === 0x4b)) return { state: "error", msg: "Not a ZIP archive. Upload the ZIP file Instagram gave you." };
  const tail = new Uint8Array(await f.slice(Math.max(0, f.size - 65_557)).arrayBuffer());
  let eocd = false;
  for (let i = tail.length - 22; i >= 0; i--) if (tail[i] === 0x50 && tail[i + 1] === 0x4b && tail[i + 2] === 0x05 && tail[i + 3] === 0x06) {
    eocd = true;
    break;
  }
  if (!eocd) return { state: "error", msg: "This ZIP looks incomplete — the download may have been interrupted." };
  if (f.size > 1.5 * 1024 ** 3) return { state: "warn", msg: "Large archive — processing may take a while and use a lot of memory." };
  return { state: "ok", kind: "zip" };
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  return `${(n / 1024 ** 3).toFixed(2)} GB`;
}

export function UploadDialog({ onClose, onShowJsonStep, initialFiles }: { onClose: () => void; onShowJsonStep: () => void; initialFiles?: File[] }) {
  const router = useRouter();
  const [files, setFiles] = useState<{ file: File; check: Check }[]>([]);
  const [drag, setDrag] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const add = useCallback(async (list: File[]) => {
    const fresh = list.filter((f) => f.size >= 0);
    setFiles((prev) => [...prev, ...fresh.map((file) => ({ file, check: { state: "checking" } as Check }))]);
    for (const file of fresh) {
      const check = await quickCheck(file);
      setFiles((prev) => prev.map((x) => (x.file === file ? { ...x, check } : x)));
    }
  }, []);

  useEffect(() => {
    // Starts validating files dropped before the dialog opened (async work, not derived state).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (initialFiles?.length) void add(initialFiles);
  }, [initialFiles, add]);

  const errors = files.filter((f) => f.check.state === "error");
  const html = files.some((f) => f.check.state === "error" && f.check.html);
  const ready = files.length > 0 && errors.length === 0 && files.every((f) => f.check.state !== "checking");

  const go = () => {
    startImport(files.map((f) => f.file), "upload");
    router.push("/processing");
  };

  return (
    <Modal label="Upload your Instagram ZIP" onClose={onClose} shadow={C.tang}>
      <h2 className="poster pr-12 text-[clamp(2.6rem,8vw,4.2rem)]">
        Drop your digital
        <br />
        life here.
      </h2>
      <div
        className={`relative mt-6 flex flex-col items-center justify-center gap-3 rounded-[24px] border-[4px] border-dashed px-5 py-9 text-center transition ${drag ? "border-violet bg-lav/40" : "border-ink/60 bg-white"}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          void add(Array.from(e.dataTransfer.files));
        }}
        data-testid="dropzone"
      >
        <motion.div animate={drag ? { scale: 1.12, rotate: -6 } : { scale: 1, rotate: 0 }} className="relative">
          <Starburst className="absolute -inset-6 -z-0 animate-spin-slow" fill={C.acid} points={16} inner={0.75} />
          <ZipIcon className="relative w-20" />
        </motion.div>
        <p className="mt-3 font-grotesk text-xl font-extrabold">Drag your ZIP here</p>
        <p className="text-sm text-ink/70">or</p>
        <StickerButton tone="pink" shadow={C.tang} onClick={() => inputRef.current?.click()}>
          Choose file
        </StickerButton>
        <input
          ref={inputRef}
          type="file"
          accept=".zip,.json,application/zip,application/x-zip-compressed,application/json"
          multiple
          className="sr-only"
          aria-label="Choose Instagram export files"
          data-testid="file-input"
          onChange={(e) => {
            void add(Array.from(e.target.files ?? []));
            e.target.value = "";
          }}
        />
        <p className="max-w-sm text-xs text-ink/60">Instagram ZIP (JSON format). Split exports? Select all parts at once. Loose .json files work too.</p>
      </div>

      {files.length > 0 && (
        <ul className="mt-5 flex flex-col gap-2" aria-live="polite">
          {files.map(({ file, check }, i) => (
            <li key={i} className="flex items-center gap-3 rounded-2xl border-[3px] border-ink bg-white px-4 py-3">
              <ZipIcon className="w-7 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-grotesk font-extrabold">{file.name}</p>
                <p className="text-sm text-ink/70">
                  {formatBytes(file.size)} ·{" "}
                  {check.state === "checking" ? (
                    "Checking…"
                  ) : check.state === "ok" ? (
                    <span className="font-bold text-[#178A3A]">✓ Looks like {check.kind === "zip" ? "a complete ZIP" : "a JSON file"}</span>
                  ) : check.state === "warn" ? (
                    <span className="font-bold text-tang">⚠ {check.msg}</span>
                  ) : (
                    <span className="font-bold text-[#D3164C]">✕ {check.msg}</span>
                  )}
                </p>
              </div>
              <button onClick={() => setFiles((p) => p.filter((_, j) => j !== i))} className="rounded-full border-2 border-ink px-3 py-1 text-sm font-bold hover:bg-pink" aria-label={`Remove ${file.name}`}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      {html && (
        <div className="mt-4 rounded-2xl border-[3px] border-ink bg-acid p-4">
          <p className="font-grotesk font-extrabold">You exported in HTML format.</p>
          <p className="mt-1 text-sm">HTML exports are made for reading, not analysing. Request a new export and choose <b>JSON</b> in the Format step.</p>
          <button className="mt-2 font-bold underline" onClick={onShowJsonStep}>
            Show me the JSON step →
          </button>
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-4">
        <StickerButton tone="acid" arrow disabled={!ready} onClick={go} data-testid="continue-upload">
          Continue
        </StickerButton>
        <p className="flex items-center gap-2 text-sm text-ink/70">
          <Lock className="h-5 w-5" fill={C.ink} /> Processed in your browser. Never uploaded.
        </p>
      </div>
    </Modal>
  );
}

// ───────────────────────────── Google Drive ─────────────────────────────

const PHASE_COPY: Record<DrivePhase, string> = {
  loading: "Loading Google…",
  authorizing: "Waiting for you to sign in with Google…",
  picking: "Choose your Instagram ZIP in the Google picker…",
  downloading: "Downloading your ZIP from Drive into this browser…",
};

export function DriveDialog({ onClose, onFallback }: { onClose: () => void; onFallback: () => void }) {
  const router = useRouter();
  const cfg = getDriveConfig();
  const [phase, setPhase] = useState<DrivePhase | "idle" | "error">("idle");
  const [progress, setProgress] = useState<{ f: number | null; bytes: number }>({ f: null, bytes: 0 });
  const [error, setError] = useState<DriveError | null>(null);
  const abort = useRef<AbortController | null>(null);

  const run = async () => {
    setError(null);
    abort.current = new AbortController();
    try {
      const file = await importFromDrive({ onPhase: setPhase, onProgress: (f, bytes) => setProgress({ f, bytes }), signal: abort.current.signal });
      startImport([file], "drive");
      router.push("/processing");
    } catch (e) {
      const err = e instanceof DriveError ? e : new DriveError("UNKNOWN", "Something went wrong with Google Drive.");
      if (err.code === "CANCELLED") setPhase("idle");
      else {
        setError(err);
        setPhase("error");
      }
    }
  };

  const close = () => {
    abort.current?.abort();
    onClose();
  };

  if (!cfg) {
    return (
      <Modal label="Google Drive import" onClose={close} shadow={C.acid}>
        <DriveIcon className="w-14" />
        <h2 className="grotesk mt-4 pr-10 text-3xl">Google Drive isn&apos;t set up on this site yet.</h2>
        <p className="mt-3 text-ink/80">
          This deployment doesn&apos;t have Google API credentials configured, so we can&apos;t open your Drive. We won&apos;t pretend otherwise. You can still upload your ZIP directly — it&apos;s processed in your browser either way.
        </p>
        <p className="mt-3 text-sm text-ink/60">Running your own copy? Set NEXT_PUBLIC_GOOGLE_CLIENT_ID, NEXT_PUBLIC_GOOGLE_API_KEY and NEXT_PUBLIC_GOOGLE_APP_ID (see README).</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <StickerButton tone="pink" shadow={C.tang} arrow onClick={onFallback}>
            Upload ZIP instead
          </StickerButton>
        </div>
      </Modal>
    );
  }

  return (
    <Modal label="Google Drive import" onClose={close} shadow={C.acid}>
      <DriveIcon className="w-14" />
      <h2 className="poster mt-4 pr-10 text-5xl">Import from Google Drive</h2>
      {phase === "idle" && (
        <>
          <ol className="mt-4 list-decimal space-y-1 pl-5 text-ink/85">
            <li>Sign in with Google and allow access to <b>files you choose</b> (not your whole Drive).</li>
            <li>Pick your Instagram export ZIP.</li>
            <li>It downloads straight into this browser tab and is processed here.</li>
          </ol>
          <p className="mt-3 text-sm text-ink/60">Meta&apos;s direct transfer to Google Drive is aimed at photos and videos — download your JSON export first, then save the ZIP to Drive.</p>
          <div className="mt-6">
            <StickerButton tone="acid" arrow onClick={run}>
              Connect Google Drive
            </StickerButton>
          </div>
        </>
      )}
      {phase !== "idle" && phase !== "error" && (
        <div className="mt-6" aria-live="polite">
          <p className="font-grotesk text-lg font-bold">{PHASE_COPY[phase]}</p>
          {phase === "downloading" && (
            <>
              <div className="mt-3 h-5 overflow-hidden rounded-full border-[3px] border-ink bg-white">
                <div className="h-full bg-pink transition-[width]" style={{ width: progress.f !== null ? `${Math.round(progress.f * 100)}%` : "40%" }} />
              </div>
              <p className="mt-2 text-sm">{formatBytes(progress.bytes)} downloaded{progress.f !== null ? ` · ${Math.round(progress.f * 100)}%` : ""}</p>
            </>
          )}
          <button className="mt-4 font-bold underline" onClick={close}>
            Cancel
          </button>
        </div>
      )}
      {phase === "error" && error && (
        <div className="mt-6 rounded-2xl border-[3px] border-ink bg-white p-4" role="alert">
          <p className="font-grotesk font-extrabold">{error.message}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <StickerButton tone="acid" size="sm" onClick={run}>
              Try again
            </StickerButton>
            <StickerButton tone="pink" size="sm" onClick={onFallback}>
              Upload ZIP instead
            </StickerButton>
          </div>
        </div>
      )}
    </Modal>
  );
}
