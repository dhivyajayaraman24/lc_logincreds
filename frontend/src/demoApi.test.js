import {
  createDemoSession,
  deleteDemoSession,
  fetchDemoAccount,
  fetchDemoHome,
} from './demoApi.js';

beforeEach(() => {
  globalThis.fetch = jest.fn();
});

test('uses same-origin relative routes for account and session requests', async () => {
  // feature_id=FEAT-001; run_id=acb74594ce2448ea90fd6b38e965f213;
  // task_id=TASK-002; AC-003 verifies no absolute URLs are used and the
  // session request is JSON over the relative POST endpoint.
  const account = {
    label: 'Demo only',
    email: 'reviewer@example.test',
    password: 'shared-pass',
  };
  fetch
    .mockResolvedValueOnce({
      ok: true,
      json: jest.fn().mockResolvedValue(account),
    })
    .mockResolvedValueOnce({ status: 204 });

  await expect(fetchDemoAccount()).resolves.toEqual(account);
  await createDemoSession({
    email: account.email,
    password: account.password,
  });

  expect(fetch).toHaveBeenNthCalledWith(1, '/api/demo/account', {
    method: 'GET',
    headers: {
      Accept: 'application/json',
    },
    credentials: 'same-origin',
  });
  expect(fetch).toHaveBeenNthCalledWith(2, '/api/demo/session', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    credentials: 'same-origin',
    body: JSON.stringify({
      email: account.email,
      password: account.password,
    }),
  });
});

test('uses relative home and sign-out endpoints with retryable response handling', async () => {
  // feature_id=FEAT-001; run_id=2f71b41d8b6a42eba581c04467fa1569;
  // task_id=TASK-002; AC-003 and AC-004 verify home data is fetched from the
  // relative API and sign-out sends a JSON DELETE with no request body.
  const homeData = {
    sampleLabel: 'Sample data',
    orders: [
      { order: 'DEMO-104', status: 'Completed', amountCents: 12800 },
    ],
  };
  const signal = new AbortController().signal;
  fetch
    .mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: jest.fn().mockResolvedValue(homeData),
    })
    .mockResolvedValueOnce({ status: 204 });

  await expect(fetchDemoHome({ signal })).resolves.toEqual({
    status: 200,
    data: homeData,
  });
  await deleteDemoSession();

  expect(fetch).toHaveBeenNthCalledWith(1, '/api/demo/home', {
    method: 'GET',
    headers: {
      Accept: 'application/json',
    },
    credentials: 'same-origin',
    signal,
  });
  expect(fetch).toHaveBeenNthCalledWith(2, '/api/demo/session', {
    method: 'DELETE',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    credentials: 'same-origin',
  });
});
