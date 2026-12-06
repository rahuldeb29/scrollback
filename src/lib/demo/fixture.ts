/**
 * Demo fixture: a deterministic, entirely fictional Instagram export written
 * in the same JSON layouts Instagram uses (including its mojibake text
 * encoding). Demo mode zips these files and runs them through the exact same
 * pipeline and analytics as a real import. No real people are represented.
 */

export const DEMO_YEAR = 2026;
export const DEMO_OWNER = { username: "demo.scroller", name: "Ava Demo" };

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Encode text the way Meta does: UTF-8 bytes stored as Latin-1 code points. */
function meta(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let out = "";
  for (const b of bytes) out += String.fromCharCode(b);
  return out;
}

const CREATORS = [
  "sunset.chaser", "pixel.pasta", "memes.daily.ok", "neon.dreams.club", "chai.and.code", "tiny.kitchen.tales", "the.lazy.cartographer",
  "ok.boomerang", "midnight.snacks.co", "plant.parent.hq", "vintage.velvet", "goal.or.nothing", "dance.floor.diaries", "fluffy.dog.memes",
  "street.food.saga", "bookstack.babe", "orbit.photography", "lofi.and.chill", "the.doodle.desk", "cat.content.only", "travel.tumbleweed",
  "fit.not.fancy", "comedy.cupboard", "retro.arcade.room", "soft.serve.studio", "wild.coast.surf", "studio.ghost.light", "minimal.mornings",
  "bollywood.beats.fan", "hot.take.hotel", "sneaker.shrine", "matcha.moments", "galaxy.brain.facts", "thrift.flip.queen", "rainy.day.records",
  "skate.or.snooze", "candle.chemistry", "spicy.noodle.squad", "quiet.forest.walks", "late.night.lectures",
];

const FRIENDS = [
  "Sam Rivera", "Noor Haddad", "Leo Fischer", "Mira Okafor", "Kai Nakamura", "Zoe Laurent", "Arjun Menon", "Ines Duarte", "Theo Brooks",
  "Lina Park", "Omar Siddiq", "Priya Nair", "Felix Grant", "Hana Sato", "Diego Romero", "Ella Novak", "Rohan Das", "Maya Cohen", "Jonas Berg",
  "Tara Quinn", "Yusuf Kaya", "Bea Santos", "Ivan Petrov", "Nia Mensah", "Oscar Lind", "Rhea Kapoor", "Luca Bianchi", "Sana Mirza",
];
const GROUPS = [
  { title: "chaos crew 🔥", members: ["Sam Rivera", "Noor Haddad", "Leo Fischer", "Mira Okafor"] },
  { title: "Flatmates 🏠", members: ["Kai Nakamura", "Zoe Laurent"] },
  { title: "Book club (we don't read)", members: ["Ines Duarte", "Theo Brooks", "Lina Park", "Priya Nair"] },
  { title: "Goa trip ✈️🌴", members: ["Arjun Menon", "Rohan Das", "Rhea Kapoor", "Sam Rivera"] },
  { title: "Office memes", members: ["Felix Grant", "Hana Sato", "Diego Romero"] },
];

const LINES = [
  "omg did you see this", "I can't stop laughing", "this is literally us", "okay but why is this so accurate", "send help 😭",
  "wait what time are we meeting", "on my way", "five more minutes I promise", "bro 😂😂", "this reel is so cursed",
  "dinner tonight?", "yesss let's go", "no because same", "I'm crying 😭😭", "the way I screamed", "be honest", "it's giving main character",
  "lmaooo", "who sent this to the group 💀", "noted ✨", "sleep is for the weak", "brb charging my phone", "that's actually genius",
  "I need this in my life", "remind me tomorrow", "ok goodnight for real this time", "why are we still awake", "coffee first ☕",
  "happy birthday!! 🎉🎂", "proud of you ❤️", "this song is stuck in my head", "can we talk about the ending though", "plot twist",
  "absolutely not", "absolutely yes", "the vibes are immaculate", "I'm outside", "running late sorry 🙈", "look at this dog 🐶",
  "this is the funniest thing I've seen all week", "tag yourself I'm the confused one", "we need a trip", "I'm so tired lol",
];
const EMOJI_POOL = ["😭", "😭", "😭", "😂", "😂", "💀", "❤️", "✨", "🔥", "🥲", "🙈", "👀"];
const REACTIONS = ["❤", "😂", "😭", "😮", "👍", "🔥"];

