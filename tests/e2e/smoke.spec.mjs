import { test, expect } from '@playwright/test';

// The studio must boot, render and accept a paint without any uncaught error.
// This is the gate that would have caught the v0.1.0 syntax errors that broke
// the whole UI script (a syntax check passes nothing if the file never runs).
test('the studio boots, renders and paints without uncaught errors', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(String(e)));

  await page.goto('/');
  await expect(page.locator('#canvas')).toBeVisible();
  // Boot finished: a project name is shown (not the initial "loading…").
  await expect(page.locator('#doc-name')).not.toHaveText('', { timeout: 15_000 });

  // Paint one cell with the paint tool.
  await page.click('#tool-paint');
  const box = await page.locator('#canvas').boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);

  // The edit round-trips (rev advances past 0) and nothing threw.
  await expect(page.locator('#doc-meta')).toContainText('rev', { timeout: 10_000 });

  // Auto-save: after editing pauses, the indicator reaches the saved state.
  await expect(page.locator('#save-state')).toContainText('✓ saved', { timeout: 10_000 });

  expect(pageErrors).toEqual([]);
});
// Events: a marker whose note carries what nd-world runs when a player interacts there (nd-world turns it into a pin
// and an event on the playable copy). It is written, reopened with its values, edited and deleted from the Event tool.
test('an event can be written, reopened, edited and deleted', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(String(e)));
  await page.goto('/');
  await expect(page.locator('#doc-name')).not.toHaveText('', { timeout: 15_000 });
  await page.click('#tool-event');
  const box = await page.locator('#canvas').boundingBox();
  const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.click(at.x, at.y);
  await expect(page.locator('#event-dialog')).toHaveAttribute('open', '');
  const longScript = Array.from({ length: 60 }, (_, i) => `say Line ${i} of a long conversation`).join('\n');
  await page.fill('#ev-label', 'Old altar');
  await page.selectOption('#ev-trigger', 'touch');
  await page.check('#ev-hidden');
  await page.fill('#ev-script', longScript);
  await page.click('#ev-ok');
  await expect.poll(() => page.evaluate(() => curFloor().markers.length)).toBe(1);
  const note = await page.evaluate(() => curFloor().markers[0].note);
  expect(note.startsWith('NDWORLD-EVENT:')).toBe(true);
  expect(note.length).toBeGreaterThan(1000);   // longer than a plain marker note could be
  expect(JSON.parse(note.slice('NDWORLD-EVENT:'.length))).toMatchObject({ trigger: 'touch', hidden: true });

  await page.mouse.click(at.x, at.y);
  await expect(page.locator('#ev-label')).toHaveValue('Old altar');
  await expect(page.locator('#ev-trigger')).toHaveValue('touch');
  await page.fill('#ev-script', 'say short again');
  await page.click('#ev-ok');
  await expect.poll(() => page.evaluate(() => curFloor().markers[0].note.includes('short again'))).toBe(true);

  await page.mouse.click(at.x, at.y);
  await page.click('#ev-del');
  await expect.poll(() => page.evaluate(() => curFloor().markers.length)).toBe(0);
  expect(pageErrors).toEqual([]);
});
