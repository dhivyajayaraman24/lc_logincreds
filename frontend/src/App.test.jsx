import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import App from './App.jsx';
import {
  createDemoSession,
  fetchDemoAccount,
  navigateToHome,
} from './demoApi.js';

jest.mock('./demoApi.js', () => ({
  createDemoSession: jest.fn(),
  fetchDemoAccount: jest.fn(),
  navigateToHome: jest.fn(),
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
