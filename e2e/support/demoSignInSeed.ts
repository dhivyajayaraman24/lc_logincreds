import { readFileSync } from 'node:fs';
import path from 'node:path';

type DemoAccountFixture = {
  method: 'GET';
  path: string;
  response: {
    status: number;
    body: {
      label?: string;
      email?: string;
      password?: string;
      code?: string;
      message?: string;
    };
  };
  expected: Record<string, string>;
};

type SessionFixture = {
  method: 'POST';
  path: string;
  request: {
    email: string;
    password: string;
  };
  response?: {
    status: number;
    body: Record<string, string> | null;
  };
  expected: Record<string, string | boolean>;
};

type DemoSignInSeed = {
  feature: string;
  routes: {
    login: string;
    home: string;
  };
  accountFixtures: Record<string, DemoAccountFixture>;
  sessionFixtures: Record<string, SessionFixture>;
  uiExpectations: {
    autofillConfirmation: string;
    signInButton: string;
    useDemoAccountButton: string;
  };
  scenarios: Record<string, string[]>;
};

const seedPath = path.resolve(__dirname, '../fixtures/feat-001-demo-sign-in.seed.json');

export function loadDemoSignInSeed(): DemoSignInSeed {
  return JSON.parse(readFileSync(seedPath, 'utf8')) as DemoSignInSeed;
}

export function getAccountFixture(id: string): DemoAccountFixture {
  const fixture = loadDemoSignInSeed().accountFixtures[id];

  if (!fixture) {
    throw new Error(`Missing account fixture ${id}`);
  }

  return fixture;
}

export function getSessionFixture(id: string): SessionFixture {
  const fixture = loadDemoSignInSeed().sessionFixtures[id];

  if (!fixture) {
    throw new Error(`Missing session fixture ${id}`);
  }

  return fixture;
}
