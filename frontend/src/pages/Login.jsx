import { useEffect, useId, useRef, useState } from 'react';

import {
  createDemoSession,
  fetchDemoAccount,
  navigateToHome,
} from '../demoApi.js';

const FIELD_ERROR_MESSAGES = {
  bothRequired: 'Enter your email and password.',
  emailRequired: 'Enter your email.',
  emailInvalid: 'Enter an email address, such as the one shown in the demo account.',
  passwordRequired: 'Enter your password.',
};

const WRONG_CREDENTIALS_MESSAGE =
  'Email or password is incorrect. Try again or use the demo account.';
const UNAVAILABLE_MESSAGE = 'We could not sign you in right now. Try again.';
const AUTOFILL_MESSAGE = 'Demo credentials filled. Select Sign in to continue.';
const SIGNED_OUT_MESSAGE = 'You’re signed out of the demo.';
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateCredentials(email, password) {
  const trimmedEmail = email.trim();

  if (trimmedEmail === '' && password === '') {
    return {
      message: FIELD_ERROR_MESSAGES.bothRequired,
      fields: { email: true, password: true },
    };
  }

  if (trimmedEmail === '') {
    return {
      message: FIELD_ERROR_MESSAGES.emailRequired,
      fields: { email: true, password: false },
    };
  }

  if (!EMAIL_PATTERN.test(trimmedEmail)) {
    return {
      message: FIELD_ERROR_MESSAGES.emailInvalid,
      fields: { email: true, password: false },
    };
  }

  if (password === '') {
    return {
      message: FIELD_ERROR_MESSAGES.passwordRequired,
      fields: { email: false, password: true },
    };
  }

  return null;
}

function CredentialRow({ label, value, isSecret }) {
  return (
    <div className="credential-row">
      <dt>{label}</dt>
      <dd>
        {value ? (
          <code>{value}</code>
        ) : (
          <span className="credential-placeholder">
            {isSecret ? 'Password loading' : 'Email loading'}
          </span>
        )}
      </dd>
    </div>
  );
}

