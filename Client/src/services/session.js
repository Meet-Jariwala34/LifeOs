const KEY = 'lifeos.session.v2';

export function readSession() {
  try {
    const session = JSON.parse(sessionStorage.getItem(KEY) || 'null');
    if (!session?.token || !Number.isFinite(session.expiresAt) || session.expiresAt <= Date.now()) {
      sessionStorage.removeItem(KEY);
      return null;
    }
    return session;
  } catch {
    sessionStorage.removeItem(KEY);
    return null;
  }
}

export function saveSession(token, expiresIn) {
  sessionStorage.setItem(KEY, JSON.stringify({ token, expiresAt: Date.now() + expiresIn * 1000 }));
}

export function clearSession() {
  sessionStorage.removeItem(KEY);
  // Remove the legacy persisted bearer tokens from the browser.
  localStorage.removeItem('LifeOs_token');
  localStorage.removeItem('lifeos_token');
  window.dispatchEvent(new Event('lifeos:session-ended'));
}
