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

export function navigateToHome() {
  window.location.assign('/home');
}
