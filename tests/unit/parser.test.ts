import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import { extractEmojis, fixMojibake, normalizeTimestamp, tokenize, isSystemText, usernameFromHref, isReelUrl } from "@/lib/parser/text";
import { classify, extractLikes, extractRelations, extractThread, extractViews, extractSaved, extractPublished } from "@/lib/parser/adapters";
import { processFiles, resolveOwner } from "@/lib/parser/pipeline";
import { ArchiveError, LIMITS, safePath, scanZip } from "@/lib/parser/zip";

const meta = (s: string) => Array.from(new TextEncoder().encode(s), (b) => String.fromCharCode(b)).join("");
const zip = (files: Record<string, unknown>) =>
  zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(typeof v === "string" ? v : JSON.stringify(v))])));

describe("text helpers", () => {
  it("repairs Meta mojibake and leaves normal text alone", () => {
    expect(fixMojibake(meta("I'm crying 😭"))).toBe("I'm crying 😭");
    expect(fixMojibake(meta("café ✨"))).toBe("café ✨");
    expect(fixMojibake("plain ascii")).toBe("plain ascii");
    expect(fixMojibake("already 😭 fine")).toBe("already 😭 fine");
    expect(fixMojibake("Ã")).toBe("Ã"); // invalid UTF-8 sequence stays as-is
  });

  it("normalises seconds, milliseconds and ISO timestamps", () => {
    expect(normalizeTimestamp(1767225600)).toBe(1767225600000);
    expect(normalizeTimestamp(1767225600123)).toBe(1767225600123);
    expect(normalizeTimestamp("1767225600")).toBe(1767225600000);
    expect(normalizeTimestamp("2026-01-01T00:00:00Z")).toBe(Date.UTC(2026, 0, 1));
    expect(normalizeTimestamp(0)).toBeNull();
    expect(normalizeTimestamp(-5)).toBeNull();
    expect(normalizeTimestamp("garbage")).toBeNull();
    expect(normalizeTimestamp(123)).toBeNull(); // 1970 → implausible
  });

  it("extracts emoji grapheme clusters including ZWJ and skin tones", () => {
    expect(extractEmojis("lol 😭😭 ok")).toEqual(["😭", "😭"]);
    expect(extractEmojis("👩‍👩‍👧 family")).toEqual(["👩‍👩‍👧"]);
    expect(extractEmojis("👍🏽")).toEqual(["👍🏽"]);
    expect(extractEmojis("❤️ and ❤")).toEqual(["❤", "❤"]);
    expect(extractEmojis("🇮🇳")).toEqual(["🇮🇳"]);
    expect(extractEmojis("no emoji here 123")).toEqual([]);
  });

  it("tokenises words and drops stopwords", () => {
    const t = tokenize("The pizza was SO good, pizza again tomorrow?");
    expect(t.count).toBe(8);
    expect(t.tokens).toEqual(["pizza", "good", "pizza", "tomorrow"]);
  });

  it("detects automatic system notices", () => {
    expect(isSystemText("Sam sent an attachment.")).toBe(true);
    expect(isSystemText("Liked a message")).toBe(true);
    expect(isSystemText("I sent the attachment to Sam")).toBe(false);
  });

  it("parses usernames and reel URLs", () => {
    expect(usernameFromHref("https://www.instagram.com/some.user")).toBe("some.user");
    expect(usernameFromHref("https://www.instagram.com/_u/some.user")).toBe("some.user");
    expect(usernameFromHref("https://www.instagram.com/p/abc/")).toBeNull();
    expect(isReelUrl("https://www.instagram.com/reel/C1x/")).toBe(true);
    expect(isReelUrl("https://www.instagram.com/p/C1x/")).toBe(false);
  });
});

