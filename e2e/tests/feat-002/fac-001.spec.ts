import { expect, test } from '@playwright/test';

import { expectSampleHome, getHomeFixture, loadDemoHomeSeed, signInWithDisplayedDemoAccount } from '../../support/demoHomeSeed';

test('Owner and developer see the same sample home after sign-in', { tag: ['@FEAT-002', '@FAC-001'] }, async ({ browser, baseURL }) => {
  const seed = loadDemoHomeSeed();
  const fixture = getHomeFixture('home-success-sample-orders');
  const ownerContext = await browser.newContext({ baseURL });
  const developerContext = await browser.newContext({ baseURL });
  const ownerPage = await ownerContext.newPage();
  const developerPage = await developerContext.newPage();

  try {
    await test.step('Given the business owner has signed in with the displayed demo account', async () => {
      await signInWithDisplayedDemoAccount(ownerPage);
    });

    await test.step('And the developer has signed in with the displayed demo account', async () => {
      await signInWithDisplayedDemoAccount(developerPage);
    });

    await test.step('When each reviewer opens the home page', async () => {
      await ownerPage.goto(seed.routes.home);
      await developerPage.goto(seed.routes.home);
    });

    await test.step('Then each reviewer sees the Sample data label', async () => {
      await expect(ownerPage.getByText(String(fixture.response?.body.sampleLabel), { exact: true })).toBeVisible();
      await expect(developerPage.getByText(String(fixture.response?.body.sampleLabel), { exact: true })).toBeVisible();
    });

    await test.step('And each reviewer sees the same three fictional sample orders', async () => {
      await expectSampleHome(ownerPage, fixture);
      await expectSampleHome(developerPage, fixture);
      expect(fixture.response?.body.orders).toHaveLength(Number(fixture.expected.orderCount));
    });

    await test.step('And one of the visible fictional orders is pending', async () => {
      const pendingOrders = fixture.response?.body.orders?.filter((order) => order.status === 'Pending') ?? [];

      expect(pendingOrders).toHaveLength(Number(fixture.expected.pendingOrderCount));
      await expect(ownerPage.getByText(pendingOrders[0].order, { exact: true })).toBeVisible();
      await expect(ownerPage.getByText('Pending', { exact: true })).toBeVisible();
      await expect(developerPage.getByText(pendingOrders[0].order, { exact: true })).toBeVisible();
      await expect(developerPage.getByText('Pending', { exact: true })).toBeVisible();
    });
  } finally {
    await ownerContext.close();
    await developerContext.close();
  }
});
