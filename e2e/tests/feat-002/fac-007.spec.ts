import { expect, test } from '@playwright/test';

import { addSyntheticDemoCookie, deleteDemoSessionFromBrowser, getSignOutFixture, hasDemoCookie, loadDemoHomeSeed } from '../../support/demoHomeSeed';

test('Repeated sign-out succeeds after the app session is already gone', { tag: ['@FEAT-002', '@FAC-007'] }, async ({ page, baseURL }) => {
  const seed = loadDemoHomeSeed();
  const signOut = getSignOutFixture('sign-out-already-gone');
  let signOutResult: { status: number; body: string } | undefined;

  await test.step('Given an invited reviewer has already lost the app session', async () => {
    await page.goto(seed.routes.login);
    await addSyntheticDemoCookie(page.context(), String(baseURL), 'stale-app-session');
    expect(await hasDemoCookie(page.context())).toBe(true);
  });

  await test.step('When sign-out is requested again', async () => {
    signOutResult = await deleteDemoSessionFromBrowser(page);
  });

  await test.step('Then sign-out succeeds without a response body', async () => {
    expect(signOutResult?.status).toBe(signOut.response?.status);
    expect(signOutResult?.body).toBe('');
  });

  await test.step('And the app cookie is cleared', async () => {
    expect(await hasDemoCookie(page.context())).toBe(false);
  });
});
