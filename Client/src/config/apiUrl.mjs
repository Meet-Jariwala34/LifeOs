export function resolveApiUrl(raw, { production = false } = {}) {
  const value = raw?.trim();
  if (!value) {
    if (production) throw new Error('Set VITE_API_BACKEND_URL to the Render HTTPS backend URL before building.');
    return 'http://localhost:5000/api';
  }
  let url;
  try { url = new URL(value); } catch { throw new Error('VITE_API_BACKEND_URL must be an absolute HTTP(S) URL.'); }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash ||
      !['', '/api'].includes(url.pathname.replace(/\/+$/, ''))) {
    throw new Error('VITE_API_BACKEND_URL must be the backend origin or its /api path.');
  }
  if (production && (url.protocol !== 'https:' || ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))) {
    throw new Error('VITE_API_BACKEND_URL must be a deployed HTTPS URL for production.');
  }
  return url.origin + '/api';
}
