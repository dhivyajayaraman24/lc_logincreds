import { readFileSync } from 'node:fs';
import path from 'node:path';

type HealthCheck = {
  id: 'health';
  routePath: string;
  expected: {
    status: number;
    body: {
      status: string;
    };
  };
};

type LoginShellCheck = {
  id: 'login-shell';
  routePath: string;
  expected: {
    shellTitle: string;
    health: {
      routePath: string;
      status: number;
      body: {
        status: string;
      };
    };
  };
};

type SeedCheck = HealthCheck | LoginShellCheck;

type FoundationSeed = {
  feature: string;
  checks: Record<string, SeedCheck>;
  scenarios: Record<string, string[]>;
};

const seedPath = path.resolve(__dirname, '../fixtures/feat-000-foundation.seed.json');

export function loadFoundationSeed(): FoundationSeed {
  return JSON.parse(readFileSync(seedPath, 'utf8')) as FoundationSeed;
}

export function scenarioChecks(facId: string): SeedCheck[] {
  const seed = loadFoundationSeed();
  return seed.scenarios[facId].map((checkId) => seed.checks[checkId]);
}

export function getHealthCheck(facId: string): HealthCheck {
  const check = scenarioChecks(facId).find((candidate) => candidate.id === 'health');

  if (!check || check.id !== 'health') {
    throw new Error(`Missing health seed check for ${facId}`);
  }

  return check;
}

export function getLoginShellCheck(facId: string): LoginShellCheck {
  const check = scenarioChecks(facId).find((candidate) => candidate.id === 'login-shell');

  if (!check || check.id !== 'login-shell') {
    throw new Error(`Missing login shell seed check for ${facId}`);
  }

  return check;
}
