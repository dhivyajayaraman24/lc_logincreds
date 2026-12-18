import { expect, test } from '@playwright/test';
import { getHealthCheck } from '../../support/foundationSeed';

test('Backend health reports ok', { tag: ['@FEAT-000', '@FAC-001'] }, async ({ page }) => {
  const health = getHealthCheck('FAC-001');
  let responseBody: unknown;
  let responseStatus: number | undefined;

  await test.step('Given the backend is running', async () => {
    const response = await page.request.get(`http://127.0.0.1:8000${health.routePath}`);
    responseStatus = response.status();
    responseBody = await response.json();
  });

  await test.step('When a client requests the health endpoint', async () => {
    expect(responseStatus).toBe(health.expected.status);
  });

  await test.step('Then it receives a successful response reporting ok', async () => {
    expect(responseBody).toEqual(health.expected.body);
  });
});
