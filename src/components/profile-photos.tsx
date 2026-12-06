"use client";
/**
 * Profile photo controls: where each avatar comes from, opt-in lookup of public
 * professional accounts, linking DM participants to their username, user-chosen
 * photos, and a hide-photos switch. Also the small lazy avatar used in long lists.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { setSharePrefs, useApp } from "@/lib/store";
import {
  checkLookupAvailable, creatorRef, linkedUsername, linkUsername, personRef, prefetchProfiles, PRIORITY, removeUserPhoto, selfRef, setLookupEnabled, setUserPhoto,
  useAvatarSettings, useLazyProfile, useProfile, type AvatarRef, type ResolutionStatus,
} from "@/lib/avatars/service";
import type { StoryData } from "@/lib/story";
import { GenAvatar, initialsOf, Portrait } from "./graphics/portrait";
import { InstagramLogo } from "./graphics/instagram-logo";
import { Toggle } from "./controls";

export interface StoryProfile {
  who: AvatarRef;
  label: string;
  role: string;
  priority: number;
}

/**
 * Every Instagram account the Wrapped experience can show, deduplicated by account
 * and tagged with its lookup priority. Nothing outside this list is resolved
 * eagerly; long lists (followers, all creators) register lazily when on screen.
 */
export function storyProfiles(d: StoryData): StoryProfile[] {
  const out = new Map<string, StoryProfile>();
  const add = (who: AvatarRef, label: string, role: string, priority: number) => {
    const cur = out.get(who.key);
    if (!cur) out.set(who.key, { who, label, role, priority });
    else if (priority < cur.priority) out.set(who.key, { ...cur, role: `${role} · ${cur.role}`, priority });
  };
  const s = d.stats;
  add(selfRef(d.name, d.ownerUsername ?? null), d.name || "You", "You", PRIORITY.self);
  (s.likes.topCreators.value ?? []).slice(0, 5).forEach((c, i) => add(creatorRef(c.name), `@${c.name}`, i === 0 ? "Favourite creator" : `Top creator #${i + 1}`, i === 0 ? PRIORITY.favourite : PRIORITY.creators));
  if (!d.prefs.hideMessages) {
    (s.messages.topPeople.value ?? []).slice(0, 5).forEach((p, i) => add(personRef(p.name), p.name, i === 0 ? "Instagram bestie" : `Top conversation #${i + 1}`, i === 0 ? PRIORITY.bestie : PRIORITY.conversations));
    const rr = s.reels.topReelRecipient.value;
    if (rr) add(personRef(rr.name), rr.name, "Got the most reels from you", PRIORITY.reels);
    const rs = s.reels.topReelSender.value;
    if (rs) add(personRef(rs.name), rs.name, "Sent you the most reels", PRIORITY.reels);
  }
  (s.reels.topViewedCreators.value ?? []).slice(0, 3).forEach((c, i) => add(creatorRef(c.name), `@${c.name}`, `Most-viewed creator #${i + 1}`, PRIORITY.story));
  (s.likes.topInteracted.value ?? []).slice(0, 3).forEach((c, i) => add(creatorRef(c.name), `@${c.name}`, `Most interacted #${i + 1}`, PRIORITY.story));
  (s.likes.topCommented.value ?? []).slice(0, 3).forEach((c, i) => add(creatorRef(c.name), `@${c.name}`, `Most commented on #${i + 1}`, PRIORITY.story));
  (s.likes.topSavedCreators.value ?? []).slice(0, 3).forEach((c, i) => add(creatorRef(c.name), `@${c.name}`, `Most saved #${i + 1}`, PRIORITY.story));
  return [...out.values()].sort((a, b) => a.priority - b.priority);
}

/** Register the story's accounts with the registry (looks them up only if allowed). */
export function usePrefetchProfiles(d: StoryData | null) {
  const list = useMemo(() => (d ? storyProfiles(d) : []), [d]);
  useEffect(() => {
    for (const p of list) prefetchProfiles([p.who], p.priority);
  }, [list]);
}

export const STATUS_LABEL: Record<ResolutionStatus, string> = {
  pending: "Queued for lookup",
  resolving: "Looking up…",
  resolved: "Photo found",
  unavailable: "No public photo (personal, private or deleted account)",
  unidentified: "Username unknown",
  failed: "Lookup failed",
  permission: "Lookup is off",
  fallback: "Generated",
};
const SOURCE_LABEL = { archive: "From your export", user: "Added by you", meta: "Public profile (Meta)", fallback: "" } as const;