export default function Login({ signedOutNotice = false }) {
  const emailId = useId();
  const passwordId = useId();
  const errorId = useId();
  const statusId = useId();
  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const submitRef = useRef(null);
  const pendingSubmitRef = useRef(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [account, setAccount] = useState(null);
  const [accountStatus, setAccountStatus] = useState('loading');
  const [feedback, setFeedback] = useState(() =>
    signedOutNotice
      ? { type: 'status', message: SIGNED_OUT_MESSAGE }
      : { type: '', message: '' },
  );
  const [invalidFields, setInvalidFields] = useState({
    email: false,
    password: false,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    document.title = 'Sign in · Private Demo Login';
  }, []);

  useEffect(() => {
    let isActive = true;

    async function loadAccount() {
      try {
        const nextAccount = await fetchDemoAccount();

        if (isActive) {
          setAccount(nextAccount);
          setAccountStatus('ready');
        }
      } catch {
        if (isActive) {
          setAccount(null);
          setAccountStatus('error');
        }
      }
    }

    loadAccount();

    return () => {
      isActive = false;
    };
  }, []);

  function clearFeedback() {
    if (feedback.message !== '') {
      setFeedback({ type: '', message: '' });
    }

    if (invalidFields.email || invalidFields.password) {
      setInvalidFields({ email: false, password: false });
    }
  }

  function handleEmailChange(event) {
    setEmail(event.target.value);
    clearFeedback();
  }

  function handlePasswordChange(event) {
    setPassword(event.target.value);
    clearFeedback();
  }

  function focusFirstInvalid(fields) {
    if (fields.email) {
      emailRef.current?.focus();
      return;
    }

    if (fields.password) {
      passwordRef.current?.focus();
    }
  }

  function handleAutofill() {
    if (!account) {
      return;
    }

    setEmail(account.email);
    setPassword(account.password);
    setInvalidFields({ email: false, password: false });
    setFeedback({ type: 'status', message: AUTOFILL_MESSAGE });
    submitRef.current?.focus();
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (pendingSubmitRef.current) {
      return;
    }

    const validation = validateCredentials(email, password);

    if (validation) {
      setInvalidFields(validation.fields);
      setFeedback({ type: 'error', message: validation.message });
      focusFirstInvalid(validation.fields);
      return;
    }

    pendingSubmitRef.current = true;
    setIsSubmitting(true);
    setFeedback({ type: '', message: '' });
    setInvalidFields({ email: false, password: false });

    try {
      const response = await createDemoSession({
        email: email.trim(),
        password,
      });

      if (response.status === 204) {
        setEmail('');
        setPassword('');
        navigateToHome();
        return;
      }

      if (response.status === 401) {
        const credentialFields = { email: true, password: true };

        setInvalidFields(credentialFields);
        setFeedback({ type: 'error', message: WRONG_CREDENTIALS_MESSAGE });
        focusFirstInvalid(credentialFields);
        return;
      }

      setFeedback({ type: 'error', message: UNAVAILABLE_MESSAGE });
    } catch {
      setFeedback({ type: 'error', message: UNAVAILABLE_MESSAGE });
    } finally {
      pendingSubmitRef.current = false;
      setIsSubmitting(false);
    }
  }

  async function handleRetryAccount() {
    setAccountStatus('loading');
    setFeedback({ type: '', message: '' });

    try {
      const nextAccount = await fetchDemoAccount();
      setAccount(nextAccount);
      setAccountStatus('ready');
    } catch {
      setAccount(null);
      setAccountStatus('error');
    }
  }

  const isAccountLoading = accountStatus === 'loading';
  const isAccountUnavailable = accountStatus === 'error';
  const feedbackRole = feedback.type === 'error' ? 'alert' : 'status';

  return (
    <section className="login-grid" aria-labelledby="login-title">
      <div className="form-panel">
        <div className="intro-block">
          <p className="tag">Private preview</p>
          <h1 id="login-title">Sign in to the demo</h1>
          <p>
            Use the shared preview account to enter the demo. No separate app
            account is needed.
          </p>
        </div>

        <label className="preview-selector" htmlFor="preview-persona">
          <span>Preview as</span>
          <select id="preview-persona" aria-describedby="preview-note">
            <option>Business owner and internal reviewers</option>
            <option>Developer</option>
          </select>
          <small id="preview-note">Presentation only</small>
        </label>

        <form className="login-form" onSubmit={handleSubmit} noValidate>
          <div className="form-heading">
            <h2>Your credentials</h2>
            <p>Both fields are required.</p>
          </div>

          {feedback.message ? (
            <p
              id={feedback.type === 'error' ? errorId : statusId}
              className={feedback.type === 'error' ? 'feedback error' : 'feedback status'}
              role={feedbackRole}
            >
              {feedback.message}
            </p>
          ) : null}

          <label className="field" htmlFor={emailId}>
            <span>Email</span>
            <input
              ref={emailRef}
              id={emailId}
              name="email"
              type="email"
              autoComplete="username"
              value={email}
              aria-invalid={invalidFields.email}
              aria-describedby={feedback.type === 'error' ? errorId : undefined}
              onChange={handleEmailChange}
            />
          </label>

          <label className="field" htmlFor={passwordId}>
            <span>Password</span>
            <input
              ref={passwordRef}
              id={passwordId}
              name="password"
              type="password"
              autoComplete="current-password"
              value={password}
              aria-invalid={invalidFields.password}
              aria-describedby={feedback.type === 'error' ? errorId : undefined}
              onChange={handlePasswordChange}
            />
          </label>

          <button
            ref={submitRef}
            className="primary-action"
            type="submit"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>
      </div>

      <aside className="account-card" aria-labelledby="account-title">
        <div className="account-inset">
          <div className="account-heading">
            <p>Shared access</p>
            <span>Demo only</span>
          </div>
          <h2 id="account-title">Demo account</h2>
          <p className="usage-hint">
            Fill the form with these values, then choose Sign in when you are
            ready.
          </p>

          {isAccountLoading ? (
            <p className="account-notice" aria-live="polite">
              Loading demo account...
            </p>
          ) : null}

          {isAccountUnavailable ? (
            <div className="account-notice error" role="alert">
              <p>Demo account is unavailable. Try again in a moment.</p>
              <button type="button" className="text-action" onClick={handleRetryAccount}>
                Retry
              </button>
            </div>
          ) : null}

          <dl className="credential-list">
            <CredentialRow label="Email" value={account?.email ?? ''} />
            <CredentialRow
              label="Password"
              value={account?.password ?? ''}
              isSecret
            />
          </dl>

          <button
            className="secondary-action"
            type="button"
            disabled={!account || isAccountLoading}
            aria-describedby={feedback.type === 'status' ? statusId : undefined}
            onClick={handleAutofill}
          >
            <span aria-hidden="true">⚿</span>
            Use demo account
          </button>
        </div>
      </aside>
    </section>
  );
}
