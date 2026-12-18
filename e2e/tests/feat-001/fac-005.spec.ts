import { expect, test } from '@playwright/test';
import { getSessionFixture, loadDemoSignInSeed } from '../../support/demoSignInSeed';

test('Empty email and password are explained without signing in', { tag: ['@FEAT-001', '@FAC-005'] }, async ({ page }) => {
  const seed = loadDemoSignInSeed();
  const fixture = getSessionFixture('session-both-empty');
  let signInRequests = 0;

  page.on('request', (request) => {
    if (request.method() === 'POST' && new URL(request.url()).pathname === fixture.path) {
      signInRequests += 1;
    }
  });

  await test.step('Given an invited reviewer is on the login page', async () => {
    await page.goto(seed.routes.login);
  });

  await test.step('When the reviewer leaves both credential fields empty', async () => {
    await expect(page.getByLabel('Email')).toHaveValue(fixture.request.email);
    await expect(page.getByLabel('Password')).toHaveValue(fixture.request.password);
  });

  await test.step('And the reviewer selects Sign in', async () => {
    await page.getByRole('button', { name: seed.uiExpectations.signInButton }).click();
  });

  await test.step('Then the form asks for both email and password', async () => {
    await expect(page.getByRole('alert')).toHaveText(String(fixture.expected.message));
  });

  await test.step('And no sign-in request is sent', async () => {
    expect(signInRequests).toBe(0);
  });
});

test('Missing email is explained without signing in', { tag: ['@FEAT-001', '@FAC-005'] }, async ({ page }) => {
  const seed = loadDemoSignInSeed();
  const fixture = getSessionFixture('session-email-missing');
  let signInRequests = 0;

  page.on('request', (request) => {
    if (request.method() === 'POST' && new URL(request.url()).pathname === fixture.path) {
      signInRequests += 1;
    }
  });

  await test.step('Given an invited reviewer is on the login page', async () => {
    await page.goto(seed.routes.login);
  });

  await test.step('When the reviewer enters only a password', async () => {
    await page.getByLabel('Password').fill(fixture.request.password);
  });

  await test.step('And the reviewer selects Sign in', async () => {
    await page.getByRole('button', { name: seed.uiExpectations.signInButton }).click();
  });

  await test.step('Then the form asks for an email', async () => {
    await expect(page.getByRole('alert')).toHaveText(String(fixture.expected.message));
  });

  await test.step('And no sign-in request is sent', async () => {
    expect(signInRequests).toBe(0);
  });
});

test('Missing password is explained without signing in', { tag: ['@FEAT-001', '@FAC-005'] }, async ({ page }) => {
  const seed = loadDemoSignInSeed();
  const fixture = getSessionFixture('session-password-missing');
  let signInRequests = 0;

  page.on('request', (request) => {
    if (request.method() === 'POST' && new URL(request.url()).pathname === fixture.path) {
      signInRequests += 1;
    }
  });

  await test.step('Given an invited reviewer is on the login page', async () => {
    await page.goto(seed.routes.login);
  });

  await test.step('When the reviewer enters only an email address', async () => {
    await page.getByLabel('Email').fill(fixture.request.email);
  });

  await test.step('And the reviewer selects Sign in', async () => {
    await page.getByRole('button', { name: seed.uiExpectations.signInButton }).click();
  });

  await test.step('Then the form asks for a password', async () => {
    await expect(page.getByRole('alert')).toHaveText(String(fixture.expected.message));
  });

  await test.step('And no sign-in request is sent', async () => {
    expect(signInRequests).toBe(0);
  });
});

test('Malformed email is explained without signing in', { tag: ['@FEAT-001', '@FAC-005'] }, async ({ page }) => {
  const seed = loadDemoSignInSeed();
  const fixture = getSessionFixture('session-malformed-email');
  let signInRequests = 0;

  page.on('request', (request) => {
    if (request.method() === 'POST' && new URL(request.url()).pathname === fixture.path) {
      signInRequests += 1;
    }
  });

  await test.step('Given an invited reviewer is on the login page', async () => {
    await page.goto(seed.routes.login);
  });

  await test.step('When the reviewer enters an email address that is not valid', async () => {
    await page.getByLabel('Email').fill(fixture.request.email);
  });

  await test.step('And the reviewer enters a password', async () => {
    await page.getByLabel('Password').fill(fixture.request.password);
  });

  await test.step('And the reviewer selects Sign in', async () => {
    await page.getByRole('button', { name: seed.uiExpectations.signInButton }).click();
  });

  await test.step('Then the form asks for a valid email address', async () => {
    await expect(page.getByRole('alert')).toHaveText(String(fixture.expected.message));
  });

  await test.step('And no sign-in request is sent', async () => {
    expect(signInRequests).toBe(0);
  });
});
