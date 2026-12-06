import { expect, test } from "@playwright/test";
import { open, trackErrors } from "./helpers";

test("landing page renders every section without errors", async ({ page }) => {
  const errors = trackErrors(page);
  await open(page, "/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName(/your year. unfiltered/i);
  for (const name of [/you did what\s*this year/i, /what meme\s*are you/i, /someone got\s*all your reels/i, /none of our business/i, /ready to expose/i]) {
    await expect(page.getByRole("heading", { name })).toBeAttached();
  }
  await expect(page.getByText(/not affiliated/i).first()).toBeAttached();
  expect(errors).toEqual([]);
});

test("main navigation has no dead links", async ({ page, request }) => {
  await open(page, "/");
  const hrefs = await page.locator("a[href^='/']").evaluateAll((as) => [...new Set(as.map((a) => (a as HTMLAnchorElement).getAttribute("href")!.split("#")[0] || "/"))]);
  expect(hrefs.length).toBeGreaterThan(4);
  for (const href of hrefs) {
    const res = await request.get(href);
    expect(res.status(), href).toBe(200);
  }
});

test("FAQ, privacy, robots, sitemap and 404", async ({ page, request }) => {
  await open(page, "/faq");
  await expect(page.getByRole("heading", { name: "FAQ" })).toBeVisible();
  await open(page, "/privacy");
  await expect(page.getByText(/inside your browser/i).first()).toBeVisible();
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /wrapped");
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("/import");
  const res = await page.goto("/definitely-not-a-page");
  expect(res?.status()).toBe(404);
  await expect(page.getByText(/you scrolled too far/i)).toBeVisible();
});

test("private pages redirect to import when no data is loaded", async ({ page }) => {
  for (const path of ["/wrapped", "/dashboard", "/share", "/roast", "/friendship", "/meme-personality"]) {
    await open(page, path);
    await expect(page).toHaveURL(/\/import\?need=data/);
  }
  await expect(page.getByText(/needs your instagram data/i)).toBeVisible();
});

test("security headers are present", async ({ request }) => {
  const res = await request.get("/");
  const h = res.headers();
  expect(h["content-security-policy"]).toContain("default-src 'self'");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["x-powered-by"]).toBeUndefined();
});
