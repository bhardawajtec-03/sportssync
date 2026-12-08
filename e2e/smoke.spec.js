import { expect, test } from '@playwright/test';

test.describe('SportSync Full-Stack E2E Suite', () => {
  test('full end-to-end flow: landing -> register -> sport reg -> coach eval -> coordinator tournament & result -> admin audit & CSV', async ({ page }) => {
    const consoleErrors = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    const uniqueEmail = `e2e.student.${Date.now()}@college.edu`;

    // 1. Landing loads with real DB stats
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Every Trial, Fixture/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /Register for Sports/i })).toBeVisible();

    // 2. Register new student -> auto-logged into dashboard
    await page.getByRole('link', { name: /Register for Sports/i }).click();
    await expect(page).toHaveURL(/\/register/);
    await page.getByLabel('Full Name').fill('E2E Test Athlete');
    await page.getByLabel('College Email').fill(uniqueEmail);
    await page.getByLabel('Password', { exact: true }).fill('Password123!');
    await page.getByLabel('College ID').fill('CS2026999');
    await page.getByRole('button', { name: /Create Account/i }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    // 3. Student registers for Football
    await page.getByRole('link', { name: 'Sport Registration' }).click();
    await expect(page).toHaveURL(/\/sports/);
    await page.getByRole('button', { name: /Register for Football/i }).click();
    await page.getByRole('button', { name: /Confirm Registration/i }).click();
    await expect(page.getByRole('cell', { name: 'Football' })).toBeVisible();

    // 4. Logout & Login as Coach -> record trial score
    await page.getByRole('button', { name: /Open profile menu/i }).click();
    await page.getByRole('menuitem', { name: /Logout/i }).click();
    await expect(page).toHaveURL(/\/login/);

    await page.getByLabel('College Email').fill('coach@college.edu');
    await page.getByLabel('Password', { exact: true }).fill('Password123!');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    await page.getByRole('link', { name: 'Trials' }).click();
    await expect(page).toHaveURL(/\/trials/);
    await page.getByLabel('Written Feedback').fill('Solid footwork and clean striking in E2E evaluation.');
    await page.getByRole('button', { name: /Save Evaluation/i }).click();
    await expect(page.getByText(/Evaluation saved/i)).toBeVisible();

    // 5. Logout & Login as Coordinator -> create tournament & generate schedule, then enter result on seeded past fixture
    await page.getByRole('button', { name: /Open profile menu/i }).click();
    await page.getByRole('menuitem', { name: /Logout/i }).click();

    await page.getByLabel('College Email').fill('coordinator@college.edu');
    await page.getByLabel('Password', { exact: true }).fill('Password123!');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    await page.getByRole('link', { name: 'Tournaments' }).click();
    await page.getByRole('button', { name: /Create Tournament/i }).click();
    const cupName = `E2E Cup ${Date.now()}`;
    await page.getByLabel('Tournament Name').fill(cupName);
    await page.getByRole('dialog', { name: 'Create Tournament' }).getByRole('button', { name: /^Create$/i }).click();
    await expect(page.getByText(/Created "/i)).toBeVisible();

    await page.locator('article', { hasText: cupName }).getByRole('link', { name: 'Open Tournament' }).click();
    await page.getByRole('button', { name: /Generate Schedule/i }).click();
    await expect(page.getByText(/Schedule generated/i)).toBeVisible();

    // Enter result on the seeded past fixture in Inter-Department Cricket Cup 2026
    await page.getByRole('link', { name: /Back to Tournaments/i }).click();
    await page.locator('article', { hasText: 'Inter-Department Cricket Cup 2026' }).getByRole('link', { name: 'Open Tournament' }).click();
    await page.getByRole('button', { name: /Enter Result/i }).nth(1).click();
    await page.getByRole('button', { name: /Save Result & Update Table/i }).click();
    await expect(page.getByText(/NRR recalculated/i)).toBeVisible();

    // 6. Logout & Login as Admin -> check Audit Log & export CSV
    await page.getByRole('button', { name: /Open profile menu/i }).click();
    await page.getByRole('menuitem', { name: /Logout/i }).click();

    await page.getByLabel('College Email').fill('admin@college.edu');
    await page.getByLabel('Password', { exact: true }).fill('Password123!');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    await page.getByRole('link', { name: 'Admin Analytics' }).click();
    await expect(page).toHaveURL(/\/analytics/);
    await expect(page.getByText(/ENTERED_MATCH_RESULT|EDITED_MATCH_RESULT/i).first()).toBeVisible();

    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /Export CSV/i }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toContain('sportsync-analytics');

    expect(consoleErrors).toEqual([]);
  });
});
