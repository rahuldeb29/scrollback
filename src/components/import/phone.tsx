/**
 * Illustrative, simplified phone screens for the export guide. These are
 * recreated in HTML/CSS (not screenshots) and labelled as illustrative,
 * because Instagram's and Meta's interfaces change over time.
 */
import type { ReactNode } from "react";
import { InstagramLogo } from "../graphics/instagram-logo";

export function PhoneMock({ children, large, app = "instagram" }: { children: ReactNode; large?: boolean; app?: "instagram" | "accounts" }) {
  return (
    <div className={`relative mx-auto w-full overflow-hidden rounded-t-[22px] border-[3px] border-b-0 border-ink bg-white text-ink ${large ? "max-w-[300px] rounded-[30px] border-b-[3px]" : "max-w-[190px]"}`} aria-hidden>
      <div className="flex items-center justify-between px-3 pt-1.5 text-[9px] font-bold">
        <span>9:41</span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-[6px] w-[10px] rounded-[1px] border border-ink" />
          <span className="inline-block h-[7px] w-[7px] rounded-full bg-ink" />
        </span>
      </div>
      {/* Which app this step happens in, so it's recognisable at a glance */}
      <div className="flex items-center gap-1 px-2 pt-0.5 text-[8px] font-bold uppercase tracking-wide text-ink/55">
        {app === "instagram" ? (
          <>
            <InstagramLogo size={10} variant="gradient" decorative />
            Instagram app
          </>
        ) : (
          <>Accounts Center · Meta</>
        )}
        <span className="ml-auto rounded-sm bg-ink/10 px-1 normal-case tracking-normal">Illustration</span>
      </div>
      <div className={large ? "min-h-[440px] p-3" : "h-[118px] overflow-hidden p-2"}>{children}</div>
    </div>
  );
}

/* Generic line icons for the recreated UI (not logos). */
const Ico = ({ d, className }: { d: string; className?: string }) => (
  <svg viewBox="0 0 24 24" className={`h-[13px] w-[13px] ${className ?? ""}`} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);
const ICON = {
  home: "M3 11 12 3l9 8v10h-6v-6H9v6H3z",
  search: "M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15ZM16 16l5 5",
  reels: "M4 4h16v16H4zM4 9h16M9 4l3 5M15 4l-3 5M10.5 12.5v5l4-2.5z",
  send: "M22 3 9.5 13.5M22 3l-7 18-5.5-7.5L2 10z",
  plus: "M4 4h16v16H4zM12 8v8M8 12h8",
  heart: "M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z",
  menu: "M4 7h16M4 12h16M4 17h16",
  gear: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19.4 13a7.6 7.6 0 0 0 0-2l2-1.6-2-3.4-2.4 1a7.4 7.4 0 0 0-1.7-1L15 3.5h-4l-.4 2.5a7.4 7.4 0 0 0-1.7 1l-2.4-1-2 3.4 2 1.6a7.6 7.6 0 0 0 0 2l-2 1.6 2 3.4 2.4-1a7.4 7.4 0 0 0 1.7 1l.4 2.5h4l.4-2.5a7.4 7.4 0 0 0 1.7-1l2.4 1 2-3.4z",
  doc: "M7 3h7l4 4v14H7zM14 3v4h4M9.5 12h6M9.5 16h6",
  download: "M12 4v11M7 10l5 5 5-5M5 20h14",
};

function Hl({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={`guide-hl relative rounded-lg border-[3px] border-acid bg-white px-2 py-1.5 shadow-[0_0_0_3px_#141019] ${className ?? ""}`}>
      <span className="guide-ring" aria-hidden />
      {children}
    </div>
  );
}
function Row({ children, chevron = true, className }: { children: ReactNode; chevron?: boolean; className?: string }) {
  return (
    <div className={`flex items-center justify-between gap-2 text-[9.5px] font-semibold leading-tight ${className ?? ""}`}>
      <span className="flex items-center gap-1.5">{children}</span>
      {chevron && <span className="text-[11px]">›</span>}
    </div>
  );
}
function Back({ title }: { title: string }) {
  return (
    <div className="mb-2 flex items-center gap-2 text-[10px] font-bold">
      <span className="text-[13px] leading-none">‹</span>
      {title}
    </div>
  );
}
function Tap({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 30 30" className={`guide-tap pointer-events-none absolute h-6 w-6 ${className ?? ""}`}>
      <path d="M4 22 L12 16 M8 8 L16 12 M18 2 L20 10" stroke="#FF56C7" strokeWidth="3.5" strokeLinecap="round" />
    </svg>
  );
}

