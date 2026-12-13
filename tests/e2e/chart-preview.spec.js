import { test, expect } from '@playwright/test';

for (const flower of [false, true]) {
  test(`${flower ? 'Flower' : 'Atlas'} previews stay separate from the family and controls`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 840, height: 780 });
    await page.route('**/family-data.json', async (route) => {
      const data = await (await route.fetch()).json();
      data.family.dylan.name += ' ' + 'Verylongname'.repeat(20);
      data.family.dylan.birth = 'Around 1890 '.repeat(15);
      await route.fulfill({ json: data });
    });
    await page.goto(flower ? '/?chart=garden' : '/');
    const person = page.locator(
      flower ? '.garden-petal[data-person-id="miguel"]' : '.wheel-wedge:has([data-person-id="miguel"])',
    );
    const spouse = page.locator(flower ? '.garden-spouse' : '.wheel-spouse').first();
    const chart = page.locator('.chart-viewport');
    const preview = page.locator('.wheel-tooltip');
    await expect(person).toBeVisible();
    await expect(chart.locator('title, [title]')).toHaveCount(0);
    const initial = await chart.boundingBox();

    // Keep keyboard and pointer previews mutually exclusive, including spouses.
    await person.focus();
    await expect(preview).toContainText('Miguel Vasquez');
    await spouse.hover();
    await expect(preview).toHaveCount(1);
    await expect(preview).toContainText('Dylan Chen');
    await expect(chart.locator('.garden-specimen-tag')).toHaveCount(0);
    await page.mouse.move(0, 0);
    await expect(preview).toContainText('Miguel Vasquez');
    await person.blur();
    await expect(preview).toHaveCount(0);

    for (const zoom of [100, 150]) {
      if (zoom > 100) {
        await page.getByRole('button', { name: 'Zoom in' }).click({ clickCount: 2 });
        await expect(page.getByLabel('Zoom level')).toHaveText('150%');
      }
      await spouse.hover();
      await expect(preview).toContainText('Dylan Chen');
      await expect(preview.locator('strong')).toContainText('Verylongname');
      const bounds = await preview.boundingBox();
      const controls = await page.locator('.chart-controls').boundingBox();
      expect(bounds.y).toBeGreaterThanOrEqual(controls.y + controls.height);
      expect(bounds.y + bounds.height).toBeLessThanOrEqual(initial.y);
      expect(bounds.x).toBeGreaterThanOrEqual(initial.x);
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(initial.x + initial.width);
      expect(await chart.boundingBox()).toEqual(initial);
      await page.mouse.move(0, 0);
      await expect(preview).toHaveCount(0);
    }

    await spouse.click();
    await page.mouse.move(0, 0);
    await expect(page.getByRole('heading', { name: 'Dylan Chen' })).toBeVisible();
    await expect(preview).toHaveCount(0);
  });
}

test('touch selects a person without leaving a floating preview', async ({ browser }) => {
  const page = await browser.newPage({
    viewport: { width: 375, height: 812 },
    hasTouch: true,
    isMobile: true,
  });
  try {
    await page.goto('/');
    await page.locator('path[data-person-id="elena"]').tap();
    await expect(page.locator('.mobile-person-summary')).toContainText('Elena Vasquez');
    await expect(page.locator('.wheel-tooltip')).toHaveCount(0);
    await page.locator('.theme-switch button').last().tap();
    await page.locator('.garden-petal[data-person-id="marcus"]').tap();
    await expect(page.locator('.mobile-person-summary')).toContainText('Marcus Hartwell');
    await expect(page.locator('.wheel-tooltip, .garden-specimen-tag')).toHaveCount(0);
  } finally {
    await page.close();
  }
});
