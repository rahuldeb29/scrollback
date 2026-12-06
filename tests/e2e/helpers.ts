import { expect, type Page } from "@playwright/test";

/** Collects console errors and uncaught exceptions for a page. */
export function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const text = m.text();
    // html-to-image probes url(#…) references inside inline SVG filters; harmless 404s.
    if (/Failed to load resource/.test(text)) return;
    errors.push(text);
  });
  return errors;
}

/** Navigates and waits until React has hydrated (static pages render before they're interactive). */
export async function open(page: Page, url: string) {
  await page.goto(url);
  await page.locator("html[data-hydrated='true']").waitFor({ state: "attached" });
}

/** Loads the fictional demo through the real worker pipeline and opens the Wrapped story. */
export async function loadDemo(page: Page) {
  await open(page, "/demo");
  await page.getByTestId("start-demo").click();
  await expect(page).toHaveURL(/\/processing/);
  await page.getByTestId("unwrap").click({ timeout: 45_000 });
  await expect(page).toHaveURL(/\/wrapped/);
  await expect(page.getByRole("region", { name: /Instagram Wrapped story, slide 1 of/ })).toBeVisible();
}

/** Client-side navigation through the app bar (data lives in memory, so no full reloads). */
export async function appNav(page: Page, label: RegExp | string) {
  await page.getByRole("navigation", { name: "App" }).getByRole("link", { name: label }).click();
}
