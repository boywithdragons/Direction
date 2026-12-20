import { expect, test, type Page } from '@playwright/test';

const headers = ['Company Name','Job Profile','Job Link','Type','Salary Offered','Date Applied','Got Reply?','Column 1','Response Date','Status','Followed Up?','Interview Invited?','2nd Round Interview','3rd Round Interview','Final Interview'];
type User = 'boywithdragons' | 'missdragon' | 'NuLl';

async function mockProxy(page: Page) {
  const passwords: Record<User, string> = { boywithdragons: 'TestPass1!', missdragon: 'TestPass2!', NuLl: '' };
  const tabs: Record<User, string> = { boywithdragons: 'Sheet1', missdragon: 'Sheet2', NuLl: 'Sheet3' };
  const rows: Record<User, string[][]> = { boywithdragons: [], missdragon: [], NuLl: [] };
  const revisions: Record<User, number> = { boywithdragons: 0, missdragon: 0, NuLl: 0 };
  const tokens = new Map<string, User>();
  await page.route('https://proxy.test/exec', async route => {
    const request = JSON.parse(route.request().postData() || '{}');
    const user = request.username as User;
    let response: Record<string, unknown> = { ok: false, error: 'Unauthorized' };
    if (Object.hasOwn(passwords, user)) {
      if (request.action === 'login') {
        if (request.password === passwords[user]) {
          const token = `session-${user}-${tokens.size}`;
          tokens.set(token, user);
          response = { ok: true, token, tab: tabs[user] };
        } else response = { ok: false, error: 'Invalid username or password' };
      } else if (tokens.get(request.token) === user && request.tab === tabs[user]) {
        if (request.action === 'read') response = { ok: true, rows: rows[user], revision: String(revisions[user]) };
        if (request.action === 'write') {
          if (request.revision !== String(revisions[user]) || JSON.stringify(request.headers) !== JSON.stringify(headers)) response = { ok: false, error: 'Sheet changed since the last sync.' };
          else { rows[user] = request.rows; revisions[user]++; response = { ok: true, revision: String(revisions[user]) }; }
        }
        if (request.action === 'logout') { tokens.delete(request.token); response = { ok: true }; }
      }
    }
    await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(response) });
  });
  return rows;
}

async function signIn(page: Page, username: string, password = '') {
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

test('workspace is gated and usernames and passwords use exact case', async ({ page }) => {
  await mockProxy(page);
  await page.goto('/');
  await expect(page.getByRole('navigation', { name: 'Primary navigation' })).toHaveCount(0);
  await expect(page.getByLabel('Spreadsheet URL')).toHaveCount(0);
  await signIn(page, 'null');
  await expect(page.getByRole('alert')).toContainText('Invalid username or password');
  await signIn(page, 'NULL');
  await expect(page.getByRole('alert')).toContainText('Invalid username or password');
  await signIn(page, 'boywithdragons', 'testpass1!');
  await expect(page.getByRole('alert')).toContainText('Invalid username or password');
  await signIn(page, 'NuLl', '');
  await expect(page.getByRole('navigation', { name: 'Primary navigation' })).toBeVisible();
  await expect(page.getByTestId('empty-dashboard')).toBeVisible();
});

test('writes only to the authenticated tab and clears user state on logout', async ({ page }) => {
  const rows = await mockProxy(page);
  await page.goto('/');
  await signIn(page, 'NuLl');
  await expect(page.getByTestId('empty-dashboard')).toBeVisible();
  await page.getByRole('button', { name: 'Add Manually' }).first().click();
  await page.getByLabel('Job title', { exact: true }).fill('Private role');
  await page.getByLabel('Company', { exact: true }).fill('Private company');
  await page.getByTestId('save-manual').click();
  await expect.poll(() => rows.NuLl.length).toBe(1);
  expect(rows.boywithdragons).toHaveLength(0);
  await page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByText('Mapped tab:')).toBeVisible();
  await page.getByRole('button', { name: 'Logout' }).first().click();
  await expect(page.getByRole('navigation', { name: 'Primary navigation' })).toHaveCount(0);
  await signIn(page, 'boywithdragons', 'TestPass1!');
  await expect(page.getByTestId('empty-dashboard')).toBeVisible();
  await expect(page.getByText('Private role')).toHaveCount(0);
  await page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Logout' }).first().click();
  await signIn(page, 'NuLl');
  await expect(page.getByText('Private role').first()).toBeVisible();
});
