import { test, expect } from '@playwright/test';

test('Atlas and Garden share the selected relative and motion preference', async ({ page }) => {
  await page.goto('/');
  const spark = page.locator('.woodland .spark').first();
  await expect(spark).toHaveCSS('animation-name', 'glimmer');
  expect(await page.evaluate(() => getComputedStyle(document.body, '::before').backgroundImage)).toContain('woodland-');
  await page.getByRole('button', { name: 'Pause motion' }).click();
  await page.reload();
  await expect(spark).toHaveCSS('animation-name', 'none');
  await page.locator('path[data-person-id="elena"]').first().click();
  await page.locator('.enter-garden').click();
  await expect(page.locator('.heart')).toContainText('Elena');
  await expect(page.locator('.grove > i').first()).toHaveCSS('animation-name', 'none');
  await page.locator('.g-top button').first().click();
  await expect(page.locator('.wheel-svg [data-center-person-id]')).toHaveAttribute('data-center-person-id', 'elena');
  await page.getByRole('button', { name: 'Resume motion' }).click();
  await expect(spark).toHaveCSS('animation-name', 'glimmer');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(spark).toHaveCSS('animation-name', 'none');
  await expect(page.locator('.motion-toggle')).toBeDisabled();
});

test('Atlas dial and navigation fit narrow phones and tablets', async ({ page }) => {
  await page.goto('/');
  for (const width of [320, 375, 820]) {
    await page.setViewportSize({ width, height: 740 });
    const rim = page.locator('.dial-rim');
    await expect(rim).toBeVisible();
    await expect.poll(async () => {
      const box = await rim.boundingBox();
      return box.x >= 0 && box.x + box.width <= width;
    }).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    expect(await page.locator('.view-switch button, .workspace-actions button').evaluateAll(
      buttons => buttons.filter(button => button.scrollWidth > button.clientWidth + 1).map(button => button.textContent)
    )).toEqual([]);
  }
});
