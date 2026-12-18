import { expect, test } from '@playwright/test';
import { getAccountFixture, getSessionFixture, loadDemoSignInSeed } from '../../support/demoSignInSeed';

test('Wrong email can recover with the demo account on the same page', { tag: ['@FEAT-001', '@FAC-004'] }, async ({ page }) => {
  const seed = loadDemoSignInSeed();
  const account = getAccountFixture('demo-account-success');
  const wrongEmail = getSessionFixture('session-wrong-email');
  const correctPair = getSessionFixture('session-correct-pair');
  let rejectionStatus: number | undefined;
  let recoveryStatus: number | undefined;

  await test.step('Given an invited reviewer is on the login page with the demo password entered', async () => {
    await page.goto(seed.routes.login);
    await expect(page.getByText(account.expected.displayedPassword, { exact: true })).toBeVisible();
    await page.getByLabel('Password').fill(account.expected.displayedPassword);
  });

  await test.step('When the reviewer changes the email to another valid email address', async () => {
    await page.getByLabel('Email').fill(wrongEmail.request.email);
  });

  await test.step('And the reviewer selects Sign in', async () => {
    const signInResponse = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return url.pathname === wrongEmail.path && response.request().method() === wrongEmail.method;
    });

    await page.getByRole('button', { name: seed.uiExpectations.signInButton }).click();

    const response = await signInResponse;
    rejectionStatus = response.status();
  });

  await test.step('Then sign-in is rejected with a short credential error', async () => {
    expect(rejectionStatus).toBe(wrongEmail.response?.status);
    await expect(page.getByRole('alert')).toHaveText(String(wrongEmail.expected.message));
  });

  await test.step('And the reviewer remains on the login page', async () => {
    await expect(page).toHaveURL(new RegExp(`${wrongEmail.expected.remainingPath}$`));
  });

  await test.step('When the reviewer chooses Use demo account', async () => {
    await page.getByRole('button', { name: seed.uiExpectations.useDemoAccountButton }).click();
  });

  await test.step('And the reviewer selects Sign in again', async () => {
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

test('Wrong password can recover with the demo account on the same page', { tag: ['@FEAT-001', '@FAC-004'] }, async ({ page }) => {
  const seed = loadDemoSignInSeed();
  const account = getAccountFixture('demo-account-success');
  const wrongPassword = getSessionFixture('session-wrong-password');
  const correctPair = getSessionFixture('session-correct-pair');
  let rejectionStatus: number | undefined;
  let recoveryStatus: number | undefined;

  await test.step('Given an invited reviewer is on the login page with the demo email entered', async () => {
    await page.goto(seed.routes.login);
    await expect(page.getByText(account.expected.displayedEmail)).toBeVisible();
    await page.getByLabel('Email').fill(account.expected.displayedEmail);
  });

  await test.step('When the reviewer changes the password to a different value', async () => {
    await page.getByLabel('Password').fill(wrongPassword.request.password);
  });

  await test.step('And the reviewer selects Sign in', async () => {
    const signInResponse = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return url.pathname === wrongPassword.path && response.request().method() === wrongPassword.method;
    });

    await page.getByRole('button', { name: seed.uiExpectations.signInButton }).click();

    const response = await signInResponse;
    rejectionStatus = response.status();
  });

  await test.step('Then sign-in is rejected with a short credential error', async () => {
    expect(rejectionStatus).toBe(wrongPassword.response?.status);
    await expect(page.getByRole('alert')).toHaveText(String(wrongPassword.expected.message));
  });

  await test.step('And the reviewer remains on the login page', async () => {
    await expect(page).toHaveURL(new RegExp(`${wrongPassword.expected.remainingPath}$`));
  });

  await test.step('When the reviewer chooses Use demo account', async () => {
    await page.getByRole('button', { name: seed.uiExpectations.useDemoAccountButton }).click();
  });

  await test.step('And the reviewer selects Sign in again', async () => {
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
