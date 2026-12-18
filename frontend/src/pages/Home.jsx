import { useCallback, useEffect, useId, useRef, useState } from 'react';

import {
  deleteDemoSession,
  fetchDemoHome,
  replaceWithLogin,
} from '../demoApi.js';

const HOME_ERROR_MESSAGE = 'Demo home is unavailable. Try again.';
const SIGN_OUT_ERROR_MESSAGE = 'We could not sign you out right now. Try again.';

function LogoutIcon() {
  return (
    <svg
      aria-hidden="true"
      className="action-icon"
      focusable="false"
      viewBox="0 0 24 24"
    >
      <path
        d="M10 6H6v12h4M14 8l4 4-4 4M8 12h10"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
    </svg>
  );
}

function formatUsd(amountCents) {
  return (amountCents / 100).toFixed(2);
}

function statusClassName(status) {
  return status === 'Completed'
    ? 'status-chip completed'
    : 'status-chip pending';
}

export default function Home() {
  const headingRef = useRef(null);
  const requestRef = useRef(null);
  const signOutPendingRef = useRef(false);
  const errorId = useId();
  const [homeData, setHomeData] = useState(null);
  const [homeStatus, setHomeStatus] = useState('loading');
  const [homeError, setHomeError] = useState('');
  const [signOutStatus, setSignOutStatus] = useState('idle');
  const [signOutError, setSignOutError] = useState('');

  useEffect(() => {
    document.title = 'Demo home · Private Demo Login';
    headingRef.current?.focus();
  }, []);

  const loadHomeData = useCallback(async () => {
    requestRef.current?.abort();

    const controller = new AbortController();
    requestRef.current = controller;
    setHomeStatus('loading');
    setHomeError('');
    setSignOutError('');

    try {
      const response = await fetchDemoHome({ signal: controller.signal });

      if (response.status === 401) {
        setHomeData(null);
        replaceWithLogin();
        return;
      }

      setHomeData(response.data);
      setHomeStatus('ready');
    } catch (error) {
      if (error?.name === 'AbortError') {
        return;
      }

      setHomeData(null);
      setHomeStatus('error');
      setHomeError(HOME_ERROR_MESSAGE);
    }
  }, []);

  useEffect(() => {
    const loadTimer = window.setTimeout(() => {
      loadHomeData();
    }, 0);

    function handlePageHide() {
      requestRef.current?.abort();
      setHomeData(null);
    }

    function handlePageShow(event) {
      if (event.persisted) {
        loadHomeData();
      }
    }

    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('pageshow', handlePageShow);

    return () => {
      window.clearTimeout(loadTimer);
      requestRef.current?.abort();
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('pageshow', handlePageShow);
    };
  }, [loadHomeData]);

  async function handleSignOut() {
    if (signOutPendingRef.current) {
      return;
    }

    signOutPendingRef.current = true;
    setSignOutStatus('pending');
    setSignOutError('');

    try {
      const response = await deleteDemoSession();

      if (response.status === 204) {
        setHomeData(null);
        replaceWithLogin({ state: { demoSignedOut: true } });
        return;
      }

      setSignOutError(SIGN_OUT_ERROR_MESSAGE);
      setSignOutStatus('idle');
    } catch {
      setSignOutError(SIGN_OUT_ERROR_MESSAGE);
      setSignOutStatus('idle');
    } finally {
      signOutPendingRef.current = false;
    }
  }

  const isLoading = homeStatus === 'loading';
  const hasHomeError = homeStatus === 'error';
  const hasReadyHomeData = homeStatus === 'ready' && homeData !== null;
  const isSignOutPending = signOutStatus === 'pending';
  const orders = homeData?.orders ?? [];

  return (
    <section className="home-layout" aria-labelledby="home-title">
      <div className="home-hero">
        <div className="home-copy">
          <p className="signed-in-tag">Signed in</p>
          <h1 id="home-title" ref={headingRef} tabIndex="-1">
            Demo home
          </h1>
          <p>
            Review fictional records prepared for the private preview. This
            workspace uses sample orders only and does not contain real data.
          </p>
        </div>

        <button
          className="sign-out-action"
          type="button"
          disabled={isSignOutPending}
          aria-describedby={signOutError ? errorId : undefined}
          onClick={handleSignOut}
        >
          <span>{isSignOutPending ? 'Signing out...' : 'Sign out'}</span>
          <LogoutIcon />
        </button>
      </div>

      {signOutError ? (
        <p id={errorId} className="feedback error" role="alert">
          {signOutError}
        </p>
      ) : null}

      {isLoading ? (
        <p className="home-loading" role="status">
          Loading demo home...
        </p>
      ) : null}

      {hasHomeError ? (
        <div className="home-error" role="alert">
          <p>{homeError}</p>
          <button className="text-action" type="button" onClick={loadHomeData}>
            Retry
          </button>
        </div>
      ) : null}

      {hasReadyHomeData ? (
        <section className="sample-panel" aria-labelledby="orders-title">
          <p className="sample-badge">{homeData.sampleLabel}</p>
          <h2 id="orders-title">Sample orders</h2>
          <div className="table-scroll" tabIndex="0">
            <table className="orders-table">
              <thead>
                <tr>
                  <th scope="col">Order</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="amount-column">
                    Amount (USD)
                  </th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.order}>
                    <th scope="row">
                      <code>{order.order}</code>
                    </th>
                    <td>
                      <span className={statusClassName(order.status)}>
                        {order.status}
                      </span>
                    </td>
                    <td className="amount-column">
                      {formatUsd(order.amountCents)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </section>
  );
}