export function generateDemoFiles(seed = 2026): Record<string, string> {
  const rnd = mulberry32(seed);
  const pick = <T,>(arr: readonly T[]) => arr[Math.floor(rnd() * arr.length)];
  const int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
  const zipf = <T,>(arr: readonly T[], s = 1.05) => {
    const weights = arr.map((_, i) => 1 / Math.pow(i + 1, s));
    const total = weights.reduce((x, y) => x + y, 0);
    let r = rnd() * total;
    for (let i = 0; i < arr.length; i++) {
      r -= weights[i];
      if (r <= 0) return arr[i];
    }
    return arr[arr.length - 1];
  };
  // Hour weights: evenings and late nights dominate, peak at 2 AM.
  const HOUR_W = [9, 11, 13, 8, 4, 1, 1, 2, 3, 3, 3, 4, 5, 5, 4, 4, 5, 6, 7, 8, 9, 10, 11, 11];
  const HOUR_T = HOUR_W.reduce((a, b) => a + b, 0);
  const hour = () => {
    let r = rnd() * HOUR_T;
    for (let h = 0; h < 24; h++) {
      r -= HOUR_W[h];
      if (r <= 0) return h;
    }
    return 23;
  };
  // Month weights: October is the big month.
  const MONTH_W = [7, 6, 7, 8, 8, 9, 10, 9, 9, 17, 9, 0];
  const MONTH_T = MONTH_W.reduce((a, b) => a + b, 0);
  const DIM = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const skipDays = new Set<string>();
  for (let i = 0; i < 7; i++) skipDays.add(`${int(0, 8)}-${int(1, 27)}`); // a handful of offline days
  const tsInYear = (): number => {
    for (;;) {
      let r = rnd() * MONTH_T;
      let m = 0;
      for (; m < 12; m++) {
        r -= MONTH_W[m];
        if (r <= 0) break;
      }
      m = Math.min(m, 10);
      const d = int(1, DIM[m]);
      if (skipDays.has(`${m}-${d}`)) continue;
      const h = hour();
      return new Date(DEMO_YEAR, m, d, h, int(0, 59), int(0, 59)).getTime();
    }
  };
  const sec = (ms: number) => Math.floor(ms / 1000);
  const files: Record<string, string> = {};
  const put = (path: string, data: unknown) => (files[path] = JSON.stringify(data));

  // Personal information
  put("personal_information/personal_information/personal_information.json", {
    profile_user: [{ media_map_data: {}, string_map_data: { Username: { href: "", value: DEMO_OWNER.username, timestamp: 0 }, Name: { href: "", value: meta(DEMO_OWNER.name), timestamp: 0 } } }],
  });

  // Likes (classic string_list_data layout)
  const likes = [];
  for (let i = 0; i < 16_820; i++) {
    const c = zipf(CREATORS, 0.9);
    likes.push({ title: c, string_list_data: [{ href: `https://www.instagram.com/p/D${i.toString(36)}x/`, value: meta("👍"), timestamp: sec(tsInYear()) }] });
  }
  put("your_instagram_activity/likes/liked_posts.json", { likes_media_likes: likes });

  const storyLikes = [];
  for (let i = 0; i < 1_609; i++) storyLikes.push({ title: zipf(CREATORS), string_list_data: [{ timestamp: sec(tsInYear()) }] });
  put("your_instagram_activity/story_interactions/story_likes.json", { story_activities_story_likes: storyLikes });

  // Comments (top-level array, string_map_data)
  const comments = [];
  for (let i = 0; i < 604; i++) {
    comments.push({ media_list_data: [], string_map_data: { Comment: { value: meta(pick(["so good 🔥", "need this", "😂😂", "iconic", "obsessed"])) }, "Media Owner": { value: zipf(CREATORS) }, Time: { timestamp: sec(tsInYear()) } } });
  }
  put("your_instagram_activity/comments/post_comments_1.json", comments);
  const reelComments = [];
  for (let i = 0; i < 38; i++) reelComments.push({ string_map_data: { Comment: { value: "lol" }, "Media Owner": { value: zipf(CREATORS) }, Time: { timestamp: sec(tsInYear()) } } });
  put("your_instagram_activity/comments/reels_comments.json", { comments_reels_comments: reelComments });

  // Saved
  const saved = [];
  for (let i = 0; i < 1_208; i++) saved.push({ title: zipf(CREATORS, 0.8), string_map_data: { "Saved on": { href: `https://www.instagram.com/p/S${i.toString(36)}/`, timestamp: sec(tsInYear()) } } });
  put("your_instagram_activity/saved/saved_posts.json", { saved_saved_media: saved });
  const collections = ["Recipes I'll never cook", "Outfits", "Travel someday", "Gym (aspirational)", "Funny", "Home ideas", "Tattoo ideas"].map((name) => ({
    title: "Collection",
    string_map_data: { Name: { value: meta(name) }, "Creation Time": { timestamp: sec(tsInYear()) } },
  }));
  put("your_instagram_activity/saved/saved_collections.json", { saved_saved_collections: collections });

  // Viewing history: Instagram only includes a short recent window — 14 days here.
  const watched = [];
  for (let day = 17; day <= 30; day++) {
    for (let i = 0; i < 150; i++) {
      const t = new Date(DEMO_YEAR, 10, day, hour(), int(0, 59), int(0, 59)).getTime();
      watched.push({ string_map_data: { Author: { value: zipf(CREATORS, 1.1) }, Time: { timestamp: sec(t) } } });
    }
  }
  put("ads_information/ads_and_topics/videos_watched.json", { impressions_history_videos_watched: watched });
  const seen = [];
  for (let i = 0; i < 640; i++) seen.push({ string_map_data: { Author: { value: zipf(CREATORS) }, Time: { timestamp: sec(new Date(DEMO_YEAR, 10, int(17, 30), hour(), int(0, 59)).getTime()) } } });
  put("ads_information/ads_and_topics/posts_viewed.json", { impressions_history_posts_seen: seen });

  // Followers & following: 1,284 followers, 783 following, 612 mutuals
  const handle = (i: number) => `friend.of.demo_${i.toString(36)}`;
  const followers = [];
  for (let i = 0; i < 1_284; i++) {
    const t = i < 1_100 ? new Date(2019 + (i % 7), i % 12, (i % 27) + 1).getTime() : tsInYear();
    followers.push({ title: "", media_list_data: [], string_list_data: [{ href: `https://www.instagram.com/${handle(i)}`, value: handle(i), timestamp: sec(t) }] });
  }
  put("connections/followers_and_following/followers_1.json", followers);
  const following = [];
  for (let i = 0; i < 612; i++) following.push({ title: handle(i), string_list_data: [{ href: `https://www.instagram.com/_u/${handle(i)}`, timestamp: sec(new Date(2020 + (i % 7), i % 12, 3).getTime()) }] });
  for (let i = 0; i < 171; i++) following.push({ title: CREATORS[i % CREATORS.length] + (i >= CREATORS.length ? `_${i}` : ""), string_list_data: [{ href: "", timestamp: sec(i < 60 ? tsInYear() : new Date(2022, i % 12, 9).getTime()) }] });
  put("connections/followers_and_following/following.json", { relationships_following: following });

  // Published content
  const posts = [];
  for (let i = 0; i < 142; i++) {
    const t = sec(tsInYear());
    const n = rnd() < 0.3 ? int(2, 6) : 1;
    posts.push({ media: Array.from({ length: n }, (_, k) => ({ uri: `media/posts/202601/p${i}_${k}.jpg`, creation_timestamp: t, title: k === 0 ? meta("weekend dump ✨") : "" })) });
  }
  put("your_instagram_activity/content/posts_1.json", posts);
  const stories = [];
  for (let i = 0; i < 876; i++) stories.push({ uri: `media/stories/s${i}.jpg`, creation_timestamp: sec(tsInYear()), title: "" });
  put("your_instagram_activity/content/stories.json", { ib_stories: stories });
  const reels = [];
  for (let i = 0; i < 39; i++) reels.push({ media: [{ uri: `media/reels/r${i}.mp4`, creation_timestamp: sec(tsInYear()), title: "" }] });
  put("your_instagram_activity/content/reels.json", { ig_reels_media: reels });

  // Searches & story interactions
  const searches = [];
  for (let i = 0; i < 420; i++) searches.push({ string_map_data: { Search: { value: zipf(CREATORS) }, Time: { timestamp: sec(tsInYear()) } } });
  put("logged_information/recent_searches/account_searches.json", { searches_user: searches });
  const polls = [];
  for (let i = 0; i < 96; i++) polls.push({ title: zipf(CREATORS), string_list_data: [{ value: "yes", timestamp: sec(tsInYear()) }] });
  put("your_instagram_activity/story_interactions/polls.json", { story_activities_polls: polls });

  // Messages
  const me = DEMO_OWNER.name;
  const writeThread = (folder: string, title: string, participants: string[], count: number, opts: { ownerShare: number; reelRate: number; split?: boolean }) => {
    const msgs: Record<string, unknown>[] = [];
    const others = participants.filter((p) => p !== me);
    for (let i = 0; i < count; i++) {
      const fromMe = rnd() < opts.ownerShare;
      const sender = fromMe ? me : pick(others);
      const ts = tsInYear() + int(0, 999);
      const r = rnd();
      const msg: Record<string, unknown> = { sender_name: meta(sender), timestamp_ms: ts, is_geoblocked_for_viewer: false };
      if (r < opts.reelRate) {
        msg.share = { link: `https://www.instagram.com/reel/C${int(1e6, 9e6).toString(36)}/`, original_content_owner: zipf(CREATORS) };
        msg.content = `${fromMe ? "You" : sender} sent an attachment.`;
      } else if (r < opts.reelRate + 0.03) {
        msg.photos = [{ uri: "photos/x.jpg", creation_timestamp: sec(ts) }];
      } else if (r < opts.reelRate + 0.045) {
        msg.audio_files = [{ uri: "audio/x.m4a", creation_timestamp: sec(ts) }];
      } else if (r < opts.reelRate + 0.05) {
        msg.videos = [{ uri: "videos/x.mp4", creation_timestamp: sec(ts) }];
      } else {
        let text = pick(LINES);
        if (rnd() < 0.42) text += " " + pick(EMOJI_POOL);
        if (rnd() < 0.12) text += pick(EMOJI_POOL);
        msg.content = meta(text);
      }
      if (rnd() < 0.09) msg.reactions = [{ reaction: meta(pick(REACTIONS)), actor: meta(fromMe ? pick(others) : me) }];
      msgs.push(msg);
    }
    msgs.sort((a, b) => (b.timestamp_ms as number) - (a.timestamp_ms as number)); // Instagram stores newest first
    const base = { participants: participants.map((n) => ({ name: meta(n) })), title: meta(title), is_still_participant: true, thread_path: `inbox/${folder}`, magic_words: [] };
    if (opts.split) {
      const half = Math.ceil(msgs.length / 2);
      put(`your_instagram_activity/messages/inbox/${folder}/message_1.json`, { ...base, messages: msgs.slice(0, half) });
      put(`your_instagram_activity/messages/inbox/${folder}/message_2.json`, { ...base, messages: msgs.slice(half) });
    } else put(`your_instagram_activity/messages/inbox/${folder}/message_1.json`, { ...base, messages: msgs });
  };
  const slug = (s: string, i: number) => `${s.toLowerCase().replace(/[^a-z]+/g, "")}_${(1_000_000 + i * 7919).toString()}`;
  // The bestie thread: the big one.
  writeThread(slug(FRIENDS[0], 0), FRIENDS[0], [FRIENDS[0], me], 14_200, { ownerShare: 0.52, reelRate: 0.17, split: true });
  FRIENDS.slice(1).forEach((f, i) => {
    const count = Math.max(12, Math.round(5200 / Math.pow(i + 1.4, 1.15)));
    writeThread(slug(f, i + 1), f, [f, me], count, { ownerShare: 0.5, reelRate: 0.2 });
  });
  GROUPS.forEach((g, i) => writeThread(slug("group", 100 + i), g.title, [...g.members, me], Math.round(2600 / (i + 1)), { ownerShare: 0.28, reelRate: 0.14 }));

  return files;
}
