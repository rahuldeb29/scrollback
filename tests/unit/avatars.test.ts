import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import { isValidUsername, normalizeUsername, uniqueUsernames } from "@/lib/avatars/username";
import { allowedImageUrl } from "@/lib/avatars/server";
import { findProfilePhotoUri } from "@/lib/parser/adapters";
import { extractImageEntry, sniffImage } from "@/lib/parser/zip";

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1]);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d]);
const WEBP = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x24, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50]);

describe("username normalisation", () => {
  it("accepts handles, @handles and profile URLs", () => {
    expect(normalizeUsername("  @Some.Creator_ ")).toBe("some.creator_");
    expect(normalizeUsername("https://www.instagram.com/some.creator/?hl=en")).toBe("some.creator");
    expect(normalizeUsername("instagram.com/abc_123")).toBe("abc_123");
  });
  it("never turns a display name into a username", () => {
    expect(normalizeUsername("Sam Rivera")).toBeNull();
    expect(normalizeUsername("Zoë")).toBeNull();
    expect(normalizeUsername("😭")).toBeNull();
  });
  it("rejects invalid shapes and reserved paths", () => {
    expect(normalizeUsername("a".repeat(31))).toBeNull();
    expect(normalizeUsername(".leading")).toBeNull();
    expect(normalizeUsername("trailing.")).toBeNull();
    expect(normalizeUsername("double..dot")).toBeNull();
    expect(normalizeUsername("https://instagram.com/p/Cabc123/")).toBeNull();
    expect(normalizeUsername("")).toBeNull();
    expect(normalizeUsername(null)).toBeNull();
    expect(isValidUsername("ok.name")).toBe(true);
  });
  it("dedupes case-insensitively in first-seen order", () => {
    expect(uniqueUsernames(["B_one", "@a.two", "b_one", "Not Valid", null, "A.TWO"])).toEqual(["b_one", "a.two"]);
  });
});

describe("avatar proxy SSRF guard", () => {
  const hosts = [".cdninstagram.com", ".fbcdn.net"];
  it("allows https URLs on allowlisted CDN subdomains", () => {
    expect(allowedImageUrl("https://scontent-lhr8-1.cdninstagram.com/v/t51/abc.jpg?x=1", hosts)?.hostname).toBe("scontent-lhr8-1.cdninstagram.com");
    expect(allowedImageUrl("https://scontent.xx.fbcdn.net/a.jpg", hosts)).not.toBeNull();
  });
  it("rejects everything else", () => {
    for (const bad of [
      "http://scontent.cdninstagram.com/a.jpg", // not https
      "https://cdninstagram.com/a.jpg", // bare suffix, no subdomain
      "https://evilcdninstagram.com/a.jpg", // suffix without dot boundary
      "https://cdninstagram.com.evil.test/a.jpg",
      "https://user:pw@scontent.cdninstagram.com/a.jpg", // credentials
      "https://scontent.cdninstagram.com:8443/a.jpg", // custom port
      "https://127.0.0.1/a.jpg",
      "https://169.254.169.254/latest/meta-data",
      "file:///etc/passwd",
      "javascript:alert(1)",
      "not a url",
    ]) {
      expect(allowedImageUrl(bad, hosts), bad).toBeNull();
    }
  });
});

describe("profile photo from the export", () => {
  it("finds the archive-relative photo URI in personal_information", () => {
    const json = { profile_user: [{ media_map_data: { "Profile Photo": { uri: "media/profile/202601/abc.jpg", creation_timestamp: 1 } }, string_map_data: {} }] };
    expect(findProfilePhotoUri(json)).toBe("media/profile/202601/abc.jpg");
  });
  it("ignores remote URLs and non-image files", () => {
    expect(findProfilePhotoUri({ profile_user: [{ media_map_data: { "Profile Photo": { uri: "https://example.test/a.jpg" } } }] })).toBeNull();
    expect(findProfilePhotoUri({ profile_user: [{ media_map_data: { "Profile Photo": { uri: "media/a.mp4" } } }] })).toBeNull();
    expect(findProfilePhotoUri({ profile_user: [] })).toBeNull();
    expect(findProfilePhotoUri([])).toBeNull();
  });
  it("sniffs image types from magic bytes, not names", () => {
    expect(sniffImage(JPEG)).toBe("image/jpeg");
    expect(sniffImage(PNG)).toBe("image/png");
    expect(sniffImage(WEBP)).toBe("image/webp");
    expect(sniffImage(strToU8("<svg onload=alert(1)>"))).toBeNull();
    expect(sniffImage(new Uint8Array([0xff, 0xd8]))).toBeNull();
  });
  it("extracts only the requested image entry from a ZIP", () => {
    const z = zipSync({
      "instagram-user-2026/media/profile/202601/abc.jpg": JPEG,
      "instagram-user-2026/media/profile/202601/fake.jpg": strToU8("<html>not an image</html>"),
      "instagram-user-2026/personal_information/personal_information.json": strToU8("{}"),
    });
    const hit = extractImageEntry(z, "media/profile/202601/abc.jpg");
    expect(hit?.type).toBe("image/jpeg");
    expect(hit?.data.length).toBe(JPEG.length);
    expect(extractImageEntry(z, "media/profile/202601/fake.jpg")).toBeNull();
    expect(extractImageEntry(z, "media/profile/missing.jpg")).toBeNull();
    expect(extractImageEntry(z, "../../etc/passwd")).toBeNull();
  });
});