function Row({ who, label, role }: StoryProfile) {
  const p = useProfile(who);
  const input = useRef<HTMLInputElement>(null);
  const [err, setErr] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(linkedUsername(who.key) ?? "");
  const canLink = who.key.startsWith("p:");
  const status = p.source === "fallback" ? STATUS_LABEL[p.status] : SOURCE_LABEL[p.source];
  return (
    <li className="py-2">
      <div className="flex items-center gap-3">
        <Portrait who={who} size={44} frame="plain" />
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-bold">
            {label}
            {p.username && who.key.startsWith("p:") && <span className="font-normal text-white/60"> · @{p.username}</span>}
          </div>
          <div className="text-xs text-white/60">
            {role} · {status}
            {err && <span className="text-pink"> · {err}</span>}
          </div>
        </div>
        {p.profileUrl && (
          <a href={p.profileUrl} target="_blank" rel="noopener noreferrer" className="shrink-0 rounded-full p-1.5 hover:bg-white/10" aria-label={`Open ${p.username} on Instagram`}>
            <InstagramLogo size={18} variant="white" decorative />
          </a>
        )}
        {p.source === "user" ? (
          <button type="button" className="shrink-0 rounded-full border-2 border-white/25 px-2.5 py-1 text-xs font-bold hover:border-pink hover:text-pink" onClick={() => removeUserPhoto(who.key)}>
            Remove
          </button>
        ) : (
          p.source !== "archive" &&
          p.source !== "meta" && (
            <>
              <button type="button" className="shrink-0 rounded-full border-2 border-white/25 px-2.5 py-1 text-xs font-bold hover:border-acid hover:text-acid" onClick={() => input.current?.click()} aria-label={`Choose a photo for ${label}`}>
                Add photo
              </button>
              <input
                ref={input}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                tabIndex={-1}
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (!f) return;
                  setErr((await setUserPhoto(who.key, f)) ? null : "Not a usable image");
                }}
              />
            </>
          )
        )}
      </div>
      {canLink && (
        <div className="mt-1.5 pl-[56px]">
          {editing ? (
            <form
              className="flex flex-wrap items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (linkUsername(who.key, draft)) {
                  setErr(null);
                  setEditing(false);
                } else setErr("That isn't a valid Instagram username");
              }}
            >
              <label className="sr-only" htmlFor={`link-${who.key}`}>
                Instagram username for {label}
              </label>
              <input
                id={`link-${who.key}`}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="@username or profile link"
                autoComplete="off"
                className="min-w-0 flex-1 rounded-lg border-2 border-white/25 bg-transparent px-2 py-1 text-sm"
              />
              <button type="submit" className="rounded-full bg-acid px-3 py-1 text-xs font-extrabold text-ink">
                Link
              </button>
              {linkedUsername(who.key) && (
                <button
                  type="button"
                  className="text-xs underline"
                  onClick={() => {
                    linkUsername(who.key, null);
                    setDraft("");
                    setEditing(false);
                  }}
                >
                  Unlink
                </button>
              )}
            </form>
          ) : (
            <button type="button" className="text-xs font-bold text-white/70 underline underline-offset-2 hover:text-acid" onClick={() => setEditing(true)}>
              {linkedUsername(who.key) ? "Change linked username" : "Link their Instagram username"}
            </button>
          )}
        </div>
      )}
    </li>
  );
}

export function ProfilePhotosPanel({ d }: { d: StoryData }) {
  const app = useApp();
  const s = useAvatarSettings();
  const list = useMemo(() => storyProfiles(d), [d]);
  useEffect(() => {
    checkLookupAvailable();
  }, []);
  usePrefetchProfiles(d);
  return (
    <div className="rounded-[22px] border-[3px] border-white/15 p-4" data-testid="profile-photos">
      <p className="grotesk text-xl">Profile photos</p>
      <p className="mt-1 text-sm text-white/70">
        Your own photo comes from your export when it&apos;s included. Exports don&apos;t contain anyone else&apos;s photo. Message exports only list display names, so link a chat to the right username if you want their public photo.
      </p>
      <div className="mt-3 border-t border-white/10 pt-2">
        <Toggle id="hide-photos" label="Hide profile photos" checked={app.share.hidePhotos} onChange={(v) => setSharePrefs({ hidePhotos: v })} />
        {s.lookupAvailable ? (
          <>
            <Toggle id="avatar-lookup" label="Find the faces behind your feed" checked={s.lookupEnabled} onChange={setLookupEnabled} />
            <p className="text-xs leading-relaxed text-white/60">
              Sends only the usernames of accounts in your Wrapped (max {s.cap} this session) to this site&apos;s server, which asks Meta&apos;s Business Discovery API for their public profile photo. Works for public business and creator accounts only. No messages, counts, stats or export data are sent.
            </p>
            {s.stopped === "rate_limited" && <p className="mt-1 text-xs font-bold text-pink">Lookup limit reached for now. Photos found so far are kept.</p>}
          </>
        ) : (
          <p className="text-xs leading-relaxed text-white/60">{s.lookupAvailable === null ? "Checking photo lookup…" : "Public photo lookup isn't configured on this site, so accounts without a photo you add get generated art."}</p>
        )}
      </div>
      <ul className="mt-2 divide-y divide-white/10">
        {list.map((p) => (
          <Row key={p.who.key} {...p} />
        ))}
      </ul>
      <p className="mt-2 text-xs text-white/50">Photos and usernames you add stay in this tab&apos;s memory and are never uploaded.</p>
    </div>
  );
}

/** Small avatar for long lists: registers its account for lookup only once visible. */
export function LazyAvatar({ who, size = 28, hidden }: { who: AvatarRef; size?: number; hidden?: boolean }) {
  const [p, ref] = useLazyProfile<HTMLSpanElement>(who);
  return (
    <span ref={ref} className="relative inline-block shrink-0 overflow-hidden rounded-full align-middle" style={{ width: size, height: size }}>
      {p.pictureUrl && !hidden ? (
        // eslint-disable-next-line @next/next/no-img-element -- same-origin data URL
        <img src={p.pictureUrl} alt="" className="h-full w-full object-cover" loading="lazy" decoding="async" />
      ) : (
        <GenAvatar seed={hidden ? "hidden" : (p.username ?? who.name ?? who.key)} label={hidden ? "?" : initialsOf(who.name ?? p.username ?? "?")} className="h-full w-full" />
      )}
    </span>
  );
}
