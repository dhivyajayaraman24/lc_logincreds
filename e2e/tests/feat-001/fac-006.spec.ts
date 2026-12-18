import { expect, test } from '@playwright/test';
import { getAccountFixture, getSessionFixture, loadDemoSignInSeed } from '../../support/demoSignInSeed';

test('Unavailable demo account can be loaded again', { tag: ['@FEAT-001', '@FAC-006'] }, async ({ page }) => {
  const seed = loadDemoSignInSeed();
  const unavailable = getAccountFixture('demo-account-unavailable');
  const available = getAccountFixture('demo-account-success');
  let isAccountAvailable = false;

  await page.route(`**${unavailable.path}`, async (route) => {
    if (!isAccountAvailable) {
      await route.fulfill({
        status: unavailable.response.status,
        contentType: 'application/json',
        body: JSON.stringify(unavailable.response.body),
      });
      return;
    }

    await route.continue();
  });

  await test.step('Given an invited reviewer opens the login page while the demo account is unavailable', async () => {
    await page.goto(seed.routes.login);
  });

  await test.step('Then a safe loading error is shown with Retry', async () => {
    await expect(page.getByRole('alert')).toContainText(unavailable.expected.message);
    await expect(page.getByRole('button', { name: unavailable.expected.retryLabel })).toBeVisible();
  });

  await test.step('When the reviewer chooses Retry after the account becomes available', async () => {
    isAccountAvailable = true;
    await page.getByRole('button', { name: unavailable.expected.retryLabel }).click();
  });

  await test.step('Then the Demo only email and password are displayed exactly as provided by the runtime account', async () => {
    await expect(page.getByText(available.expected.displayedLabel)).toBeVisible();
    await expect(page.getByText(available.expected.displayedEmail)).toBeVisible();
    await expect(page.getByText(available.expected.displayedPassword, { exact: true })).toBeVisible();
  });
});

test('Failed sign-in can be explicitly submitted again', { tag: ['@FEAT-001', '@FAC-006'] }, async ({ page }) => {
  const seed = loadDemoSignInSeed();
  const account = getAccountFixture('demo-account-success');
  const unavailable = getSessionFixture('session-service-unavailable');
  const correctPair = getSessionFixture('session-correct-pair');
  let signInAttempts = 0;
  let unavailableStatus: number | undefined;
  let recoveryStatus: number | undefined;

  await page.route(`**${unavailable.path}`, async (route) => {
    if (route.request().method() !== unavailable.method) {
      await route.continue();
      return;
    }

    signInAttempts += 1;

    if (signInAttempts === 1) {
      await route.fulfill({
        status: unavailable.response?.status,
        contentType: 'application/json',
        body: JSON.stringify(unavailable.response?.body),
      });
      return;
    }

    await route.continue();
  });

  await test.step('Given an invited reviewer is on the login page with valid demo credentials entered', async () => {
    await page.goto(seed.routes.login);
    await expect(page.getByText(account.expected.displayedEmail)).toBeVisible();
    await page.getByLabel('Email').fill(account.expected.displayedEmail);
    await page.getByLabel('Password').fill(account.expected.displayedPassword);
  });

  await test.step('When the sign-in service is unavailable', async () => {
    expect(signInAttempts).toBe(0);
  });

  await test.step('And the reviewer selects Sign in', async () => {
    const signInResponse = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return url.pathname === unavailable.path && response.request().method() === unavailable.method;
    });

    await page.getByRole('button', { name: seed.uiExpectations.signInButton }).click();

    const response = await signInResponse;
    unavailableStatus = response.status();
  });

  await test.step('Then a safe sign-in error is shown', async () => {
    expect(unavailableStatus).toBe(unavailable.response?.status);
    await expect(page.getByRole('alert')).toHaveText(String(unavailable.expected.message));
    await expect(page).toHaveURL(new RegExp(`${unavailable.expected.remainingPath}$`));
  });

  await test.step('When the reviewer selects Sign in again after the service becomes available', async () => {
    const signInResponse = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return url.pathname === correctPair.path && response.request().method() === correctPair.method;
    });

    await page.getByRole('button', { name: seed.uiExpectations.signInButton }).click();

    const response = await signInResponse;
    recoveryStatus = response.status();
  });

  await test.step('Then sign-in succeeds', async () => {
    expect(recoveryStatus).toBe(correctPair.response?.status);
    await expect(page).toHaveURL(new RegExp(`${seed.routes.home}$`));
  });

  await test.step('And the browser navigates to the home destination', async () => {
    await expect(page).toHaveURL(new RegExp(`${seed.routes.home}$`));
  });
});
