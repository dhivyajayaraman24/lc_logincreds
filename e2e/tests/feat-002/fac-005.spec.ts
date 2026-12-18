import { expect, test } from '@playwright/test';

import { expectNoSampleHome, expectSampleHome, getHomeFixture, getSignOutFixture, loadDemoHomeSeed, signInWithDisplayedDemoAccount } from '../../support/demoHomeSeed';

test('App sign-out affects only the current browser profile', { tag: ['@FEAT-002', '@FAC-005'] }, async ({ browser, baseURL }) => {
  const seed = loadDemoHomeSeed();
  const unauthorized = getHomeFixture('home-unauthorized-no-orders');
  const signOut = getSignOutFixture('sign-out-success');
  const currentContext = await browser.newContext({ baseURL });
  const otherContext = await browser.newContext({ baseURL });
  const currentPage = await currentContext.newPage();
  const otherPage = await otherContext.newPage();

  try {
    await test.step('Given one invited reviewer is signed in to the app in the current browser', async () => {
      await signInWithDisplayedDemoAccount(currentPage);
      await expectSampleHome(currentPage);
    });

    await test.step('And another invited reviewer is signed in to the app in a different browser', async () => {
      await signInWithDisplayedDemoAccount(otherPage);
      await expectSampleHome(otherPage);
    });

    await test.step('When the current browser signs out of the app', async () => {
      const signOutResponse = currentPage.waitForResponse((response) => {
        const url = new URL(response.url());
        return url.pathname === signOut.path && response.request().method() === signOut.method;
      });

      await currentPage.getByRole('button', { name: 'Sign out' }).click();
      await expect((await signOutResponse).status()).toBe(signOut.response?.status);
    });

    await test.step('And the current browser opens the home page again', async () => {
      await currentPage.goto(seed.routes.home);
    });

    await test.step('Then the current browser is returned to the login page', async () => {
      await expect(currentPage).toHaveURL(new RegExp(`${unauthorized.expected.destination}$`));
    });

    await test.step('And no sample home content is shown in the current browser', async () => {
      await expectNoSampleHome(currentPage);
    });

    await test.step('When the other browser opens the home page', async () => {
      await otherPage.goto(seed.routes.home);
    });

    await test.step('Then the other reviewer still sees the Sample data label', async () => {
      await expect(otherPage.getByText('Sample data', { exact: true })).toBeVisible();
    });

    await test.step('And the other reviewer still sees the three fictional sample orders', async () => {
      await expectSampleHome(otherPage);
    });
  } finally {
    await currentContext.close();
    await otherContext.close();
  }
});