describe("adapters handle multiple schema generations", () => {
  it("reads classic string_list_data likes", () => {
    const json = { likes_media_likes: [{ title: "creator.one", string_list_data: [{ href: "https://www.instagram.com/p/x/", value: "👍", timestamp: 1767225600 }] }] };
    expect(classify("your_instagram_activity/likes/liked_posts.json", json)).toBe("likes");
    expect(extractLikes(json, "post")).toEqual([{ ts: 1767225600000, creator: "creator.one", kind: "post", href: "https://www.instagram.com/p/x/" }]);
  });

  it("reads 2024+ label_values likes with nested owner dict", () => {
    const json = [
      {
        timestamp: 1767225600,
        media: [],
        label_values: [
          { label: "URL", value: "https://www.instagram.com/p/y/", href: "https://www.instagram.com/p/y/" },
          { title: "Owner", dict: [{ dict: [{ label: "URL", value: "https://www.instagram.com/nested.owner" }, { label: "Name", value: "Nested" }, { label: "Username", value: "nested.owner" }] }] },
        ],
      },
    ];
    expect(classify("likes/liked_posts.json", json)).toBe("likes");
    const r = extractLikes(json, "post");
    expect(r).toHaveLength(1);
    expect(r[0].creator).toBe("nested.owner");
  });

  it("reads saved posts, viewing history and published media", () => {
    expect(extractSaved({ saved_saved_media: [{ title: "maker", string_map_data: { "Saved on": { href: "x", timestamp: 1767225600 } } }] })[0]).toEqual({ ts: 1767225600000, creator: "maker" });
    const views = extractViews({ impressions_history_videos_watched: [{ string_map_data: { Author: { value: "vid.maker" }, Time: { timestamp: 1767225600 } } }] });
    expect(views[0]).toEqual({ ts: 1767225600000, creator: "vid.maker", isReel: false });
    expect(extractPublished([{ media: [{ uri: "a.jpg", creation_timestamp: 1767225600 }, { uri: "b.jpg", creation_timestamp: 1767225600 }] }], "post")).toEqual([{ ts: 1767225600000, kind: "post", mediaCount: 2 }]);
    expect(extractPublished({ ib_stories: [{ uri: "s.jpg", creation_timestamp: 1767225600 }] }, "story")).toHaveLength(1);
  });

  it("reads followers (value) and following (title-only) formats", () => {
    expect(extractRelations([{ title: "", string_list_data: [{ href: "https://www.instagram.com/a.b", value: "a.b", timestamp: 1 }] }])[0].username).toBe("a.b");
    expect(extractRelations({ relationships_following: [{ title: "c.d", string_list_data: [{ href: "https://www.instagram.com/_u/c.d", timestamp: 1767225600 }] }] })[0]).toEqual({ username: "c.d", ts: 1767225600000 });
  });

  it("parses message threads with shares, reactions, attachments and mojibake", () => {
    const thread = {
      participants: [{ name: meta("Zoë") }, { name: "Me" }],
      title: meta("Zoë"),
      thread_path: "inbox/zoe_123",
      messages: [
        { sender_name: "Me", timestamp_ms: 1767225601000, content: meta("so true 😭😭"), reactions: [{ reaction: meta("❤️"), actor: meta("Zoë") }] },
        { sender_name: meta("Zoë"), timestamp_ms: 1767225600000, share: { link: "https://www.instagram.com/reel/abc/", original_content_owner: "funny.page" }, content: meta("Zoë sent an attachment.") },
        { sender_name: "Me", timestamp_ms: 1767225602000, audio_files: [{ uri: "a.m4a" }], photos: [{ uri: "p.jpg" }] },
        { sender_name: "", timestamp_ms: 1767225603000, content: "broken" },
      ],
    };
    expect(classify("your_instagram_activity/messages/inbox/zoe_123/message_1.json", thread)).toBe("messages");
    const c = extractThread(thread, "messages/inbox/zoe_123/message_1.json")!;
    expect(c.id).toBe("zoe_123");
    expect(c.participants).toEqual(["Zoë", "Me"]);
    expect(c.messages).toHaveLength(3);
    const [first, second, third] = c.messages;
    expect(first.emojis).toEqual(["😭", "😭"]);
    expect(first.reactions).toEqual([{ emoji: "❤", actor: "Zoë" }]);
    expect(second.isReelShare).toBe(true);
    expect(second.wordCount).toBe(0); // system notice not counted as typed words
    expect(second.shareOwner).toBe("funny.page");
    expect(third.audio).toBe(1);
    expect(third.photos).toBe(1);
  });

  it("ignores message requests", () => {
    expect(classify("messages/message_requests/x_1/message_1.json", { participants: [], messages: [] })).toBe("unknown");
  });
});

describe("owner resolution", () => {
  const conv = (id: string, participants: string[]) => ({ id, title: id, participants, isGroup: participants.length > 2, messages: [] });
  it("uses the personal-information name when it matches", () => {
    expect(resolveOwner([conv("a", ["A", "Me"])], { username: "me", name: "Me" }).messageName).toBe("Me");
  });
  it("infers the participant present in every thread", () => {
    expect(resolveOwner([conv("a", ["A", "Me"]), conv("b", ["B", "Me"]), conv("c", ["C", "Me", "D"])], null).messageName).toBe("Me");
  });
  it("flags ambiguity with a single thread", () => {
    const o = resolveOwner([conv("a", ["A", "Me"])], null);
    expect(o.ambiguous).toBe(true);
    expect(o.candidates.sort()).toEqual(["A", "Me"]);
  });
});

