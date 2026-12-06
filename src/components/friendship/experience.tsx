"use client";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { friendshipStats, listFriends } from "@/lib/friendship";
import { ownerName, setFriend, setSharePrefs, useApp } from "@/lib/store";
import { useStoryData } from "@/lib/use-story";
import { AppBar } from "../site";
import { OwnerChooser, Toggle, YearSelect } from "../controls";
import { C, Flower, Grain, Starburst } from "../graphics/art";
import { StoryViewer } from "../story/viewer";
import { ShareStudio } from "../share/studio";
import { friendshipTarget } from "../share/targets";
import { AmbientGlow } from "../story/ambient";
import { FRIEND_TRANSITIONS } from "../story/transitions";
import { StickerButton, StickerLink } from "../ui";
import { FRIEND_BG, FRIEND_TITLES, FriendSlide, friendSlideIds, type FriendNames, type FriendSlideId } from "./slides";

export function useFriendNames(friend: string, owner: string): FriendNames {
  const app = useApp();
  const hide = app.share.hideUsernames;
  const display = app.share.displayName.trim();
  return { you: hide ? "You" : display || owner.split(" ")[0] || "You", friend: hide ? "Your friend" : friend };
}

export function FriendshipExperience() {
  const app = useApp();
  const router = useRouter();
  const data = useStoryData();
  const owner = ownerName(app);
  const range = data?.stats.range;
  const friends = useMemo(() => (app.archive && range ? listFriends(app.archive, owner, range) : []), [app.archive, owner, range]);
  const [query, setQuery] = useState("");
  const [playing, setPlaying] = useState(false);
  const selected = friends.find((f) => f.id === app.friendId) ?? null;
  const conv = selected ? app.archive?.conversations.find((c) => c.id === selected.id) : undefined;
  const stats = useMemo(() => (conv && owner && range ? friendshipStats(conv, owner, range) : null), [conv, owner, range]);
  const names = useFriendNames(stats?.friend ?? "", owner ?? "");
  const [sharing, setSharing] = useState<FriendSlideId | null>(null);
  const [glow, setGlow] = useState<string | null>(null);
  const onSlideChange = useCallback((_: string, bg: string) => setGlow(bg), []);

  const filtered = friends.filter((f) => f.name.toLowerCase().includes(query.toLowerCase()));
  const noMessages = app.archive && !app.archive.present.messages;

  if (playing && stats && data) {
    const ids = friendSlideIds(stats);
    const actions = (
      <div className="grid grid-cols-2 gap-[26px]">
        <BigBtn bg={C.pink} onClick={() => setSharing("f-recap")} wide>
          ⤴ Share our story
        </BigBtn>
        <BigBtn bg="#fff" onClick={() => router.push("/share?card=friendship")}>
          Friendship card
        </BigBtn>
        <BigBtn bg={C.acid} onClick={() => setPlaying(false)}>
          Pick another
        </BigBtn>
      </div>
    );
    return (
      <main id="main" className="relative flex h-dvh flex-col overflow-hidden bg-ink text-white">
        <AmbientGlow color={glow} />
        <Grain />
        <div className="pointer-events-none absolute inset-0 hidden lg:block" aria-hidden>
          <Flower className="absolute -left-24 -top-24 w-[360px] animate-spin-slow" colors={[C.pink, C.cream, C.tang]} />
          <Starburst className="absolute -bottom-16 -right-10 h-72 w-72" fill={C.pink} points={16} inner={0.7} />
        </div>
        <div className="relative z-10 flex min-h-0 flex-1 items-center justify-center p-2 sm:p-4">
          <div className="relative h-full w-full max-w-[calc((100dvh-24px)*9/16)]">
            <StoryViewer
              slides={ids}
              label="Friendship Wrapped story"
              renderSlide={(id, a) => <FriendSlide id={id as FriendSlideId} f={stats} names={names} d={data} actions={a} />}
              slideBg={(id) => FRIEND_BG[id as FriendSlideId]}
              slideTitle={(id) => FRIEND_TITLES[id as FriendSlideId]}
              durations={{ outro: 0 }}
              transitions={FRIEND_TRANSITIONS}
              onClose={() => setPlaying(false)}
              onShare={(id) => setSharing(id as FriendSlideId)}
              externalPause={!!sharing}
              outroActions={actions}
              onSlideChange={onSlideChange}
            />
          </div>
        </div>
        {sharing && <ShareStudio key={sharing} target={friendshipTarget(sharing, stats, data, owner ?? "")} onClose={() => setSharing(null)} />}
      </main>
    );
  }

  return (
    <div className="min-h-dvh bg-pink text-ink">
      <AppBar title="Friendship" />
      <main id="main" className="relative mx-auto max-w-[1200px] overflow-hidden px-4 pb-24 pt-10 md:px-8">
        <Flower className="pointer-events-none absolute -right-20 -top-10 w-64 animate-spin-slow md:w-80" colors={[C.acid, C.violet, C.cream]} />
        <p className="label-caps">One chat. One story.</p>
        <h1 className="poster mt-2 max-w-3xl text-[clamp(3.2rem,9vw,7.5rem)]">Friendship Wrapped</h1>
        <p className="mt-4 max-w-xl text-lg font-medium">
          Pick a one-to-one conversation to turn into a short story. We only use counts, dates and emoji, never message text, and we never guess what kind of relationship it is.
        </p>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_360px]">
          <section aria-labelledby="pick" className="rounded-[28px] border-[4px] border-ink bg-cream p-5 shadow-[8px_8px_0_#141019] md:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="pick" className="grotesk text-2xl">
                Choose a friend
              </h2>
              <YearSelect />
            </div>
            {noMessages ? (
              <p className="mt-4 rounded-2xl bg-white p-4">
                Your export doesn&apos;t include messages, so Friendship Wrapped isn&apos;t available. Include <b>Messages</b> when you request the export.
              </p>
            ) : !owner ? (
              <div className="mt-4">
                <OwnerChooser compact />
              </div>
            ) : friends.length === 0 ? (
              <p className="mt-4 rounded-2xl bg-white p-4">No one-to-one conversations with messages in {app.year}. Try another year.</p>
            ) : (
              <>
                <label className="mt-4 block">
                  <span className="sr-only">Search conversations</span>
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search names…"
                    className="w-full rounded-xl border-[3px] border-ink bg-white px-4 py-2.5 font-medium"
                  />
                </label>
                <ul className="mt-4 grid max-h-[460px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2" role="listbox" aria-label="Conversations">
                  {filtered.slice(0, 60).map((f, i) => {
                    const on = f.id === app.friendId;
                    return (
                      <li key={f.id}>
                        <button
                          type="button"
                          role="option"
                          aria-selected={on}
                          onClick={() => setFriend(f.id)}
                          data-testid="friend-option"
                          className={`flex w-full items-center gap-3 rounded-2xl border-[3px] border-ink px-3 py-2.5 text-left transition ${on ? "bg-acid shadow-[4px_4px_0_#141019]" : "bg-white hover:bg-lav"}`}
                        >
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-pink font-grotesk text-sm font-extrabold">{i + 1}</span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-grotesk font-extrabold">{app.share.hideUsernames ? `Friend #${i + 1}` : f.name}</span>
                            <span className="text-sm text-ink/70">{f.total.toLocaleString("en-US")} messages</span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </section>

          <aside className="flex flex-col gap-4">
            <div className="rounded-[28px] border-[4px] border-ink bg-violet p-5 text-white shadow-[8px_8px_0_#141019]">
              <p className="grotesk text-xl">Privacy</p>
              <Toggle id="hide-names" label="Hide names (show “You” and “Your friend”)" checked={app.share.hideUsernames} onChange={(v) => setSharePrefs({ hideUsernames: v })} />
              <p className="mt-2 text-xs text-white/75">Applies to the story and any image you export.</p>
            </div>
            <div className="rounded-[28px] border-[4px] border-ink bg-tang p-5 shadow-[8px_8px_0_#141019]">
              {selected && stats ? (
                <>
                  <p className="label-caps text-sm">Ready</p>
                  <p className="grotesk mt-1 truncate text-2xl">{names.friend}</p>
                  <p className="text-sm">{stats.total.toLocaleString("en-US")} messages · {friendSlideIds(stats).length - 1} slides</p>
                  <StickerButton tone="ink" className="mt-4 w-full" arrow onClick={() => setPlaying(true)} data-testid="play-friendship">
                    Play our story
                  </StickerButton>
                </>
              ) : (
                <>
                  <p className="grotesk text-xl">Pick someone</p>
                  <p className="text-sm">Your most-messaged people are at the top.</p>
                </>
              )}
            </div>
            <StickerLink href="/wrapped" tone="cream" size="sm">
              ← Back to my Wrapped
            </StickerLink>
          </aside>
        </div>
      </main>
    </div>
  );
}

function BigBtn({ children, onClick, bg, wide }: { children: React.ReactNode; onClick: () => void; bg: string; wide?: boolean }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={`${wide ? "col-span-2" : ""} rounded-[30px] border-[6px] border-ink py-[26px] font-grotesk text-[46px] font-extrabold uppercase text-ink shadow-[10px_10px_0_#141019] active:translate-x-[6px] active:translate-y-[6px] active:shadow-none`}
      style={{ background: bg }}
    >
      {children}
    </button>
  );
}
