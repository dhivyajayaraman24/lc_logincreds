import { expect, test } from '@playwright/test';

import { expectNoSampleHome, expectSampleHome, getHomeFixture, getSignOutFixture, loadDemoHomeSeed, signInWithDisplayedDemoAccount } from '../../support/demoHomeSeed';

test('Unavailable home data can be retried safely', { tag: ['@FEAT-002', '@FAC-006'] }, async ({ page }) => {
  const seed = loadDemoHomeSeed();
  const unavailable = getHomeFixture('home-unavailable-then-success');
  let isHomeAvailable = false;

  await test.step('Given an invited reviewer is signed in to the app', async () => {
    await signInWithDisplayedDemoAccount(page);
  });

  await test.step('And the home data is unavailable', async () => {
    await page.route(`**${unavailable.path}`, async (route) => {
      if (!isHomeAvailable) {
        const response = unavailable.responses?.[0];

        await route.fulfill({
          status: response?.status,
          contentType: 'application/json',
          body: JSON.stringify(response?.body),
        });
        return;
      }

      await route.continue();
    });
  });

  await test.step('When the reviewer opens the home page', async () => {
    await page.goto(seed.routes.home);
  });

  await test.step('Then safe feedback is shown with Retry', async () => {
    await expect(page.getByRole('alert')).toContainText(String(unavailable.expected.message));
    await expect(page.getByRole('button', { name: String(unavailable.expected.retryLabel) })).toBeVisible();
  });

  await test.step('And no fictional orders are shown', async () => {
    await expectNoSampleHome(page);
  });

  await test.step('When the reviewer chooses Retry after the home data is available', async () => {
    isHomeAvailable = true;
    await page.getByRole('button', { name: String(unavailable.expected.retryLabel) }).click();
  });

  await test.step('Then the Sample data label is shown', async () => {
    await expect(page.getByText('Sample data', { exact: true })).toBeVisible();
  });

  await test.step('And the three fictional sample orders are shown', async () => {
    await expectSampleHome(page, getHomeFixture('home-success-sample-orders'));
  });
});

test('Failed sign-out waits for explicit retry before success', { tag: ['@FEAT-002', '@FAC-006'] }, async ({ page }) => {
  const seed = loadDemoHomeSeed();
  const signOut = getSignOutFixture('sign-out-unavailable-then-success');
  let signOutAttempts = 0;
  let failedSignOutStatus: number | undefined;
  let successfulSignOutStatus: number | undefined;

  await page.route(`**${signOut.path}`, async (route) => {
    if (route.request().method() !== signOut.method) {
      await route.continue();
      return;
    }

    signOutAttempts += 1;

    if (signOutAttempts === 1) {
      const response = signOut.responses?.[0];

      await route.fulfill({
        status: response?.status,
        contentType: 'application/json',
        body: JSON.stringify(response?.body),
      });
      return;
    }

    await route.continue();
  });

  await test.step('Given an invited reviewer is signed in to the app and can see the sample home', async () => {
    await signInWithDisplayedDemoAccount(page);
    await expectSampleHome(page);
  });

  await test.step('And sign-out is unavailable', async () => {
    expect(signOutAttempts).toBe(0);
  });

  await test.step('When the reviewer selects Sign out', async () => {
    const signOutResponse = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return url.pathname === signOut.path && response.request().method() === signOut.method;
    });

    await page.getByRole('button', { name: 'Sign out' }).click();

    failedSignOutStatus = (await signOutResponse).status();
  });

  await test.step('Then the reviewer remains on the home page', async () => {
    expect(failedSignOutStatus).toBe(signOut.responses?.[0].status);
    await expect(page).toHaveURL(new RegExp(`${seed.routes.home}$`));
  });

  await test.step('And a safe sign-out error is shown with retry available', async () => {
    await expect(page.getByRole('alert')).toHaveText(String(signOut.expected.message));
    await expect(page.getByRole('button', { name: 'Sign out' })).toBeEnabled();
  });

  await test.step('And no signed-out confirmation is shown', async () => {
    await expect(page.getByText('You’re signed out of the demo.')).toBeHidden();
  });

  await test.step('When the reviewer selects Sign out again after sign-out is available', async () => {
    const signOutResponse = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return url.pathname === signOut.path && response.request().method() === signOut.method;
    });

    await page.getByRole('button', { name: 'Sign out' }).click();

    successfulSignOutStatus = (await signOutResponse).status();
  });

  await test.step('Then the reviewer returns to the login page', async () => {
    expect(successfulSignOutStatus).toBe(signOut.responses?.[1].status);
    await expect(page).toHaveURL(new RegExp(`${signOut.expected.destinationAfterRetry}$`));
  });

  await test.step('And a signed-out confirmation is shown', async () => {
    await expect(page.getByRole('status')).toHaveText('You’re signed out of the demo.');
  });
});
