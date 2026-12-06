/**
 * Real end-to-end check of profile photo lookup through Scrollback's own
 * /api/avatar route (the same path the app uses). Needs the dev server running
 * with META_GRAPH_TOKEN and META_IG_USER_ID in .env.local.
 *
 *   npx tsx scripts/check-avatars.mts [username ...]
 *
 * Saves each returned photo to test-results/avatars/ so you can compare it with
 * the account on instagram.com. Prints no tokens. Sends usernames only.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const BASE = process.env.CHECK_BASE_URL ?? "http://localhost:3000";
const OUT = path.join("test-results", "avatars");

// Defaults: well-known professional accounts, a repeat, an account that should
// not exist, and an invalid username. Pass your own as arguments.
const args = process.argv.slice(2);
const names = args.length ? args : ["natgeo", "nasa", "nike", "spotify", "instagram", "natgeo", "zz_no_such_account_8841x", "not a username!"];

async function post(usernames: string[]) {
  const res = await fetch(`${BASE}/api/avatar`, {
    method: "POST",
    headers: { "content-type": "application/json", "sec-fetch-site": "same-origin" },
    body: JSON.stringify({ usernames }),
  });
  const body = (await res.json().catch(() => ({}))) as { error?: string; results?: { username: string; name: string | null; image: string | null }[] };
  return { status: res.status, body };
}

mkdirSync(OUT, { recursive: true });
const seen = new Set<string>();
let found = 0;
for (const raw of names) {
  const u = raw.trim().toLowerCase();
  const repeat = seen.has(u);
  seen.add(u);
  const t = Date.now();
  const { status, body } = await post([u]);
  const ms = Date.now() - t;
  if (body.error) {
    console.log(`@${u.padEnd(26)} HTTP ${status}  ${body.error}${body.error === "not_configured" ? "  ← add META_GRAPH_TOKEN / META_IG_USER_ID to .env.local and restart" : ""}`);
    if (body.error === "not_configured") process.exit(1);
    continue;
  }
  const r = body.results?.[0];
  if (r?.image) {
    found++;
    const m = /^data:(image\/[a-z]+);base64,(.+)$/.exec(r.image);
    const ext = m?.[1].split("/")[1] ?? "bin";
    const file = path.join(OUT, `${u}.${ext}`);
    if (m) writeFileSync(file, Buffer.from(m[2], "base64"));
    console.log(`@${u.padEnd(26)} FOUND  ${r.name ?? ""}  ${m?.[1]} ${m ? Math.round((m[2].length * 0.75) / 1024) : "?"} KB  ${ms} ms${repeat ? " (repeat: served from cache)" : ""}  → ${file}`);
  } else {
    console.log(`@${u.padEnd(26)} no photo (personal, private, deleted or unknown account)  ${ms} ms`);
  }
}
console.log(`\n${found} photo(s) resolved. Compare the saved images with each profile on instagram.com.`);
