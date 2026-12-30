import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
async function navigate(page: import('@playwright/test').Page, name: string) {
  await page.getByRole('button', { name: 'Open navigation', exact: true }).click();
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name, exact: true })
    .click();
}
test('synthetic run, save, detention, compare, search, and JSON roundtrip', async ({ page }) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/WebGL.*CONTEXT_LOST/.test(m.text())) errors.push(m.text());
  });
  await page.goto('/lab');
  await expect(page.getByRole('heading', { name: 'Valley Catchment' })).toBeVisible();
  await page.getByRole('button', { name: 'Run simulation', exact: true }).click();
  await expect(page.getByText(/Water balance checked/)).toBeVisible();
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await page.getByRole('slider', { name: 'Simulation timeline' }).fill('60');
  await page.getByRole('button', { name: 'Saved scenarios', exact: true }).click();
  await page.getByRole('textbox', { name: 'Scenario name' }).fill('Verified baseline');
  await page.getByRole('button', { name: 'Save scenario', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('saved');
  await page.getByRole('button', { name: 'Close panel' }).click();
  await page.getByRole('button', { name: 'Add protection', exact: false }).click();
  await page.getByRole('button', { name: 'Add detention Capture and store water' }).click();
  await page.getByRole('slider', { name: 'Storage capacity' }).fill('600');
  await page.getByRole('button', { name: 'Run modified scenario' }).click();
  await expect(page.getByText(/Water balance checked/)).toBeVisible();
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await page.getByRole('slider', { name: 'Simulation timeline' }).fill('60');
  await page.getByRole('button', { name: 'Results', exact: true }).click();
  await expect(page.getByText('Detained water', { exact: true })).toBeVisible();
  await page.screenshot({ path: '/tmp/v02-results.png' });
  await page.getByRole('link', { name: 'Compare runs' }).click();
  await page.getByRole('button', { name: 'Run comparison' }).click();
  await expect(page.getByRole('table')).toBeVisible();
  const row = page.getByRole('row').filter({
    has: page.getByRole('rowheader', { name: 'Cumulative boundary outflow', exact: true }),
  });
  const cells = await row.getByRole('cell').allTextContents();
  expect(parseFloat(cells[1])).toBeLessThan(parseFloat(cells[0]));
  await navigate(page, 'Optimize');
  await page.getByRole('button', { name: 'Run search' }).click();
  await expect(page.getByText('7 runs evaluated', { exact: false })).toBeVisible();
  await page.getByRole('link', { name: 'Inspect in laboratory' }).click();
  await page.getByRole('button', { name: 'Saved scenarios' }).click();
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const file = await pending;
  await file.saveAs('/tmp/basin-v02.json');
  const choosingFile = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await (await choosingFile).setFiles('/tmp/basin-v02.json');
  await expect(page.getByRole('status')).toContainText('imported');
  await page.getByRole('button', { name: 'Close panel' }).click();
  await page.getByRole('button', { name: 'Reset simulation' }).click();
  await expect(page.getByText('Ready to simulate')).toBeVisible();
  expect(errors).toEqual([]);
});
test('live place search and USGS elevation feed the lab, intervention and export', async ({
  page,
}) => {
  test.setTimeout(210000);
  await page.goto('/earth');
  await expect(page.locator('.earth-map')).toHaveAttribute('data-map-features', /^[1-9][0-9]*$/, {
    timeout: 25000,
  });
  await page.screenshot({ path: '/tmp/v02-earth.png' });
  await page.getByRole('textbox', { name: 'Search for a place' }).fill('Spring Texas');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  const place = page.locator('.place-results button').first();
  await expect(place).toBeVisible({ timeout: 60000 });
  await place.click();
  await page.getByRole('button', { name: 'Load terrain', exact: true }).click();
  await expect(page.locator('.new-lab')).toBeVisible({ timeout: 35000 });
  await expect(page.getByRole('button', { name: /USGS 3DEP/ })).toBeVisible();
  await page.getByRole('button', { name: /USGS 3DEP/ }).click();
  await expect(page.getByText('EPSG:32615')).toBeVisible();
  await page.screenshot({ path: '/tmp/v02-provenance.png' });
  await page.getByRole('button', { name: 'Close panel' }).click();
  await page.getByRole('button', { name: 'Run simulation', exact: true }).click();
  await expect(page.getByText(/Water balance checked/)).toBeVisible();
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await page.getByRole('slider', { name: 'Simulation timeline' }).fill('60');
  await page.screenshot({ path: '/tmp/v02-real-run.png' });
  await page.getByRole('button', { name: /Add protection/ }).click();
  await page.getByRole('button', { name: 'Add detention Capture and store water' }).click();
  await page.getByRole('button', { name: 'Run modified scenario' }).click();
  await expect(page.getByText(/Water balance checked/)).toBeVisible();
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await navigate(page, 'Compare');
  await page.getByRole('button', { name: 'Run comparison' }).click();
  await expect(
    page.getByText('Terrain edits and intervention settings may differ.', { exact: false }),
  ).toBeVisible();
  await page.screenshot({ path: '/tmp/v02-real-compare.png', fullPage: true });
});
test('expeditions, keyboard navigation, reduced motion, and responsive research tools', async ({
  page,
}) => {
  test.setTimeout(180000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page).toHaveURL(/\/explore$/);
  const expeditions = page.getByRole('region', { name: 'Choose an expedition' });
  for (const [title, slug, destination, details] of [
    ['Follow the runoff', 'runoff', '/earth', 'Open the terrain map'],
    ['Hurricane Harvey', 'harvey', '/case-study', 'Read the case study'],
    ['Where could water be held?', 'detention', '/study', 'Open watershed tools'],
  ]) {
    await expeditions.getByRole('link', { name: new RegExp(title.replace('?', '')) }).click();
    await expect(page).toHaveURL(new RegExp(`/explore/${slug}$`));
    await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: details })).toHaveAttribute('href', destination);
    await page.getByRole('link', { name: /All expeditions/ }).click();
  }
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Open navigation' })).toBeFocused();
  for (const width of [1440, 1024, 768, 390]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of [
      '/earth',
      '/lab',
      '/compare',
      '/optimize',
      '/methodology',
      '/study',
      '/experiments',
      '/case-study',
      '/credits',
      '/explore',
    ]) {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('main')).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        `${route} ${width}px`,
      ).toBe(true);
    }
  }
  await page.goto('/lab');
  await page.getByRole('button', { name: '2D', exact: true }).click();
  await page.getByRole('button', { name: /Storm/ }).click();
  const rainfall = page.getByRole('slider', { name: 'Rainfall intensity' });
  await expect(rainfall).toBeInViewport();
  await rainfall.fill('80');
  await page.getByRole('button', { name: 'Advanced settings' }).click();
  await expect(page.getByRole('combobox', { name: 'Boundary condition' })).toBeVisible();
  await page.screenshot({ path: '/tmp/basin-mobile-lab.png' });
  const scan = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect(scan.violations).toEqual([]);
  expect((await page.request.get('/icon.svg')).status()).toBe(200);
});
test('elevation errors remain explicit and WebGL-unavailable fallback remains usable', async ({
  page,
}) => {
  await page.route('**/api/elevation?**', (r) =>
    r.fulfill({
      status: 422,
      contentType: 'application/json',
      body: JSON.stringify({
        error: {
          code: 'ELEVATION_UNAVAILABLE',
          message: 'USGS temporarily unavailable. Retry or choose another region.',
        },
      }),
    }),
  );
  await page.goto('/earth');
  await page.getByRole('button', { name: 'Load terrain' }).click();
  await expect(page.locator('.geo-error')).toContainText('USGS temporarily unavailable');
  await expect(page).toHaveURL(/earth/);
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      kind: string,
      ...args: unknown[]
    ) {
      if (kind === 'webgl2' || kind === 'webgl') return null;
      return Reflect.apply(original, this, [kind, ...args]);
    } as typeof original;
  });
  await page.goto('/lab');
  await expect(page.getByRole('img', { name: /Selectable 2D terrain/ })).toBeVisible({
    timeout: 30000,
  });
  await page.getByRole('button', { name: 'Run simulation', exact: true }).click();
  await expect(page.getByText(/Water balance checked/)).toBeVisible();
});

