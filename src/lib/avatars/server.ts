/**
 * Server-side avatar providers. Only providers with real, documented access are
 * implemented. Each provider receives a validated username and nothing else.
 *
 * meta-business-discovery: Instagram Graph API "Business Discovery". Returns public
 * metadata for Instagram *professional* (business/creator) accounts only. Personal
 * accounts, private accounts and age-gated accounts return nothing. Requires an
 * access token for an Instagram professional account you control.
 *
 * To add a licensed metadata provider, implement `AvatarProvider` and add it to
 * PROVIDERS. Keep its image hosts in an explicit allowlist.
 */
import { isValidUsername } from "./username";

export interface ProviderResult {
  username: string;
  name: string | null;
  pictureUrl: string | null;
}

export interface AvatarProvider {
  id: string;
  isConfigured(): boolean;
  lookup(username: string): Promise<ProviderResult | null>;
  /** Hosts profile images may be downloaded from (suffix match, https only). */
  imageHosts: string[];
}

const GRAPH_VERSION = /^v\d{1,3}\.\d$/.test(process.env.META_GRAPH_VERSION ?? "") ? process.env.META_GRAPH_VERSION! : "v25.0";

const metaBusinessDiscovery: AvatarProvider = {
  id: "meta-business-discovery",
  imageHosts: [".cdninstagram.com", ".fbcdn.net"],
  isConfigured: () => !!process.env.META_GRAPH_TOKEN && /^\d{5,25}$/.test(process.env.META_IG_USER_ID ?? ""),
  async lookup(username) {
    if (!isValidUsername(username)) return null;
    const fields = `business_discovery.username(${username}){username,name,profile_picture_url}`;
    const url = `https://graph.facebook.com/${GRAPH_VERSION}/${process.env.META_IG_USER_ID}?fields=${encodeURIComponent(fields)}`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${process.env.META_GRAPH_TOKEN}` },
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });
    if (res.status === 429) throw new RateLimited();
    if (!res.ok) return null; // not found, not professional, or other Graph error
    const text = await readLimited(res, 64 * 1024);
    const json = JSON.parse(new TextDecoder().decode(text)) as { business_discovery?: { username?: string; name?: string; profile_picture_url?: string } };
    const bd = json.business_discovery;
    if (!bd || typeof bd.username !== "string" || bd.username.toLowerCase() !== username) return null;
    return { username, name: typeof bd.name === "string" ? bd.name.slice(0, 80) : null, pictureUrl: typeof bd.profile_picture_url === "string" ? bd.profile_picture_url : null };
  },
};

export const PROVIDERS: AvatarProvider[] = [metaBusinessDiscovery];
export const activeProvider = () => PROVIDERS.find((p) => p.isConfigured()) ?? null;
/** Every configured provider, in priority order. The route tries the next one when a provider has no photo. */
export const configuredProviders = () => PROVIDERS.filter((p) => p.isConfigured());

export class RateLimited extends Error {}

/** Read a response body, refusing anything larger than `max` bytes. */
export async function readLimited(res: Response, max: number): Promise<Uint8Array> {
  const declared = Number(res.headers.get("content-length") ?? 0);
  if (declared > max) throw new Error("too-large");
  const reader = res.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) {
      await reader.cancel();
      throw new Error("too-large");
    }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let o = 0;
  for (const c of chunks) {
    out.set(c, o);
    o += c.length;
  }
  return out;
}

/** SSRF guard: https only, no credentials or custom ports, host must be on the provider allowlist. */
export function allowedImageUrl(raw: string, hosts: string[]): URL | null {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || u.username || u.password || (u.port && u.port !== "443")) return null;
  const h = u.hostname.toLowerCase();
  return hosts.some((s) => h.endsWith(s) && h.length > s.length) ? u : null;
}

const MAX_IMAGE = 1.5 * 1024 ** 2;

function sniff(b: Uint8Array): string | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return "image/webp";
  return null;
}

/** Download an allowlisted profile image and return it as a data URL. */
export async function fetchImage(url: URL): Promise<string | null> {
  const res = await fetch(url, { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(6000) });
  if (!res.ok) return null;
  const ct = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (!/^image\/(jpeg|png|webp)$/.test(ct)) return null;
  const bytes = await readLimited(res, MAX_IMAGE);
  const real = sniff(bytes);
  if (!real) return null;
  return `data:${real};base64,${Buffer.from(bytes).toString("base64")}`;
}