describe("zip safety and pipeline errors", () => {
  it("rejects unsafe paths", () => {
    expect(safePath("../etc/passwd")).toBeNull();
    expect(safePath("/abs/path.json")).toBeNull();
    expect(safePath("C:/x.json")).toBeNull();
    expect(safePath("a/./b//c.json")).toBe("a/b/c.json");
  });

  it("rejects files that are not ZIPs", () => {
    expect(() => scanZip(strToU8("hello world"))).toThrowError(ArchiveError);
    try {
      processFiles([{ name: "photo.png", bytes: strToU8("not a zip") }], "upload");
    } catch (e) {
      expect((e as ArchiveError).code).toBe("NOT_ZIP");
    }
  });

  it("detects corrupted archives", () => {
    const good = zip({ "likes/liked_posts.json": { likes_media_likes: [] } });
    const broken = good.slice(0, Math.floor(good.length / 2));
    expect(() => processFiles([{ name: "x.zip", bytes: broken }], "upload")).toThrowError(ArchiveError);
  });

  it("explains HTML-format exports", () => {
    const bytes = zip({ "your_instagram_activity/likes/liked_posts.html": "<html></html>", "index.html": "<html></html>" });
    expect(() => processFiles([{ name: "insta.zip", bytes }], "upload")).toThrowError(expect.objectContaining({ code: "HTML_EXPORT" }));
  });

  it("rejects unrelated ZIPs", () => {
    const bytes = zip({ "package.json": { name: "x" }, "src/data.json": { a: 1 } });
    expect(() => processFiles([{ name: "random.zip", bytes }], "upload")).toThrowError(expect.objectContaining({ code: "UNRECOGNIZED" }));
  });

  it("skips malformed JSON with a warning but keeps the rest", () => {
    const bytes = zip({
      "likes/liked_posts.json": { likes_media_likes: [{ title: "x", string_list_data: [{ timestamp: 1767225600 }] }] },
      "comments/post_comments_1.json": "{ not json",
    });
    const a = processFiles([{ name: "x.zip", bytes }], "upload");
    expect(a.likes).toHaveLength(1);
    expect(a.warnings.some((w) => w.includes("malformed"))).toBe(true);
  });

  it("guards against zip bombs", () => {
    const saved = { ...LIMITS };
    LIMITS.maxJsonFileBytes = 1024 * 1024; // scale limits down so the test stays fast
    LIMITS.maxTotalJsonBytes = 2 * 1024 * 1024;
    try {
      const bytes = zipSync({ "likes/liked_posts.json": new Uint8Array(8 * 1024 * 1024).fill(48) }, { level: 9 });
      expect(bytes.length).toBeLessThan(100_000);
      expect(() => processFiles([{ name: "bomb.zip", bytes }], "upload")).toThrowError(expect.objectContaining({ code: expect.stringMatching(/ZIP_BOMB|TOO_LARGE/) }));
    } finally {
      Object.assign(LIMITS, saved);
    }
  });

  it("merges multi-part exports, nested folders and multiple message files with de-duplication", () => {
    const msg = (ts: number, sender: string, content: string) => ({ sender_name: sender, timestamp_ms: ts, content });
    const base = { participants: [{ name: "Friend" }, { name: "Me" }], title: "Friend", thread_path: "inbox/friend_1" };
    const like = { likes_media_likes: [{ title: "x", string_list_data: [{ href: "h", timestamp: 1767225600 }] }] };
    const part1 = zip({
      "instagram-me-2026/your_instagram_activity/messages/inbox/friend_1/message_1.json": { ...base, messages: [msg(1767225603000, "Me", "c"), msg(1767225602000, "Friend", "b")] },
      "instagram-me-2026/your_instagram_activity/likes/liked_posts.json": like,
      "instagram-me-2026/personal_information/personal_information/personal_information.json": { profile_user: [{ string_map_data: { Username: { value: "me.me" }, Name: { value: "Me" } } }] },
    });
    const part2 = zip({
      "instagram-me-2026/your_instagram_activity/messages/inbox/friend_1/message_2.json": { ...base, messages: [msg(1767225601000, "Me", "a"), msg(1767225602000, "Friend", "b")] },
      "instagram-me-2026/your_instagram_activity/likes/liked_posts.json": like,
    });
    const a = processFiles([{ name: "p1.zip", bytes: part1 }, { name: "p2.zip", bytes: part2 }], "upload");
    expect(a.conversations).toHaveLength(1);
    expect(a.conversations[0].messages.map((m) => m.ts)).toEqual([1767225601000, 1767225602000, 1767225603000]);
    expect(a.likes).toHaveLength(1);
    expect(a.owner).toMatchObject({ username: "me.me", messageName: "Me" });
  });

  it("accepts loose JSON files", () => {
    const a = processFiles([{ name: "liked_posts.json", bytes: strToU8(JSON.stringify({ likes_media_likes: [{ title: "x", string_list_data: [{ timestamp: 1767225600 }] }] })) }], "upload");
    expect(a.likes).toHaveLength(1);
    expect(a.present.likes).toBe(true);
  });

  it("reports progress events in order", () => {
    const stages: string[] = [];
    processFiles([{ name: "x.zip", bytes: zip({ "likes/liked_posts.json": { likes_media_likes: [] } }) }], "upload", (e) => stages.push(e.stage));
    expect(stages[0]).toBe("unpack");
    expect(stages.at(-1)).toBe("ready");
  });
});
