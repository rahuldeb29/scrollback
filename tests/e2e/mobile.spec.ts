import { expect, test } from "@playwright/test";
import { loadDemo, open } from "./helpers";

test("mobile: landing has no horizontal overflow", async ({ page }) => {
  for (const path of ["/", "/import", "/faq", "/privacy"]) {
    await open(page, path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, path).toBeLessThanOrEqual(1);
  }
});

test("mobile: story viewer supports tapping through slides", async ({ page }) => {
  await loadDemo(page);
  const story = page.getByRole("region", { name: /slide 1 of/ });
  const box = (await story.boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.85, box.y + box.height / 2);
  await expect(page.getByRole("region", { name: /slide 2 of/ })).toBeVisible();
});
