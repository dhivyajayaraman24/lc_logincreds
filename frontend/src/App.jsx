import './styles.css';

import { useEffect, useState } from 'react';

import DemoShell from './components/DemoShell.jsx';
import Home from './pages/Home.jsx';
import Login from './pages/Login.jsx';

const SIGNED_OUT_QUERY_KEY = 'signedOut';

function hasSignedOutNotice() {
  const hasHistoryNotice = Boolean(window.history.state?.demoSignedOut);
  const query = new URLSearchParams(window.location.search);

  return hasHistoryNotice || query.get(SIGNED_OUT_QUERY_KEY) === '1';
}

function clearSignedOutNotice() {
  if (
    window.history.state?.demoSignedOut
    || window.location.search.includes(`${SIGNED_OUT_QUERY_KEY}=1`)
  ) {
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
