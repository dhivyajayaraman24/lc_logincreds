import { useState } from 'react';

function LockMark() {
  return (
    <span className="lock-mark" aria-hidden="true">
      <span className="lock-shackle" />
      <span className="lock-body" />
    </span>
  );
}

export default function DemoShell({ children, currentPage = 'login' }) {
  const [isDark, setIsDark] = useState(false);
  const themeLabel = isDark ? 'Switch to light theme' : 'Switch to dark theme';
  const isHome = currentPage === 'home';

  return (
    <div className={isDark ? 'app-canvas dark' : 'app-canvas'}>
      <a className="skip-link" href="#demo-content">
        Skip to content
      </a>
      <div className="demo-shell">
        <header className="demo-header" aria-label="Private demo">
          <a className="brand" href="/login" aria-label="Private Demo Login">
            <LockMark />
            <span>Private Demo Login</span>
          </a>
          <nav className="demo-nav" aria-label="Primary">
            {isHome ? (
              <a href="/home" aria-current="page">
                Home
              </a>
            ) : (
              <a href="/login" aria-current="page">
                Sign in
              </a>
            )}
            <button
              className="theme-toggle"
              type="button"
              aria-label={themeLabel}
              aria-pressed={isDark}
              onClick={() => setIsDark((current) => !current)}
              title={themeLabel}
            >
              <span aria-hidden="true">{isDark ? '☀' : '☾'}</span>
            </button>
          </nav>
        </header>
        <main id="demo-content" className="demo-content" tabIndex="-1">
          {children}
        </main>
        <footer className="demo-footer">
          <span>Invite-only preview</span>
          <span>For demo use only. No production data.</span>
        </footer>
      </div>
    </div>
  );
}
