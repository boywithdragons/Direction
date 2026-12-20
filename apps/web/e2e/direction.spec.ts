import { expect, test, type Page } from '@playwright/test';

const richJobHtml = `<!doctype html><html><head>
  <title>Staff Engineer - Northstar</title>
  <link rel="canonical" href="https://jobs.example/role">
  <meta property="og:site_name" content="Northstar Careers">
  <script type="application/ld+json">
    {"@context":"https://schema.org","@type":"JobPosting","title":"Staff Engineer","hiringOrganization":{"name":"Northstar"},"jobLocation":{"address":{"addressLocality":"Remote"}},"employmentType":"FULL_TIME","datePosted":"2026-01-02","description":"<p>Lead deterministic systems work.</p>"}
  </script>
</head><body></body></html>`;

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

async function addRichJob(page: Page) {
  await page.route('https://jobs.example/**', (route) => route.fulfill({
    status: 200,
    contentType: 'text/html',
    headers: { 'access-control-allow-origin': '*' },
    body: richJobHtml,
  }));
  await page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('button', { name: 'Add Job' }).click();
  await expect(page.getByLabel('Job URL')).toBeFocused();
  await page.getByLabel('Job URL').fill('https://jobs.example/role?utm_source=newsletter');
  await page.getByRole('button', { name: 'Load Job' }).click();
  await expect(page.getByTestId('job-preview')).toBeVisible();
  await expect(page.getByLabel('Preview title')).toHaveValue('Staff Engineer');
  await expect(page.getByLabel('Preview company')).toHaveValue('Northstar');
  await page.getByTestId('confirm-save').click();
  await expect(page.getByTestId('job-preview')).toHaveCount(0);
}

test('loads a real empty workspace and every navigation route works', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/');

  await expect(page.getByTestId('empty-dashboard')).toBeVisible();
  const linksCard = page.locator('[data-testid="metric-cards"] > div').filter({ hasText: 'Discovered Jobs' });
  await expect(linksCard).toContainText('0');

  const nav = page.getByRole('navigation', { name: 'Primary navigation' });
  const labels = ['Dashboard', 'All Jobs', 'Add Job', 'Applied Jobs', 'Responses', 'Interviews', 'Follow-Ups', 'Application Vault', 'My Spreadsheet', 'Settings'];
  for (const label of labels) {
    await nav.getByRole('button', { name: label }).click();
    await expect(page.getByRole('heading', { level: 1, name: label })).toBeVisible();
  }

  expect(errors).toEqual([]);
});

test('adds a job from JSON-LD, tracks lifecycle events, and supports undo archive and delete', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/');
  await addRichJob(page);

  await page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('button', { name: 'All Jobs' }).click();
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await page.locator('tbody tr').first().click();
  await expect(page.getByRole('complementary', { name: 'Job details panel' })).toContainText('Staff Engineer');

  await page.getByTestId('mark-applied').click();
  await expect(page.getByRole('complementary', { name: 'Job details panel' })).toContainText('Date applied');
  await page.getByTestId('add-response').click();
  await expect(page.getByRole('complementary', { name: 'Job details panel' })).toContainText('first recruiter response');

  await page.getByTestId('archive-job').click();
  await expect(page.getByTestId('restore-archive')).toBeVisible();
  await page.getByTestId('restore-archive').click();
  await expect(page.getByTestId('archive-job')).toBeVisible();

  page.once('dialog', (dialog) => void dialog.accept());
  await page.getByTestId('delete-job').click();
  await expect(page.locator('tbody tr')).toContainText('No records match this view.');

  expect(errors).toEqual([]);
});

