import { expect, type BrowserContext, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { getAccountFixture, loadDemoSignInSeed } from './demoSignInSeed';

type DemoOrder = {
  order: string;
  status: string;
  amountCents: number;
};

type HomeFixture = {
  method: 'GET';
  path: string;
  response?: {
    status: number;
    body: {
      sampleLabel?: string;
      orders?: DemoOrder[];
      code?: string;
      message?: string;
    };
  };
  responses?: Array<{
    status: number;
    body: {
      sampleLabel?: string;
      orders?: DemoOrder[];
      code?: string;
      message?: string;
    };
  }>;
  expected: Record<string, string | number | string[]>;
};

type SignOutFixture = {
  method: 'DELETE';
  path: string;
  response?: {
    status: number;
    body: null;
  };
  responses?: Array<{
    status: number;
    body: Record<string, string> | null;
  }>;
  expected: Record<string, string | boolean>;
};

type DemoHomeSeed = {
  feature: string;
  routes: {
    login: string;
    home: string;
  };
  homeFixtures: Record<string, HomeFixture>;
  signOutFixtures: Record<string, SignOutFixture>;
  loginExpectations: {
    accountLabel: string;
    signedOutConfirmation: string;
    hostCheckInPromptAfterAppSignIn: boolean;
  };
  scenarios: Record<string, string[]>;
};

const seedPath = path.resolve(__dirname, '../fixtures/feat-002-demo-home-and-sign-out.seed.json');
const demoCookieName = 'demo_session';

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function loadDemoHomeSeed(): DemoHomeSeed {
  return JSON.parse(readFileSync(seedPath, 'utf8')) as DemoHomeSeed;
}

export function getHomeFixture(id: string): HomeFixture {
  const fixture = loadDemoHomeSeed().homeFixtures[id];

  if (!fixture) {
    throw new Error(`Missing home fixture ${id}`);
  }

  return fixture;
}

export function getSignOutFixture(id: string): SignOutFixture {
  const fixture = loadDemoHomeSeed().signOutFixtures[id];

  if (!fixture) {
    throw new Error(`Missing sign-out fixture ${id}`);
  }

  return fixture;
}

export async function signInWithDisplayedDemoAccount(page: Page) {
  const signInSeed = loadDemoSignInSeed();

  await page.goto(signInSeed.routes.login);
  await expect(page.getByRole('button', { name: signInSeed.uiExpectations.useDemoAccountButton })).toBeEnabled();
  await page.getByRole('button', { name: signInSeed.uiExpectations.useDemoAccountButton }).click();
  await page.getByRole('button', { name: signInSeed.uiExpectations.signInButton }).click();
  await expect(page).toHaveURL(new RegExp(`${signInSeed.routes.home}$`));
}

export async function expectSampleHome(page: Page, fixture = getHomeFixture('home-success-sample-orders')) {
  const body = fixture.response?.body;
  const orders = body?.orders ?? [];

  await expect(page.getByText(String(body?.sampleLabel), { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Sample orders' })).toBeVisible();

  for (const order of orders) {
    const amount = (order.amountCents / 100).toFixed(2);
    const rowName = new RegExp(
      `${escapeRegExp(order.order)}\\s+${escapeRegExp(order.status)}\\s+${escapeRegExp(amount)}`,
    );

    await expect(page.getByRole('row', { name: rowName })).toBeVisible();
  }
}

export async function expectNoSampleHome(page: Page, fixture = getHomeFixture('home-success-sample-orders')) {
  const orders = fixture.response?.body.orders ?? [];

  await expect(page.getByText(String(fixture.response?.body.sampleLabel), { exact: true })).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Sample orders' })).toBeHidden();

  for (const order of orders) {
    await expect(page.getByText(order.order, { exact: true })).toBeHidden();
  }
}

export async function expectDemoAccountVisible(page: Page) {
  const account = getAccountFixture('demo-account-success');

  await expect(page.getByText(account.expected.displayedLabel)).toBeVisible();
  await expect(page.getByText(account.expected.displayedEmail)).toBeVisible();
  await expect(page.getByText(account.expected.displayedPassword, { exact: true })).toBeVisible();
}

export async function addSyntheticDemoCookie(context: BrowserContext, baseURL: string, value: string) {
  const cookieURL = new URL(baseURL);

  await context.addCookies([
    {
      name: demoCookieName,
      value,
      domain: cookieURL.hostname,
      path: '/',
      secure: true,
      httpOnly: true,
      sameSite: 'Lax',
    },
  ]);
}

export async function hasDemoCookie(context: BrowserContext) {
  const cookies = await context.cookies();

  return cookies.some((cookie) => cookie.name === demoCookieName);
}

export async function deleteDemoSessionFromBrowser(page: Page) {
  return page.evaluate(async () => {
    const response = await fetch('/api/demo/session', {
      method: 'DELETE',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      credentials: 'same-origin',
    });

    return {
      status: response.status,
      body: await response.text(),
    };
  });
}
