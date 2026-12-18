export async function fetchDemoAccount() {
  const response = await fetch('/api/demo/account', {
    method: 'GET',
    headers: {
      Accept: 'application/json',
    },
    credentials: 'same-origin',
  });

  if (!response.ok) {
    throw new Error('Demo account unavailable.');
  }

  return response.json();
}

export async function createDemoSession(credentials) {
  return fetch('/api/demo/session', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    credentials: 'same-origin',
    body: JSON.stringify(credentials),
  });
}

export async function fetchDemoHome(options = {}) {
  const response = await fetch('/api/demo/home', {
    method: 'GET',
    headers: {
      Accept: 'application/json',
    },
    credentials: 'same-origin',
    signal: options.signal,
  });

  if (response.status === 401) {
    return {
      status: response.status,
      data: null,
    };
  }

  if (!response.ok) {
    throw new Error('Demo home unavailable.');
  }

  return {
    status: response.status,
    data: await response.json(),
  };
}

export async function deleteDemoSession() {
  return fetch('/api/demo/session', {
    method: 'DELETE',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    credentials: 'same-origin',
  });
}

export function navigateToHome() {
  window.location.assign('/home');
}

export function replaceWithLogin(options = {}) {
  if (options.state?.demoSignedOut) {
    window.location.replace('/login?signedOut=1');
    return;
  }

  window.location.replace('/login');
}
