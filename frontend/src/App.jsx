import './styles.css';

import { useEffect, useState } from 'react';

import DemoShell from './components/DemoShell.jsx';
import Home from './pages/Home.jsx';
import Login from './pages/Login.jsx';

const SIGNED_OUT_NOTICE_KEY = 'privateDemoSignedOut';

function hasSignedOutNotice() {
  const hasHistoryNotice = Boolean(window.history.state?.demoSignedOut);
  let hasStoredNotice = false;

  try {
    hasStoredNotice =
      window.sessionStorage.getItem(SIGNED_OUT_NOTICE_KEY) === 'true';
  } catch {
    hasStoredNotice = false;
  }

  return hasHistoryNotice || hasStoredNotice;
}

function clearSignedOutNotice() {
  try {
    window.sessionStorage.removeItem(SIGNED_OUT_NOTICE_KEY);
  } catch {
    // Storage availability is not required for the demo login flow.
  }

  if (window.history.state?.demoSignedOut) {
    window.history.replaceState(null, '', window.location.pathname);
  }
}

export default function App() {
  const [path, setPath] = useState(window.location.pathname);
  const [signedOutNotice, setSignedOutNotice] = useState(() =>
    hasSignedOutNotice(),
  );

  useEffect(() => {
    if (signedOutNotice) {
      clearSignedOutNotice();
    }

    function handleNavigation(event) {
      const nextState = event.state ?? window.history.state;

      setPath(window.location.pathname);
      setSignedOutNotice(Boolean(nextState?.demoSignedOut));

      if (nextState?.demoSignedOut) {
        clearSignedOutNotice();
      }
    }

    window.addEventListener('popstate', handleNavigation);

    return () => {
      window.removeEventListener('popstate', handleNavigation);
    };
  }, [signedOutNotice]);

  const currentPage = path === '/home' ? 'home' : 'login';

  return (
    <DemoShell currentPage={currentPage}>
      {currentPage === 'home' ? (
        <Home />
      ) : (
        <Login signedOutNotice={signedOutNotice} />
      )}
    </DemoShell>
  );
}
