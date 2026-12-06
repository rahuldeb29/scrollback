import path from "node:path";
import { expect, test } from "@playwright/test";
import { open, trackErrors } from "./helpers";

const fixture = (name: string) => path.join(__dirname, "..", "fixtures", name);

test("guide tabs, guided mode and persisted checkmarks", async ({ page }) => {
  await open(page, "/import");
  await page.getByRole("tab", { name: "What's included?" }).click();
  await expect(page.getByRole("tabpanel")).toBeVisible();
  await page.getByRole("tab", { name: "How to get your data" }).click();
  await page.getByRole("button", { name: /Step 1:/ }).click();
  const dialog = page.getByRole("dialog", { name: /Guide step 1 of 8/ });
  await dialog.getByLabel("I've done this step").check();
  await dialog.getByRole("button", { name: "Close guide" }).click();
  await page.reload();
  await page.locator("html[data-hydrated='true']").waitFor({ state: "attached" });
  await page.getByRole("button", { name: /Step 1:/ }).click();
  await expect(page.getByRole("dialog").getByLabel("I've done this step")).toBeChecked();
});

test("Google Drive shows an honest notice when not configured", async ({ page }) => {
  await open(page, "/import");
  await page.getByTestId("import-drive").click();
  await expect(page.getByText(/doesn't have Google API credentials configured/i)).toBeVisible();
});

test("an HTML export is rejected with guidance", async ({ page }) => {
  await open(page, "/import?open=upload");
  await page.getByTestId("file-input").setInputFiles(fixture("html-export.zip"));
  await page.getByTestId("continue-upload").click();
  await expect(page.getByRole("heading", { name: "That's an HTML export." })).toBeVisible();
});

test("an unrelated ZIP is rejected", async ({ page }) => {
  await open(page, "/import?open=upload");
  await page.getByTestId("file-input").setInputFiles(fixture("not-instagram.zip"));
  await page.getByTestId("continue-upload").click();
  await expect(page.getByRole("heading", { name: /couldn't find Instagram data|No JSON files inside/ })).toBeVisible();
});

test("uploading a real-format export produces a Wrapped from that data", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = trackErrors(page);
  await open(page, "/import?open=upload");
  await page.getByTestId("file-input").setInputFiles(fixture("sample-export.zip"));
  await page.getByTestId("continue-upload").click();
  await expect(page).toHaveURL(/\/processing/);
  await page.getByTestId("unwrap").click({ timeout: 45_000 });
  await expect(page).toHaveURL(/\/wrapped/);
  const story = page.getByRole("region", { name: /slide 1 of (\d+)/ });
  await expect(story).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("region", { name: /slide 2 of/ })).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("region", { name: /slide 1 of/ })).toBeVisible();
  // Not demo data: no demo badge anywhere in the story.
  await expect(page.getByText("★ Demo data")).toHaveCount(0);
  await page.getByRole("link", { name: "Stats" }).first().click();
  await expect(page.getByTestId("metric-tile").first()).toBeVisible();
  expect(errors).toEqual([]);
});
