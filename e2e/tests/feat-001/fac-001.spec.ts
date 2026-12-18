import { expect, test } from '@playwright/test';
import { getAccountFixture, loadDemoSignInSeed } from '../../support/demoSignInSeed';

test('Invited reviewer sees the runtime demo account values', { tag: ['@FEAT-001', '@FAC-001'] }, async ({ page }) => {
  const seed = loadDemoSignInSeed();
  const account = getAccountFixture('demo-account-success');

  await test.step('Given an invited reviewer opens the login page', async () => {
    await page.goto(seed.routes.login);
  });

  await test.step('When the shared demo account finishes loading', async () => {
    await expect(page.getByText('Loading demo account...')).toBeHidden();
    await expect(page.getByRole('button', { name: seed.uiExpectations.useDemoAccountButton })).toBeEnabled();
  });

  await test.step('Then the Demo only email and password are displayed exactly as provided by the runtime account', async () => {
    await expect(page.getByText(account.expected.displayedLabel)).toBeVisible();
    await expect(page.getByText(account.expected.displayedEmail)).toBeVisible();
    await expect(page.getByText(account.expected.displayedPassword, { exact: true })).toBeVisible();
  });
});
