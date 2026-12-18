import { expect, test } from '@playwright/test';
import { getHealthCheck, getLoginShellCheck } from '../../support/foundationSeed';

test('Isolated development login shell and health are available', { tag: ['@FEAT-000', '@FAC-002'] }, async ({ page }) => {
  const loginShell = getLoginShellCheck('FAC-002');
  const health = getHealthCheck('FAC-002');
  let healthBody: unknown;
  let healthStatus: number | undefined;

  await test.step('Given both processes are running in isolated development', async () => {
    const response = await page.request.get(health.routePath);
    healthStatus = response.status();
    healthBody = await response.json();
  });

  await test.step('When a reviewer opens the login route and requests health on that origin', async () => {
    await page.goto(loginShell.routePath);

    const response = await page.request.get(loginShell.expected.health.routePath);
    healthStatus = response.status();
    healthBody = await response.json();
  });

  await test.step('Then the login shell is visible and health reports ok', async () => {
    await expect(page.getByRole('heading', { name: loginShell.expected.shellTitle })).toBeVisible();
    expect(healthStatus).toBe(loginShell.expected.health.status);
    expect(healthBody).toEqual(loginShell.expected.health.body);
  });
});
