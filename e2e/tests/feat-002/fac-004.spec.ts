import { expect, test } from '@playwright/test';

import { expectDemoAccountVisible, expectSampleHome, getSignOutFixture, loadDemoHomeSeed, signInWithDisplayedDemoAccount } from '../../support/demoHomeSeed';
import { loadDemoSignInSeed } from '../../support/demoSignInSeed';

test('Reviewer signs out and signs in again without another host prompt', { tag: ['@FEAT-002', '@FAC-004'] }, async ({ page }) => {
  const seed = loadDemoHomeSeed();
  const signInSeed = loadDemoSignInSeed();
  const signOut = getSignOutFixture('sign-out-success');
  let signOutStatus: number | undefined;

  await test.step('Given an invited reviewer is signed in to the app and can see the sample home', async () => {
    await signInWithDisplayedDemoAccount(page);
    await expectSampleHome(page);
  });

  await test.step('When the reviewer selects Sign out', async () => {
    const signOutResponse = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return url.pathname === signOut.path && response.request().method() === signOut.method;
    });

    await page.getByRole('button', { name: 'Sign out' }).click();

    const response = await signOutResponse;
    signOutStatus = response.status();
  });

  await test.step('Then the reviewer returns to the login page', async () => {
    expect(signOutStatus).toBe(signOut.response?.status);
    await expect(page).toHaveURL(new RegExp(`${signOut.expected.destination}$`));
  });

  await test.step('And the Demo only account is displayed', async () => {
    await expect(page.getByText(String(signOut.expected.accountLabel))).toBeVisible();
    await expectDemoAccountVisible(page);
  });

  await test.step('And a signed-out confirmation is shown', async () => {
    await expect(page.getByRole('status')).toHaveText(String(signOut.expected.signedOutConfirmation));
  });

  await test.step('When the reviewer signs in again with the displayed demo account', async () => {
    await page.getByRole('button', { name: signInSeed.uiExpectations.useDemoAccountButton }).click();
    await page.getByRole('button', { name: signInSeed.uiExpectations.signInButton }).click();
  });

  await test.step('Then the reviewer returns to the home page without another host check-in prompt', async () => {
    await expect(page).toHaveURL(new RegExp(`${seed.routes.home}$`));
    await expect(page.getByText(/host check-in/i)).toBeHidden();
    await expectSampleHome(page);
  });
});
