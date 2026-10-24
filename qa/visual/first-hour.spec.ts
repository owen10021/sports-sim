import { expect, test } from '@playwright/test';

async function stableShot(page: import('@playwright/test').Page, name: string) {
  await page.evaluate(() => document.fonts.ready);
  const overflow = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    document: document.documentElement.scrollWidth,
  }));
  expect(
    overflow.document,
    `${name} must not horizontally overflow the iPhone viewport`,
  ).toBeLessThanOrEqual(overflow.viewport);
  await expect(page).toHaveScreenshot(name, { fullPage: true });
}

async function openTab(
  page: import('@playwright/test').Page,
  label: 'Team' | 'League' | 'Career',
  path: string,
) {
  await page.getByText(label, { exact: true }).last().click();
  await expect(page).toHaveURL(new RegExp(`${path}(?:$|\\?)`));
}

test('first-hour shell renders deterministically from onboarding through primary workspaces', async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.goto('/', { waitUntil: 'domcontentloaded', timeout: 60_000 });

  const skipSting = page.getByRole('button', { name: /Islaria presents/ });
  await expect(skipSting).toBeVisible({ timeout: 15_000 });
  await skipSting.click();
  await expect(page.getByText('Take the job')).toBeVisible({ timeout: 15_000 });
  await stableShot(page, '01-welcome.png');

  await page.getByText('Set up my office').click();
  await expect(page.getByText('How much help?')).toBeVisible();
  await stableShot(page, '02-guidance.png');

  await page.getByText('Choose a club').click();
  await expect(page.getByText('Choose your club')).toBeVisible();
  await stableShot(page, '03-club-selection.png');

  const takeOver = page.getByText(/^Take over /);
  await expect(takeOver).toBeVisible();
  await takeOver.click();

  await expect(page).toHaveURL(/\/today(?:$|\?)/, { timeout: 30_000 });
  await stableShot(page, '04-today.png');
  await expect(page.getByTestId('franchise-hero')).toHaveScreenshot(
    '04b-today-club-identity.png',
  );

  await openTab(page, 'Team', '/team');
  await stableShot(page, '05-team.png');

  // Exercise one real player drill-down and one legacy football-operations route.
  // These are high-risk recovery seams: roster -> person and new shell -> hidden Front Office.
  await page
    .getByRole('button', { name: /age \d+.*roster.*availability/i })
    .first()
    .click();
  await expect(page).toHaveURL(/\/team\/player\//);
  await stableShot(page, '05b-player-profile.png');
  await page.goBack();
  await expect(page).toHaveURL(/\/team(?:$|\?)/);
  await page.getByText('Today', { exact: true }).last().click();
  await expect(page).toHaveURL(/\/today(?:$|\?)/);

  await page.getByText('Trade center', { exact: true }).click();
  await expect(page).toHaveURL(/\/front-office\/trade(?:$|\?)/);
  await stableShot(page, '05c-trade-workspace.png');
  await page.goBack();
  await expect(page).toHaveURL(/\/today(?:$|\?)/);

  await openTab(page, 'League', '/league');
  await stableShot(page, '06-league.png');

  // R2A identity review must exercise the real club and persistent-person surfaces,
  // not only the League overview shell.
  await page.getByRole('tab', { name: 'Teams' }).click();
  await expect(page).toHaveURL(/\/league\/teams(?:$|\?)/);
  await stableShot(page, '06b-league-teams.png');

  // Open a real club detail so human review covers mark + club presentation together.
  await page.getByRole('button').filter({ hasText: /.+/ }).first().click();
  await expect(page).toHaveURL(/\/league\/team\//);
  await stableShot(page, '06e-league-team-detail.png');
  await page.goBack();
  await expect(page).toHaveURL(/\/league\/teams(?:$|\?)/);

  await page.getByRole('button', { name: 'More League sections' }).click();
  await page.getByRole('tab', { name: 'People' }).click();
  await expect(page).toHaveURL(/\/league\/people(?:$|\?)/);
  await stableShot(page, '06c-league-people.png');

  await page.getByRole('tab', { name: 'Transactions' }).click();
  await expect(page).toHaveURL(/\/league\/transactions(?:$|\?)/);
  await stableShot(page, '06d-league-transactions.png');

  await openTab(page, 'Career', '/career');
  await stableShot(page, '07-career.png');
  expect(
    pageErrors,
    'first-hour journey must not raise browser page errors',
  ).toEqual([]);
});
