import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import App from './App.jsx';
import {
  createDemoSession,
  deleteDemoSession,
  fetchDemoAccount,
  fetchDemoHome,
  navigateToHome,
  replaceWithLogin,
} from './demoApi.js';

jest.mock('./demoApi.js', () => ({
  createDemoSession: jest.fn(),
  deleteDemoSession: jest.fn(),
  fetchDemoAccount: jest.fn(),
  fetchDemoHome: jest.fn(),
  navigateToHome: jest.fn(),
  replaceWithLogin: jest.fn(),
}));

const demoAccount = {
  label: 'Demo only',
  email: 'reviewer@example.test',
  password: 'shared-pass',
};

function renderLogin(account = demoAccount) {
  fetchDemoAccount.mockResolvedValueOnce(account);
  render(<App />);
}

beforeEach(() => {
  jest.clearAllMocks();
  window.history.replaceState(null, '', '/login');
});

test('renders the prototype-aligned private preview login shell', async () => {
  renderLogin();

  expect(
    screen.getByRole('link', { name: 'Private Demo Login' }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('link', { name: 'Sign in', current: 'page' }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Switch to dark theme' }),
  ).toHaveAttribute('aria-pressed', 'false');
  expect(screen.getByText('Private preview')).toBeInTheDocument();
  expect(
    screen.getByRole('heading', { name: 'Sign in to the demo' }),
  ).toBeInTheDocument();
  expect(screen.getByText('Invite-only preview')).toBeInTheDocument();
  expect(
    screen.getByText('For demo use only. No production data.'),
  ).toBeInTheDocument();
  expect(await screen.findByText(demoAccount.email)).toBeInTheDocument();
});

test('fetches displayed values, autofills without submit, and navigates only on 204', async () => {
  // feature_id=FEAT-001; run_id=acb74594ce2448ea90fd6b38e965f213;
  // task_id=TASK-002; AC-003 verifies fetched values, non-submitting
  // autofill, relative-session success handling, and /home navigation.
  createDemoSession.mockResolvedValueOnce({ status: 204 });
  renderLogin();

  expect(await screen.findByText(demoAccount.email)).toBeInTheDocument();
  expect(screen.getByText(demoAccount.password)).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Use demo account' }));

  expect(screen.getByLabelText('Email')).toHaveValue(demoAccount.email);
  expect(screen.getByLabelText('Password')).toHaveValue(demoAccount.password);
  expect(createDemoSession).not.toHaveBeenCalled();
  expect(
    screen.getByText('Demo credentials filled. Select Sign in to continue.'),
  ).toHaveAttribute('role', 'status');
  expect(screen.getByRole('button', { name: 'Sign in' })).toHaveFocus();

  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

  await waitFor(() => {
    expect(createDemoSession).toHaveBeenCalledWith({
      email: demoAccount.email,
      password: demoAccount.password,
    });
  });
  expect(navigateToHome).toHaveBeenCalledTimes(1);
});

test('keeps the form usable for field validation and wrong credential retry', async () => {
  // feature_id=FEAT-001; run_id=acb74594ce2448ea90fd6b38e965f213;
  // task_id=TASK-002; AC-004 verifies custom validation, preserved inputs,
  // wrong-credential feedback, and retry with the demo account.
  createDemoSession
    .mockResolvedValueOnce({ status: 401 })
    .mockResolvedValueOnce({ status: 204 });
  renderLogin();

  await screen.findByText(demoAccount.email);
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

  expect(screen.getByRole('alert')).toHaveTextContent(
    'Enter your email and password.',
  );
  expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
  expect(screen.getByLabelText('Password')).toHaveAttribute(
    'aria-invalid',
    'true',
  );
  expect(screen.getByLabelText('Email')).toHaveFocus();

  fireEvent.change(screen.getByLabelText('Email'), {
    target: { value: 'bad-email' },
  });
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  expect(screen.getByRole('alert')).toHaveTextContent(
    'Enter an email address, such as the one shown in the demo account.',
  );

  fireEvent.change(screen.getByLabelText('Email'), {
    target: { value: 'reviewer@example.test' },
  });
  fireEvent.change(screen.getByLabelText('Password'), {
    target: { value: 'wrong-pass' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

  await waitFor(() => {
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Email or password is incorrect. Try again or use the demo account.',
    );
  });
  expect(screen.getByLabelText('Email')).toHaveValue('reviewer@example.test');
  expect(screen.getByLabelText('Password')).toHaveValue('wrong-pass');
  expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
  expect(screen.getByLabelText('Password')).toHaveAttribute(
    'aria-invalid',
    'true',
  );
  expect(screen.getByLabelText('Email')).toHaveFocus();
  expect(navigateToHome).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: 'Use demo account' }));
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

  await waitFor(() => {
    expect(navigateToHome).toHaveBeenCalledTimes(1);
  });
});

test('shows safe unavailable API feedback and retry without automatic resubmit', async () => {
  // feature_id=FEAT-001; run_id=acb74594ce2448ea90fd6b38e965f213;
  // task_id=TASK-002; AC-004 verifies unavailable account/session responses
  // keep controls available, expose retry, and avoid automatic POST retry.
  fetchDemoAccount
    .mockRejectedValueOnce(new Error('down'))
    .mockResolvedValueOnce(demoAccount);
  createDemoSession.mockResolvedValueOnce({ status: 503 });
  render(<App />);

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Demo account is unavailable. Try again in a moment.',
  );
  expect(screen.getByRole('button', { name: 'Use demo account' })).toBeDisabled();

  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByText(demoAccount.email)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Use demo account' })).toBeEnabled();

  fireEvent.click(screen.getByRole('button', { name: 'Use demo account' }));
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

  await waitFor(() => {
    expect(screen.getByRole('alert')).toHaveTextContent(
      'We could not sign you in right now. Try again.',
    );
  });
  expect(createDemoSession).toHaveBeenCalledTimes(1);
  expect(screen.getByLabelText('Email')).toHaveValue(demoAccount.email);
  expect(screen.getByLabelText('Password')).toHaveValue(demoAccount.password);
});

