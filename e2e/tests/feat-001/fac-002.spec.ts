import { expect, test } from '@playwright/test';
import { getAccountFixture, loadDemoSignInSeed } from '../../support/demoSignInSeed';

test('Demo account filling stays on the login page', { tag: ['@FEAT-001', '@FAC-002'] }, async ({ page }) => {
  const seed = loadDemoSignInSeed();
  const account = getAccountFixture('demo-account-success');
  let signInRequests = 0;

  page.on('request', (request) => {
    if (request.method() === 'POST' && new URL(request.url()).pathname === '/api/demo/session') {
      signInRequests += 1;
    }
  });

  await test.step('Given an invited reviewer is on the login page with the demo account available', async () => {
    await page.goto(seed.routes.login);
    await expect(page.getByRole('button', { name: seed.uiExpectations.useDemoAccountButton })).toBeEnabled();
  });

  await test.step('When the reviewer chooses Use demo account', async () => {
    await page.getByRole('button', { name: seed.uiExpectations.useDemoAccountButton }).click();
  });

  await test.step('Then the email and password fields are filled with the demo account values', async () => {
    await expect(page.getByLabel('Email')).toHaveValue(account.expected.displayedEmail);
    await expect(page.getByLabel('Password')).toHaveValue(account.expected.displayedPassword);
  });

  await test.step('And a confirmation says the credentials were filled', async () => {
    await expect(page.getByRole('status')).toHaveText(seed.uiExpectations.autofillConfirmation);
  });

  await test.step('And the reviewer remains on the login page without signing in', async () => {
    await expect(page).toHaveURL(new RegExp(`${seed.routes.login}$`));
    expect(signInRequests).toBe(0);
  });
});
