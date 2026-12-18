import { expect, test } from '@playwright/test';

import { expectNoSampleHome, getHomeFixture, loadDemoHomeSeed } from '../../support/demoHomeSeed';

test('Unsigned invited reviewer is returned to login from home', { tag: ['@FEAT-002', '@FAC-002'] }, async ({ page }) => {
  const seed = loadDemoHomeSeed();
  const unauthorized = getHomeFixture('home-unauthorized-no-orders');
  let homeResponseStatus: number | undefined;
  let homeResponseBody: unknown;

  await test.step('Given an invited reviewer has not signed in to the app', async () => {
    await page.context().clearCookies();
  });

  await test.step('When the reviewer opens the home page', async () => {
    await page.goto(seed.routes.home);
  });

  await test.step('Then the reviewer is returned to the login page', async () => {
    await expect(page).toHaveURL(new RegExp(`${unauthorized.expected.destination}$`));
  });

  await test.step('When the home data is requested for that reviewer', async () => {
    const response = await page.request.get(unauthorized.path);

    homeResponseStatus = response.status();
    homeResponseBody = await response.json();
  });

  await test.step('Then the request reports unauthorized', async () => {
    expect(homeResponseStatus).toBe(unauthorized.response?.status);
    expect(homeResponseBody).toEqual(unauthorized.response?.body);
  });

  await test.step('And no fictional orders are returned', async () => {
    expect((homeResponseBody as { orders?: unknown[] }).orders ?? []).toHaveLength(Number(unauthorized.expected.orderCount));
    await expectNoSampleHome(page);
  });
});
