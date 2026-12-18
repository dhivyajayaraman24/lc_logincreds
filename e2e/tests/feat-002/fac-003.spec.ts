import { expect, test } from '@playwright/test';

import { addSyntheticDemoCookie, expectNoSampleHome, getHomeFixture, loadDemoHomeSeed } from '../../support/demoHomeSeed';

test('Reviewer with stale app session loses home content', { tag: ['@FEAT-002', '@FAC-003'] }, async ({ page, baseURL }) => {
  const seed = loadDemoHomeSeed();
  const unauthorized = getHomeFixture('home-unauthorized-no-orders');
  let homeResponse = page.waitForResponse((response) => {
    const url = new URL(response.url());
    return url.pathname === unauthorized.path && response.request().method() === unauthorized.method;
  });

  await test.step('Given an invited reviewer has a stale app session', async () => {
    await addSyntheticDemoCookie(page.context(), String(baseURL), 'stale-app-session');
  });

  await test.step('And the reviewer is viewing the home page', async () => {
    await page.goto(seed.routes.home);
  });

  await test.step('When the home view requests its data', async () => {
    const response = await homeResponse;

    expect(response.status()).toBe(unauthorized.response?.status);
  });

  await test.step('Then the view clears the sample home content', async () => {
    await expectNoSampleHome(page);
  });

  await test.step('And the reviewer is returned to the login page', async () => {
    await expect(page).toHaveURL(new RegExp(`${unauthorized.expected.destination}$`));
  });
});