test('warns on likely duplicates and provides blocked-extraction fallbacks', async ({ page }) => {
  const errors = collectErrors(page);
  await page.route('https://blocked.example/**', (route) => route.fulfill({
    status: 200,
    contentType: 'text/html',
    headers: { 'access-control-allow-origin': '*' },
    body: '<html><head></head><body>No structured job metadata on this page.</body></html>',
  }));
  await page.route('https://manual.example/**', (route) => route.fulfill({
    status: 200,
    contentType: 'text/html',
    headers: { 'access-control-allow-origin': '*' },
    body: '<html><head><title>Platform Engineer</title><meta property="og:site_name" content="Manual Co"></head></html>',
  }));
  await page.goto('/');
  await page.getByLabel('Job URL').fill('https://blocked.example/job');
  await page.getByRole('button', { name: 'Load Job' }).click();
  await expect(page.getByTestId('job-preview')).toBeVisible();
  await expect(page.getByTestId('job-preview')).toContainText('No explicit job title found');
  await page.getByTestId('enter-manually').click();
  await expect(page.getByTestId('manual-form')).toBeVisible();
  await page.getByLabel('Job title', { exact: true }).fill('Platform Engineer');
  await page.getByLabel('Company', { exact: true }).fill('Manual Co');
  await page.getByTestId('save-manual').click();
  await expect(page.getByTestId('manual-form')).toHaveCount(0);

  await page.getByLabel('Job URL').fill('https://manual.example/role');
  await page.getByRole('button', { name: 'Load Job' }).click();
  await expect(page.getByTestId('job-preview')).toBeVisible();
  await expect(page.getByTestId('duplicate-warning')).toBeVisible();

  expect(errors).toEqual([]);
});

test('shows honest Google configuration and mapping-confirmation states', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/');
  await page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('button', { name: 'My Spreadsheet' }).click();
  await page.getByLabel('Spreadsheet URL').fill('https://docs.google.com/spreadsheets/d/abc123def456ghi789/edit');
  await page.getByTestId('connect-sheet').click();

  await expect(page.getByRole('alert')).toContainText('VITE_GOOGLE_CLIENT_ID');
  await expect(page.getByTestId('mapping-state')).toContainText('Mapping not confirmed');
  await expect(page.getByTestId('import-sheet')).toBeDisabled();
  await expect(page.getByTestId('sync-sheet')).toBeDisabled();
  await expect(page.getByTestId('sync-state')).toBeVisible();
  await expect(page.getByText('Google configuration required for live sync')).toBeVisible();

  expect(errors).toEqual([]);
});

test('exports tracker CSV, sheet snapshot, and JSON backup, then restores by merge', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Add Manually' }).click();
  await page.getByLabel('Job title', { exact: true }).fill('Data Engineer');
  await page.getByLabel('Company', { exact: true }).fill('Restore Co');
  await page.getByTestId('save-manual').click();

  await page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('button', { name: 'Settings' }).click();
  for (const testId of ['export-json', 'export-tracker-csv', 'export-snapshot']) {
    const downloadPromise = page.waitForEvent('download');
    await page.getByTestId(testId).click();
    expect((await downloadPromise).suggestedFilename()).toMatch(/\.(json|csv)$/);
  }

  const backup = JSON.stringify({
    schemaVersion: 1,
    jobs: [{ title: 'QA Engineer', company: 'Backup Co', status: 'saved', entryMethod: 'manual', location: 'Remote' }],
  });
  page.once('dialog', (dialog) => void dialog.accept());
  await page.getByTestId('restore-merge').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(backup) });
  await expect(page.getByText('Local records:')).toBeVisible();
  await expect(page.locator('section').filter({ hasText: 'Workspace status' })).toContainText('2');

  expect(errors).toEqual([]);
});

test('supports keyboard commands, labelled controls, and mobile layout', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/');

  await page.keyboard.press('Control+k');
  const dialog = page.getByRole('dialog', { name: 'Command palette' });
  await expect(dialog).toBeVisible();
  await expect(page.getByLabel('Command palette input')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);

  const unnamedButtons = await page.locator('button').evaluateAll((buttons) => buttons.filter((button) => {
    const text = button.textContent?.trim() ?? '';
    return !text && !button.getAttribute('aria-label') && !button.getAttribute('title');
  }).length);
  expect(unnamedButtons).toBe(0);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(page.getByRole('navigation', { name: 'Primary navigation' })).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);

  await page.getByRole('button', { name: 'Collapse left panel' }).click();
  await page.getByRole('button', { name: 'Expand left panel' }).click();
  await page.getByRole('button', { name: 'Collapse right panel' }).click();
  await page.getByRole('button', { name: 'Expand right panel' }).click();
  await page.getByRole('button', { name: 'Refresh data' }).click();

  expect(errors).toEqual([]);
});
