import { expect, test } from "@playwright/test";
import { appNav, loadDemo, trackErrors } from "./helpers";

test("demo: wrapped, dashboard, meme, roast, friendship, share and clear data", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = trackErrors(page);
  await loadDemo(page);

  // Story viewer controls
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("region", { name: /slide 2 of 21/ })).toBeVisible();

  // Dashboard
  await page.getByRole("link", { name: "Stats" }).first().click();
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByRole("heading", { name: /your 2026 in data/i })).toBeVisible();
  await expect(page.getByText("Activity calendar")).toBeVisible();
  await page.getByPlaceholder("Search creators").fill("sunset");
  await expect(page.getByRole("cell", { name: "@sunset.chaser" })).toBeVisible();

  // Meme personality
  await appNav(page, "Meme");
  await page.getByTestId("reveal-meme").click();
  await expect(page.getByTestId("meme-title")).toHaveText(/\w+/);
  await expect(page.getByText("Why this one?")).toBeVisible();

  // Roast tones
  await appNav(page, "Roast");
  await expect(page.getByTestId("roast-card").first()).toBeVisible();
  await page.getByTestId("tone-savage").click();
  await expect(page.getByTestId("roast-card").first()).toBeVisible();

  // Friendship Wrapped
  await appNav(page, "Friends");
  await page.getByTestId("friend-option").first().click();
  await page.getByTestId("play-friendship").click();
  await expect(page.getByRole("region", { name: /Friendship Wrapped story, slide 1 of/ })).toBeVisible();
  await page.keyboard.press("Escape");

  // Share & export a PNG
  await appNav(page, "Share");
  await page.getByRole("radio", { name: /Square/ }).click();
  await expect(page.getByText("Preview · 1080×1080")).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByTestId("download-png").click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^scrollback-2026-.*-square\.png$/);

  // Clear data
  await appNav(page, "Stats");
  await page.getByRole("button", { name: /Clear my data/ }).first().click();
  await page.getByRole("button", { name: "Yes, clear" }).click();
  await expect(page).toHaveURL(/\/\?cleared=1/);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/import\?need=data/);

  expect(errors).toEqual([]);
});