test('renders demo home rows from the relative API with status chips', async () => {
  // feature_id=FEAT-001; run_id=2f71b41d8b6a42eba581c04467fa1569;
  // task_id=TASK-002; AC-003 verifies the guarded home screen renders
  // server-returned fictional rows, labels, scoped headings, and chips.
  window.history.replaceState(null, '', '/home');
  fetchDemoHome.mockResolvedValueOnce({
    status: 200,
    data: {
      sampleLabel: 'Sample data',
      orders: [
        { order: 'DEMO-104', status: 'Completed', amountCents: 12800 },
        { order: 'DEMO-105', status: 'Pending', amountCents: 6450 },
      ],
    },
  });

  render(<App />);

  expect(await screen.findByText('Sample data')).toBeInTheDocument();
  expect(
    screen.getByRole('link', { name: 'Home', current: 'page' }),
  ).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Demo home' })).toHaveFocus();
  expect(screen.getByRole('heading', { name: 'Sample orders' })).toBeInTheDocument();
  expect(screen.getByRole('columnheader', { name: 'Order' })).toBeInTheDocument();
  expect(screen.getByRole('columnheader', { name: 'Status' })).toBeInTheDocument();
  expect(
    screen.getByRole('columnheader', { name: 'Amount (USD)' }),
  ).toBeInTheDocument();
  expect(screen.getByRole('rowheader', { name: 'DEMO-104' })).toBeInTheDocument();
  expect(screen.getByText('Completed')).toHaveClass('completed');
  expect(screen.getByText('Pending')).toHaveClass('pending');
  expect(screen.getByText('128.00')).toBeInTheDocument();
  expect(screen.getByText('64.50')).toBeInTheDocument();
  expect(fetchDemoHome).toHaveBeenCalledWith(
    expect.objectContaining({ signal: expect.any(AbortSignal) }),
  );
});

test('keeps home load and sign-out failures retryable and succeeds only on 204', async () => {
  // feature_id=FEAT-001; run_id=2f71b41d8b6a42eba581c04467fa1569;
  // task_id=TASK-002; AC-004 verifies retryable home/sign-out failures,
  // relative sign-out invocation, duplicate prevention, and 204-only success.
  window.history.replaceState(null, '', '/home');
  fetchDemoHome
    .mockRejectedValueOnce(new Error('server down'))
    .mockResolvedValueOnce({
      status: 200,
      data: {
        sampleLabel: 'Sample data',
        orders: [
          { order: 'DEMO-106', status: 'Completed', amountCents: 9200 },
        ],
      },
    });
  deleteDemoSession
    .mockResolvedValueOnce({ status: 503 })
    .mockResolvedValueOnce({ status: 204 });

  render(<App />);

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Demo home is unavailable. Try again.',
  );
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByText('DEMO-106')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
  await waitFor(() => {
    expect(screen.getByRole('alert')).toHaveTextContent(
      'We could not sign you out right now. Try again.',
    );
  });
  expect(replaceWithLogin).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));

  await waitFor(() => {
    expect(replaceWithLogin).toHaveBeenCalledWith({
      state: { demoSignedOut: true },
    });
  });
  expect(deleteDemoSession).toHaveBeenCalledTimes(2);
});

test('shows the signed-out destination notice once with empty login fields', async () => {
  // feature_id=FEAT-001; run_id=2f71b41d8b6a42eba581c04467fa1569;
  // task_id=TASK-002; AC-004 verifies the transient sign-out success marker
  // returns reviewers to a fresh login form after a confirmed 204.
  window.history.replaceState({ demoSignedOut: true }, '', '/login');
  fetchDemoAccount.mockResolvedValueOnce(demoAccount);

  render(<App />);

  expect(screen.getByRole('status')).toHaveTextContent(
    'You’re signed out of the demo.',
  );
  expect(screen.getByLabelText('Email')).toHaveValue('');
  expect(screen.getByLabelText('Password')).toHaveValue('');
  expect(await screen.findByText(demoAccount.email)).toBeInTheDocument();
  expect(window.history.state).toBeNull();
});