export const SCREENS: ReactNode[] = [
  // 1. Profile tab in the bottom navigation
  <div key="1" className="relative">
    <div className="mb-2 flex items-center justify-between">
      <span className="text-[13px] font-extrabold italic tracking-tight">Instagram</span>
      <span className="flex gap-1.5">
        <Ico d={ICON.heart} />
        <Ico d={ICON.send} />
      </span>
    </div>
    <div className="flex gap-2">
      {["#FF56C7", "#C7A5FF", "#FF793D", "#343CFF"].map((c) => (
        <div key={c} className="h-8 w-8 rounded-full border-2 p-[2px]" style={{ borderColor: c }}>
          <div className="h-full w-full rounded-full" style={{ background: `${c}55` }} />
        </div>
      ))}
    </div>
    <div className="mt-2 h-12 rounded-md bg-gradient-to-br from-lav to-pink" />
    <div className="absolute -left-2 -right-2 bottom-[-8px] flex items-center justify-around border-t border-ink/15 bg-white px-1 py-1">
      <Ico d={ICON.home} />
      <Ico d={ICON.search} />
      <Ico d={ICON.plus} />
      <Ico d={ICON.reels} />
      <span className="h-[18px] w-[18px] rounded-full border-[3px] border-acid bg-gradient-to-br from-tang to-pink shadow-[0_0_0_2px_#141019]" />
    </div>
    <Tap className="-right-1 bottom-3" />
  </div>,
  // 2. Menu → Accounts Center
  <div key="2" className="relative">
    <div className="mb-2 flex items-center justify-between text-[10px] font-bold">
      <span>your.username ▾</span>
      <span className="flex items-center gap-1.5">
        <Ico d={ICON.plus} />
        <span className="rounded border-2 border-acid p-[1px] shadow-[0_0_0_2px_#141019]">
          <Ico d={ICON.menu} />
        </span>
      </span>
    </div>
    <Row className="mb-1 text-[8px] font-bold uppercase opacity-50">Settings and activity</Row>
    <Row className="mb-2 opacity-70">
      <span className="text-[8px] font-bold opacity-70">Meta</span>
    </Row>
    <Hl>
      <Row>
        <span>
          Accounts Center
          <br />
          <span className="font-normal opacity-70">Password, security, personal details</span>
        </span>
      </Row>
    </Hl>
    <Tap className="right-2 top-14" />
  </div>,
  // 3. Your information and permissions
  <div key="3" className="relative">
    <Back title="Accounts Center" />
    <Row className="mb-1.5 opacity-60">Profiles</Row>
    <Row className="mb-1.5 opacity-60">Password and security</Row>
    <Hl>
      <Row>
        <Ico d={ICON.doc} /> Your information and permissions
      </Row>
    </Hl>
    <Tap className="right-1 bottom-[-4px]" />
  </div>,
  // 4. Export your information
  <div key="4" className="relative">
    <Back title="Your information and permissions" />
    <Row className="mb-1.5 opacity-60">Access your information</Row>
    <Hl>
      <Row>
        <Ico d={ICON.download} /> Export your information
      </Row>
    </Hl>
    <div className="mt-2 rounded-md bg-volt py-1 text-center text-[9px] font-bold text-white">Create export</div>
    <Tap className="right-1 top-12" />
  </div>,
  // 5. Select account + device
  <div key="5" className="relative">
    <Back title="Select profile" />
    <Hl className="mb-2">
      <Row chevron={false}>
        <span className="h-5 w-5 rounded-full bg-gradient-to-br from-tang to-pink" />
        <span>
          Instagram
          <br />
          <span className="font-normal">@your.username</span>
        </span>
        <span className="ml-auto flex h-4 w-4 items-center justify-center rounded bg-ink text-[9px] text-white">✓</span>
      </Row>
    </Hl>
    <Row className="rounded-md border border-ink/20 px-2 py-1">
      <Ico d={ICON.download} /> Export to device
    </Row>
  </div>,
  // 6. Information + date range
  <div key="6" className="relative">
    <Back title="Confirm your export" />
    <Hl className="mb-1.5">
      <Row>
        <span>
          Customize information
          <br />
          <span className="font-normal">Activity, messages, connections</span>
        </span>
      </Row>
    </Hl>
    <Hl>
      <Row>
        <span>
          Date range
          <br />
          <span className="font-normal">Jan 1, 2026 – Today</span>
        </span>
      </Row>
    </Hl>
  </div>,
  // 7. JSON format
  <div key="7" className="relative">
    <Back title="Format" />
    <Row chevron={false} className="mb-1.5 rounded-md border border-ink/20 px-2 py-1 opacity-60">
      <span className="h-3 w-3 rounded-full border-2 border-ink" /> HTML
    </Row>
    <Hl>
      <Row chevron={false}>
        <span className="flex h-3 w-3 items-center justify-center rounded-full border-2 border-ink">
          <span className="h-1.5 w-1.5 rounded-full bg-ink" />
        </span>
        JSON <span className="font-normal">(needed for Scrollback)</span>
      </Row>
    </Hl>
    <Tap className="right-1 bottom-0" />
  </div>,
  // 8. Start export
  <div key="8" className="relative">
    <Back title="Confirm your export" />
    <Row className="mb-1.5 opacity-60">Notify · your email</Row>
    <Row className="mb-2 opacity-60">Media quality · Lower</Row>
    <div className="rounded-lg border-[3px] border-acid bg-volt py-1.5 text-center text-[10px] font-bold text-white shadow-[0_0_0_2px_#141019]">Start export</div>
    <Tap className="-right-1 bottom-1" />
  </div>,
];
