import { strToU8, zipSync } from "fflate";
import { writeFileSync } from "node:fs";
import { generateDemoFiles } from "../src/lib/demo/fixture.ts";
const files = generateDemoFiles(7);
writeFileSync("tests/fixtures/sample-export.zip", zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [`instagram-sample-2026-12-01/${k}`, strToU8(v)])), { level: 6 }));
writeFileSync("tests/fixtures/html-export.zip", zipSync({ "index.html": strToU8("<html></html>"), "your_instagram_activity/likes/liked_posts.html": strToU8("<html></html>") }));
writeFileSync("tests/fixtures/not-instagram.zip", zipSync({ "package.json": strToU8('{"name":"x"}') }));
console.log("ok");
