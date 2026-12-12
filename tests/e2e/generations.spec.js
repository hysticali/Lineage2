import { test, expect } from "@playwright/test";
for (const width of [390, 1280])
  test("Explore generations at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 820 });
    await page.goto("/");
    await page.locator(".enter-garden").click();
    await expect(page.locator(".heart")).toContainText("Aria");
    await page.locator(".flower").filter({ hasText: "Elena" }).click();
    await expect(page.locator(".heart")).toContainText("Elena");
    await page.getByLabel("River of Time").fill("1950");
    await expect(page.locator(".river")).toContainText("1950");
    await page.getByRole("button", { name: "Present", exact: true }).click();
    await page.locator(".heart").click();
    await expect(page.locator(".g-pages")).toContainText("Family paths");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Back along trail" }).click();
    await page.getByText("Follow the butterfly", { exact: true }).click();
    await expect(page.locator(".g-pages")).toBeVisible();
    await page.keyboard.press("Escape");
    await page.locator(".g-top button").first().click();
    await expect(page.locator(".wheel-svg")).toBeVisible();
  });
test("Plant a memory from a phone and find it in the greenhouse", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("http://127.0.0.1:43174/");
  await page.locator(".enter-garden").waitFor();
  // Use the site emblem as a portrait in the temporary database.
  const photo = await page.locator(".workspace-brand svg").screenshot();
  await page.locator(".enter-garden").click();
  await page.locator(".heart").click();
  await page.getByText("Plant a memory", { exact: true }).click();
  await page
    .getByLabel("Memory or photo caption")
    .fill("A day at the botanical garden");
  await page.locator('input[name="photo"]').setInputFiles({
    name: "flower.png",
    mimeType: "image/png",
    buffer: photo,
  });
  await page.locator('input[name="portrait"]').check();
  await page.getByRole("button", { name: "Plant memory" }).click();
  await expect(page.locator(".g-pages article").first()).toContainText(
    "A day at the botanical garden",
  );
  await page.keyboard.press("Escape");
  await page.getByText("Greenhouse", { exact: true }).click();
  await expect(page.locator(".g-pages article").first()).toContainText(
    "A day at the botanical garden",
  );
  await page.keyboard.press("Escape");
  await page.locator(".g-top button").first().click();
  const portrait = page.locator(".wheel-svg image");
  await expect(portrait).toBeVisible();
  await expect(portrait).toHaveAttribute("href", /garden\/photo\/.+\?small=1$/);
  await page.getByRole("button", { name: "Person details" }).click();
  await expect
    .poll(() =>
      page.locator(".person-avatar img").evaluate((img) => img.naturalWidth),
    )
    .toBeGreaterThan(0);
});
