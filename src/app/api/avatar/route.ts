/**
 * Narrow, opt-in avatar proxy.
 *
 * GET  → { configured } so the client knows whether lookups are possible.
 * POST → { usernames: string[] } (max 5 valid Instagram usernames) →
 *        { results: [{ username, name, image (data URL) | null }] }
 *
 * The only input is a list of usernames. No message content, counts or archive
 * data is ever accepted. Images are fetched only from the provider's allowlisted
 * CDN hosts, size- and type-checked, and returned inline so the browser never
 * loads third-party URLs. Nothing is logged.
 */
import { NextResponse, type NextRequest } from "next/server";
import { allowedImageUrl, configuredProviders, fetchImage, RateLimited } from "@/lib/avatars/server";
import { isValidUsername } from "@/lib/avatars/username";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };
const MAX_BODY = 2048;
const MAX_PER_REQUEST = 5;

// Per-IP sliding window + a global ceiling (per server instance).
const WINDOW_MS = 10 * 60_000;
const PER_IP = 60;
const GLOBAL_PER_HOUR = 800;
const hits = new Map<string, number[]>();
let globalHits: number[] = [];

function allow(ip: string, n: number): boolean {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  globalHits = globalHits.filter((t) => now - t < 3_600_000);
  if (list.length + n > PER_IP || globalHits.length + n > GLOBAL_PER_HOUR) {
    hits.set(ip, list);
    return false;
  }
  for (let i = 0; i < n; i++) {
    list.push(now);
    globalHits.push(now);
  }
  hits.set(ip, list);
  if (hits.size > 5000) hits.delete(hits.keys().next().value as string);
  return true;
}

// Small result cache so repeat views don't hit the provider again.
const CACHE_TTL = 6 * 3_600_000;
const cache = new Map<string, { at: number; value: { username: string; name: string | null; image: string | null } }>();

export function GET() {
  return NextResponse.json({ configured: configuredProviders().length > 0 }, { headers: NO_STORE });
}

export async function POST(req: NextRequest) {
  const providers = configuredProviders();
  if (!providers.length) return NextResponse.json({ error: "not_configured" }, { status: 501, headers: NO_STORE });
  if (req.headers.get("sec-fetch-site") === "cross-site") return NextResponse.json({ error: "forbidden" }, { status: 403, headers: NO_STORE });

  const raw = await req.text();
  if (raw.length > MAX_BODY) return NextResponse.json({ error: "too_large" }, { status: 413, headers: NO_STORE });
  let usernames: string[];
  try {
    const body = JSON.parse(raw) as { usernames?: unknown };
    if (!Array.isArray(body.usernames)) throw new Error();
    usernames = [...new Set(body.usernames.filter((u): u is string => typeof u === "string").map((u) => u.trim().toLowerCase()))];
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400, headers: NO_STORE });
  }
  if (usernames.length === 0 || usernames.length > MAX_PER_REQUEST || !usernames.every(isValidUsername)) {
    return NextResponse.json({ error: "bad_request" }, { status: 400, headers: NO_STORE });
  }

  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "local";
  const uncached = usernames.filter((u) => !(cache.get(u) && Date.now() - cache.get(u)!.at < CACHE_TTL));
  if (!allow(ip, uncached.length)) return NextResponse.json({ error: "rate_limited" }, { status: 429, headers: { ...NO_STORE, "Retry-After": "600" } });

  const results = [];
  for (const username of usernames) {
    const hit = cache.get(username);
    if (hit && Date.now() - hit.at < CACHE_TTL) {
      results.push(hit.value);
      continue;
    }
    let value: { username: string; name: string | null; image: string | null } = { username, name: null, image: null };
    let transient = false;
    // Try each configured, authorised provider in order until one has a usable photo.
    for (const provider of providers) {
      try {
        const found = await provider.lookup(username);
        if (!found) continue;
        const url = found.pictureUrl ? allowedImageUrl(found.pictureUrl, provider.imageHosts) : null;
        const image = url ? await fetchImage(url).catch(() => null) : null;
        value = { username, name: found.name ?? value.name, image };
        if (image) break;
      } catch (err) {
        if (err instanceof RateLimited) {
          if (provider === providers[providers.length - 1]) return NextResponse.json({ error: "rate_limited", results }, { status: 429, headers: NO_STORE });
          continue;
        }
        transient = true; // network error / timeout: try the next provider, don't cache
      }
    }
    if (transient && !value.image) {
      results.push(value);
      continue;
    }
    cache.set(username, { at: Date.now(), value });
    if (cache.size > 2000) cache.delete(cache.keys().next().value as string);
    results.push(value);
  }
  return NextResponse.json({ results }, { headers: NO_STORE });
}