test('reproduces and reopens the library mitigation investigation', async ({ page }) => {
  test.setTimeout(180000);
  await page.goto('/case-study');
  await page.getByRole('link', { name: 'Reproduce the library study' }).click();
  await expect(page.getByRole('heading', { name: 'Barbara Bush Branch Library' })).toBeVisible();
  await page.getByRole('button', { name: 'Run watershed study' }).click();
  await expect(page.getByRole('heading', { name: 'Detention tradeoffs' })).toBeVisible({
    timeout: 60000,
  });
  await expect(page.getByRole('img', { name: /Drainage screening grid/ })).toBeVisible();
  await page.screenshot({ path: '/tmp/basin-final-study.png', fullPage: true });
  await page.getByRole('button', { name: 'Save on this device' }).click();
  await expect(page.getByRole('status')).toContainText('Study saved');
  await page.reload();
  await page.getByRole('button', { name: 'Reopen saved study' }).click();
  await expect(page.getByRole('heading', { name: 'Detention tradeoffs' })).toBeVisible({
    timeout: 60000,
  });
  const file = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export hydrographs CSV' }).click();
  expect((await file).suggestedFilename()).toBe('basin-hydrographs.csv');
});

test('pilot elevation, storm playback, map selection and local screening', async ({ page }) => {
  test.setTimeout(150000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/lab');
  await page.getByLabel(/Open library pilot/).selectOption('480');
  await expect(page.getByRole('heading', { name: 'Barbara Bush Branch Library' })).toBeVisible();
  await expect(page.locator('.lab-world canvas')).toBeVisible({ timeout: 30000 });
  await page.getByRole('button', { name: 'Run simulation' }).click();
  await expect(page.getByText(/Water balance checked/)).toBeVisible({ timeout: 20000 });
  await page.getByLabel('Simulation timeline').fill('60');
  await page.getByRole('button', { name: '2D', exact: true }).click();
  await page.locator('.terrain-flat rect').nth(528).click();
  await expect(page.getByLabel('Selected cell')).toHaveValue('528');
  await page.getByRole('link', { name: /Screen sites/ }).click();
  await expect(page.getByLabel('Protected cell')).toHaveValue('528', { timeout: 30000 });
  await page.getByRole('button', { name: 'Run watershed study' }).click();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Run watershed study' })).toBeEnabled();
  expect(errors).toEqual([]);
});
