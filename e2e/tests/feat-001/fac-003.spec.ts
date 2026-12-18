import { expect, test } from '@playwright/test';
import { getAccountFixture, getSessionFixture, loadDemoSignInSeed } from '../../support/demoSignInSeed';

test('Manual demo credentials sign in successfully', { tag: ['@FEAT-001', '@FAC-003'] }, async ({ page }) => {
  const seed = loadDemoSignInSeed();
  const account = getAccountFixture('demo-account-success');
  const session = getSessionFixture('session-correct-pair');
  let signInStatus: number | undefined;
  let signInBody: unknown;

  await test.step('Given an invited reviewer is on the login page with the demo account visible', async () => {
    await page.goto(seed.routes.login);
    await expect(page.getByText(account.expected.displayedEmail)).toBeVisible();
    await expect(page.getByText(account.expected.displayedPassword, { exact: true })).toBeVisible();
  });

  await test.step('When the reviewer types the displayed demo email and password', async () => {
    await page.getByLabel('Email').fill(account.expected.displayedEmail);
    await page.getByLabel('Password').fill(account.expected.displayedPassword);
  });

  await test.step('And the reviewer selects Sign in', async () => {
    const signInResponse = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return url.pathname === session.path && response.request().method() === session.method;
    });

    await page.getByRole('button', { name: seed.uiExpectations.signInButton }).click();

    const response = await signInResponse;
    signInStatus = response.status();
    signInBody = response.request().postDataJSON();
  });

  await test.step('Then sign-in succeeds', async () => {
    expect(signInBody).toEqual(session.request);
    expect(signInStatus).toBe(session.response?.status);
    await expect(page).toHaveURL(new RegExp(`${seed.routes.home}$`));
  });

  await test.step('And the browser navigates to the home destination', async () => {
    await expect(page).toHaveURL(new RegExp(`${seed.routes.home}$`));
  });
});

test('Filled demo credentials sign in successfully', { tag: ['@FEAT-001', '@FAC-003'] }, async ({ page }) => {
  const seed = loadDemoSignInSeed();
  const session = getSessionFixture('session-correct-pair');
  let signInStatus: number | undefined;
  let signInBody: unknown;

  await test.step('Given an invited reviewer is on the login page with the demo account available', async () => {
    await page.goto(seed.routes.login);
    await expect(page.getByRole('button', { name: seed.uiExpectations.useDemoAccountButton })).toBeEnabled();
  });

  await test.step('When the reviewer chooses Use demo account', async () => {
    await page.getByRole('button', { name: seed.uiExpectations.useDemoAccountButton }).click();
  });

  await test.step('And the reviewer selects Sign in', async () => {
    const signInResponse = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return url.pathname === session.path && response.request().method() === session.method;
    });

    await page.getByRole('button', { name: seed.uiExpectations.signInButton }).click();

    const response = await signInResponse;
    signInStatus = response.status();
    signInBody = response.request().postDataJSON();
  });

  await test.step('Then sign-in succeeds', async () => {
    expect(signInBody).toEqual(session.request);
    expect(signInStatus).toBe(session.response?.status);
    await expect(page).toHaveURL(new RegExp(`${seed.routes.home}$`));
  });

  await test.step('And the browser navigates to the home destination', async () => {
    await expect(page).toHaveURL(new RegExp(`${seed.routes.home}$`));
  });
});
