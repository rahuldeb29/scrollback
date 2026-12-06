# Scrollback 2026 — Your year. Unfiltered.

An **unofficial Instagram Wrapped**. People import their own Instagram data export (the ZIP from Meta's "Export your information" tool) and get:

- an animated, 21-slide story
- a Meme Personality and a general personality
- Friendship Wrapped
- a rule-based roast
- a detailed stats dashboard
- shareable PNG cards

Everything is processed **in the browser**. There is no backend that receives archives.

> Scrollback is not affiliated with, endorsed by or sponsored by Instagram, Meta or Spotify. Instagram is a trademark of Meta Platforms, Inc.

---

## Quick start

```bash
npm install --legacy-peer-deps   # vitest's peer range lags @types/node
cp .env.example .env.local       # optional
npm run dev                      # http://localhost:3000
```

There's no export to hand? Open **/demo**. It builds a fictional export ("Ava Demo") in Meta's real JSON formats, then runs it through the exact same worker, parser and analytics as real uploads. Demo results are always labelled.

| Script | What it does |
| --- | --- |
| `npm run dev` | Dev server (Turbopack) |
| `npm run build` / `npm start` | Production build / server |
| `npm run lint` | ESLint (Next + React Compiler rules) |
| `npm run typecheck` | `tsc --noEmit` (strict) |
| `npm test` | Vitest unit tests (parser, analytics, edge cases) |
| `npm run test:e2e` | Playwright end-to-end tests (run `npm run build` first) |

E2E tests use your locally installed **Google Chrome** by default (`channel: "chrome"`). To use Playwright's bundled Chromium instead, run `npx playwright install chromium` and then `E2E_CHANNEL= npm run test:e2e`. Set `E2E_DEV=1` to test against `next dev`.

---

## Routes

| Route | Purpose |
| --- | --- |
| `/` | Landing page (hero, demo stats, live story carousel, meme teaser, friendship, how it works, privacy, FAQ, CTA) |
| `/import` | Import options (ZIP upload, Google Drive), the 8-step visual guide, guided mode, and "What's included?" |
| `/processing` | Real Web Worker progress, cancel, error recovery, owner/screen-time/year choices |
| `/wrapped` | 21-slide story viewer |
| `/dashboard` | Every metric with source, status and method; charts, heatmap and searchable tables |
| `/meme-personality` | Dramatic reveal, evidence, runner-up, general personality, behaviour scores |
| `/friendship` | Pick a one-to-one chat and get a 6–10 slide story plus a recap card |
| `/roast` | Wholesome, funny or savage roasts, each backed by a real metric |
| `/share` | Card types, 4 export sizes, colour themes, privacy toggles, PNG / Web Share / clipboard |
| `/demo`, `/privacy`, `/faq` | Demo launcher, privacy policy, FAQ (with FAQPage JSON-LD) |

Personal pages (`/processing` … `/share`) are `noindex` and disallowed in `robots.txt`. If no data is loaded they redirect to `/import?need=data` with an explanation.

---

## Getting the export (what users do)

On Instagram, go to **Profile → ☰ → Accounts Center → Your information and permissions → Export your information → Create export**. Then:

1. Pick the Instagram profile.
2. Choose **Export to device**.
3. Customize the information to include and set the date range.
4. Set the format to **JSON** (not HTML).
5. Start the export.

Meta's processing time varies and isn't guaranteed. The import page walks through this with illustrative phone mockups and persisted checkmarks.

Meta also offers a direct **transfer to Google Drive**, but that destination only supports **photos and videos**, not the JSON activity files Scrollback needs. Users should export to device, then upload the ZIP or put it in Drive themselves.

### Supported export structures

The parser classifies files **by filename and by top-level JSON keys**, so it survives folders being moved or renamed between export versions:

| Data | Recognised as |
| --- | --- |
| Post likes, comment likes, story likes | `liked_posts.json` / `likes_media_likes`, `liked_comments.json` / `likes_comment_likes`, `story_likes.json` / `story_activities_story_likes` |
| Comments | `post_comments_N.json`, `reels_comments.json`, `comments.json` / `comments_media_comments`, `comments_reels_comments` |
| Saved | `saved_posts.json` / `saved_saved_media`, `saved_collections.json` / `saved_saved_collections` |
| Viewing history | `videos_watched.json` / `impressions_history_videos_watched`, `posts_viewed.json` / `impressions_history_posts_seen` |
| Followers / following | `followers_N.json` / `relationships_followers`, `following.json` / `relationships_following` |
| Your content | `content/posts_N.json`, `stories.json` / `ib_stories`, `content/reels.json` / `ig_reels_media` |
| Messages | `…/inbox/<thread>/message_N.json`, `…/e2ee_cutover/…`, or any JSON with `participants` and `messages`. Multi-part threads are merged. **Message requests are excluded.** |
| Profile, searches, story interactions | `personal_information.json` / `profile_user`, `*_searches.json`, `story_interactions/*` |

Entry shapes handled: `string_list_data`, `string_map_data`, `label_values` (including nested dict values), and direct `timestamp`/`title` fields. Timestamps are accepted in seconds or milliseconds, with sanity bounds. Meta's double-encoded "mojibake" text (Latin-1 bytes that are really UTF-8) is repaired, so emoji and accented names display correctly. Users can upload multiple ZIPs (split exports) or loose JSON files, and duplicates are removed.

### Archive safety

- Archives are streamed with `fflate` in a **Web Worker**. Only `.json` entries are inflated.
- **Path traversal** (`..`, absolute paths, drive letters) and unsafe entries are skipped.
- **ZIP-bomb limits:** 4 GB archive, 256 MB per JSON file, 1.5 GB total decompressed, 200,000 entries, and a compression-ratio cap on large entries. These are measured on real decompressed bytes, not header claims.
- Truncated ZIPs (no end-of-central-directory record) are reported as damaged. HTML exports, unrelated ZIPs and ZIPs without JSON each get a specific, actionable error.
- Message text is never rendered as HTML.

---

## Metrics: what's real and what's estimated

Every metric is a `Metric<T>` of `{ value, status, source, range, method, note }`. The dashboard shows all of them under "Coverage & definitions". **Missing data is `unavailable`, never `0`. No statistic is ever invented.**

| Status | Meaning | Examples |
| --- | --- | --- |
| **Recorded** | Direct count of records in the export | likes, comments, saved posts, messages sent/received, followers, posts and stories |
| **Calculated** | Derived deterministically from records | active days, streaks, peak hour, busiest day, top creators, mutuals, reply medians, words and emoji |
| **Estimated** | Extrapolated or partly user-supplied | yearly videos (`views ÷ coverage days × 365`), thumb distance (projected videos × 15 cm), screen-time totals, sessions |
| **Partial** | Instagram only exported a slice | viewing history (often only a few recent days; the slice is stated), identifiable reel views |
| **Unavailable** | Not in this export | shown as "—" with the reason |

Notes:

- **Screen time is never in the export.** It's only what the user types in (minutes per day), and it's labelled as an estimate.
- **Owner identity:** message files don't say who the owner is. Scrollback uses the profile name when it matches a participant, else the participant present in every thread. If that's ambiguous, the user picks.
- **Personalities** are deterministic and rule-based: 13 behaviour scores with minimum-sample gates and three evidence values each. The same export always gives the same result. If there isn't enough data, the app says so instead of guessing.
- **Roasts** each declare the metric they need, and are skipped when it's unavailable or too small. They target habits only, never identity, looks or message content.
- **Friendship Wrapped** uses counts, dates and emoji only. It never shows message text and never infers the type of relationship.

---

## Privacy model

- No Instagram password is ever requested, and nothing is scraped.
- Archives never leave the device. Processing happens in a Web Worker. The only API route is the optional, opt-in `/api/avatar` lookup described below, which accepts nothing but up to five usernames.
- Data lives in memory by default. **"Remember on this device"** is opt-in: it stores the processed archive in IndexedDB, and turning it off deletes it.
- **Clear my data** (footer and dashboard) terminates the worker, revokes object URLs, deletes IndexedDB and removes all `scrollback:*` localStorage keys.
- Share cards are rendered on-device. Toggles hide usernames, message stats, screen time and follower counts. Message text never appears on cards, and there are no public result links.
- URLs never carry personal data. The selected friendship conversation is kept in memory, not in a query string.
- No analytics and no third-party trackers. A strict CSP, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy` and HSTS are set in `next.config.ts`.

---

## Google Drive setup (optional)

Drive import uses **Google Identity Services (token model) + Google Picker + Drive API v3**, with the `https://www.googleapis.com/auth/drive.file` scope. That scope only grants access to the file the user picks in the Picker. Tokens are kept in memory and revoked after download; they're never persisted. Without configuration, the Drive dialog says plainly that Drive isn't set up and offers ZIP upload. Authentication is never faked.

1. In [Google Cloud Console](https://console.cloud.google.com/), create a project, or use an existing one.
2. **APIs & Services → Library:** enable **Google Drive API** and **Google Picker API**.
3. **OAuth consent screen:** choose External, add your app name and support email, and add the scope `.../auth/drive.file`. While testing, add test users; publish when ready. `drive.file` is a non-sensitive scope.
4. **Credentials → Create credentials → OAuth client ID → Web application.**
   - Authorized JavaScript origins: `http://localhost:3000` and your production origin (e.g. `https://your-app.vercel.app`).
   - No redirect URIs are needed, because the token model uses a popup.
5. **Credentials → Create credentials → API key.** Restrict it:
   - Application restriction: **HTTP referrers**, with your origins (`http://localhost:3000/*`, `https://your-app.vercel.app/*`).
   - API restriction: **Google Picker API** only.
6. Note your **project number** (Cloud Console home → Project info). The Picker uses it as the App ID so the picked file is authorised for `drive.file`.
7. Set the variables in `.env.local`, or in Vercel:

```env
NEXT_PUBLIC_GOOGLE_CLIENT_ID=1234567890-abc.apps.googleusercontent.com
NEXT_PUBLIC_GOOGLE_API_KEY=AIza...
NEXT_PUBLIC_GOOGLE_APP_ID=1234567890
```

These values are public by design: OAuth client IDs and referrer-restricted API keys are meant to ship to the browser. The CSP in `next.config.ts` already allows the Google script, frame and API origins.

---

## Profile photos

Every account in the experience goes through one **ProfileRegistry** (`src/lib/avatars/service.ts`). The registry handles the owner, favourite creator, bestie, top creators, top conversations, reel senders and recipients, the dashboard tables, the recap and Friendship Wrapped. Each account resolves in this order, and the first source with a photo wins:

1. **Your own export.** Profile photos inside the archive are read from the ZIP on your device. Instagram only includes your own.
2. **Archive metadata.** Usernames come only from structured export fields (`string_list_data`, `href`, `title`).
3. **Official Meta API (optional).** If the server is configured *and* you switch on **Find the faces behind your feed**, the usernames are sent to `/api/avatar`. That route asks Meta's [Business Discovery API](https://developers.facebook.com/docs/instagram-platform/instagram-api-with-facebook-login/business-discovery) for the public profile. It only works for business and creator accounts, never personal or private ones.
4. **Third-party providers.** None are configured. The route has a provider chain (`configuredProviders()` in `src/lib/avatars/server.ts`), but no third-party Instagram scraping service is used. Those services rely on undocumented endpoints and break Instagram's terms.
5. **A photo you add.** In *Profile photos* (dashboard, processing screen) you can add a photo for anyone. It's decoded, cropped and re-encoded in your browser, kept in memory, and never uploaded.
6. **A generated avatar.** This is a deterministic pattern with initials. It's never a face.

DM participants have display names, not usernames. Scrollback never guesses one from a name. To include them in a lookup, link a conversation to a username yourself with **Link username** in the profile panel.

Each account shows a status: *pending · looking up · found · no public photo · username unknown · failed · not configured · generated*. Lookups use the priority order owner → favourite → bestie → top creators → conversations → reel rankings → everyone else, the last group lazily as rows scroll into view. Lookups go in batches of 5, with at most 60 per session and 2 attempts per account. Results are cached for 24 h in memory, and lookups stop on a 429, 403 or "not configured" response.

The rules:

- Lookups are off by default and need explicit opt-in. The consent text says exactly what's sent (usernames only, never messages, counts or the archive).
- Every image is converted to a same-origin data URL, so exports never taint the canvas.
- **Hide profile pictures** (dashboard, share studio) swaps every photo for the generated art *before* rendering.

### Server setup for photo lookup

The `/api/avatar` route validates usernames against Instagram's character rules and accepts at most 5 per request with a body of at most 2 KB. It also:

- rate-limits each IP to 60 lookups per 10 minutes, with a global cap of 800 per hour;
- caches results for 6 hours and rejects cross-site requests;
- calls only `graph.facebook.com`, with a 6 s timeout and redirects refused;
- downloads images only from allowlisted Instagram and Facebook CDN hosts over HTTPS, at most 1.5 MB, with the image type checked from its magic bytes;
- logs nothing.

To enable it:

1. Have an Instagram **professional** account linked to a Facebook Page, and a Meta app using *Instagram API with Facebook Login*.
2. Generate a long-lived user access token with `instagram_basic` and `pages_read_engagement`, and find your IG User ID.
3. Set the server-only variables. Never prefix them `NEXT_PUBLIC_`:

```env
META_GRAPH_TOKEN=EAAB...
META_IG_USER_ID=17841400000000000
META_GRAPH_VERSION=v25.0   # optional
```

Meta's Business Discovery documentation lists `profile_picture_url` among the returned fields, but Meta can change field availability. If no picture comes back, the generated avatar is used. The route also respects Meta's per-token rate limits: on a 429 it stops and returns `rate_limited`.

---

## Motion, transitions and sound

- **Story transitions:** 12 styles are defined in `src/components/story/transitions.tsx`: circle wipe, diagonal, starburst, rotate, liquid, split, shutter, type wipe, zoom, pixel, fold and spiral, plus fade for reduced motion. Each slide is assigned one in `WRAPPED_TRANSITIONS` and `FRIEND_TRANSITIONS`. Transitions write styles directly to the DOM each frame, so React doesn't re-render mid-transition.
- **Choreographed scenes:** these live in `src/components/story/scenes.tsx`. Each scene runs entrance → suspense → reveal → resting loop, using `usePhase` cues. Slide duration is the scene's reveal time plus reading time.
- **Skipping and photo exports:** both render each slide's final frame through `StaticContext`, so a photo never captures a half-animated slide.
- **Reduced motion:** with `prefers-reduced-motion`, every transition becomes a fade and loops stop.
- **Sound:** off by default. It's synthesised with Web Audio, so there are no audio files and no copyrighted sounds. It only plays after you switch it on with the speaker button in the story viewer.

---

## Deploying to Vercel

1. Push the repo to GitHub, GitLab or Bitbucket, then **Import Project** in Vercel. It's detected as Next.js automatically.
2. Install command: `npm install --legacy-peer-deps`. Build command: `npm run build`.
3. Environment variables: `NEXT_PUBLIC_SITE_URL=https://your-domain` (used for metadata, sitemap and robots), plus the optional Google variables and the optional server-only `META_*` variables above.
4. Deploy. Every page is static. The one serverless function is `/api/avatar`, which only works if you set the optional `META_*` variables, and it never receives archive data. There is no database or storage to provision.
5. If you enable Drive, add the production origin to the OAuth client and the API-key referrers.

---

## Project structure

```
src/
  app/                 routes; (app)/ holds the private, noindex pages
  components/
    story/             slide primitives, 21 Wrapped slides, story viewer
    friendship/        friendship slides + experience
    share/             export cards (exact-size) + share page
    import/            import page, 8-step guide, upload & Drive dialogs
    graphics/          original SVG art + mascots (no third-party assets)
    dashboard.tsx, charts.tsx, meme.tsx, roast.tsx, processing.tsx, landing.tsx
  lib/
    parser/            zip safety, schema adapters, pipeline
    analytics/         Stats + Metric computation
    personality/       deterministic meme + archetype engine
    friendship.ts, roast.ts, story.ts, export.tsx, drive.ts, store.ts
    demo/fixture.ts    fictional export generator
  workers/             archive.worker.ts
tests/
  unit/                Vitest: parser, analytics, avatars (52 tests)
  e2e/                 Playwright: site, import, full demo journey, mobile
  fixtures/            sample-export.zip, html-export.zip, not-instagram.zip
scripts/make-fixtures.mts
```

## Sharing: photo and animation

Every story (each Wrapped slide, every Friendship Wrapped slide, the roast and the recap) has a **Share** button. It pauses the story and opens the share studio (`src/components/share/studio.tsx`). Closing the studio resumes the story at the same position.

| | Photo | Animation |
|---|---|---|
| Format | PNG | MP4 (H.264, default) · WebM (VP9/VP8) · GIF |
| Size | 1080×1920 · 1080×1350 · 1080×1080 | Standard: 720 wide, 30 fps, about 5 Mbps (GIF 360 wide, 10 fps) · High: 1080 wide, 30 fps, about 12 Mbps (GIF 480 wide, 12.5 fps; GIF delays are whole centiseconds) |
| Preview | the same composition, rendered live | real frames of the export timeline (10 fps), with play / pause / replay / scrub |

**How it works.** The `StoryExportEngine` (`src/lib/export/`) mounts the same React story off-screen and drives it on a virtual timeline:

- Motion runs on a manual clock (`MotionGlobalConfig.useManualTiming` + `processFrame`).
- Story timers use a `VirtualClock` through `StoryClockContext`.
- CSS animations are paused and seeked, and randomness is seeded.

Each frame is serialised to SVG with html-to-image (fonts embedded once and subset per unicode range), drawn to a canvas, and streamed into an encoder one frame at a time:

- **MP4 and WebM:** WebCodecs, muxed by [Mediabunny](https://mediabunny.dev) (MPL-2.0). MP4 is a fast-start ISO-BMFF file with `avcC`, never a renamed WebM.
- **GIF:** [gifenc](https://github.com/mattdesl/gifenc) (MIT) in a Web Worker, with a per-frame palette and infinite loop.

Progress is real: the bar counts frames rendered and encoded. You can cancel or retry, and duplicate jobs are blocked.

**Privacy.** Toggles in the studio (hide usernames, profile pictures, message counts, sensitive stats, replace display name) are applied to the story *data* before rendering, so hidden details never exist in any frame. Files are made on your device. Sharing uses the Web Share API with files when the browser supports it, and downloads otherwise. Filenames never contain usernames, e.g. `scrollback-2026-top-creators.mp4`.

**Browser support.**

- **Chrome and Edge (desktop and Android):** MP4, WebM, GIF and PNG.
- **Safari 16.4+:** MP4 and GIF where WebCodecs H.264 encoding is available. Otherwise GIF and PNG.
- **Firefox:** WebM and GIF. Firefox's WebCodecs H.264 encoding is platform-dependent, and the MP4 option is only enabled when `canEncodeVideo` confirms it.
- **Without WebCodecs:** GIF and PNG.

**Aspect ratios.** 4:5 and 1:1 are designed poster layouts. The full story is framed with its title, branding and a colour variation, never stretched or cropped. Exports are silent.

**Speed.** A frame takes about 120–200 ms on a mid-range laptop, so an 8 s Standard MP4 takes roughly 40–90 s.

## Instagram brand assets

`public/brand/instagram/` holds the official glyph from Meta's Instagram brand resources: black and white SVGs, unmodified, and a gradient PNG downscaled to 512 px. See `SOURCE.md` there. `InstagramLogo` (`src/components/graphics/instagram-logo.tsx`) renders them, and is used only where Instagram itself is referred to: the import guide, the Accounts Center link, profile links and the data-source badges. It never replaces the Scrollback wordmark and is never recoloured, distorted or animated. Scrollback isn't affiliated with or endorsed by Instagram or Meta, and the import guide's phone screens are labelled as illustrations.

---

## Known limitations

- Instagram's export schema changes without notice. Unknown files are skipped and reported, not guessed.
- Viewing history usually covers only a few recent days, so reel and video totals are partial, and projections are labelled as estimates.
- Very large exports (several GB) depend on device memory. The worker reports out-of-memory failures with recovery advice.
- Follower lists are a snapshot from export time, not a history.
- Instagram exports contain no one's profile photo except your own. Other people's photos come only from the opt-in professional-account lookup or from photos you add. Everyone else gets a generated avatar.
- The avatar route's rate limiter and cache are per server instance (in memory). For multi-region deployments, use a shared store if you need strict global limits.
- Text-based metrics (words, emoji) depend on the language. Stopword filtering is English-centric.
- Animated exports render in the browser and take time (see *Sharing*). Very low-memory phones may need Standard quality or GIF.
- MP4 availability depends on the browser's WebCodecs H.264 encoder. When it's missing, the studio offers WebM (which Instagram may not accept) and GIF.
- Exports are silent. Scrollback's interface sounds aren't part of the story art.
