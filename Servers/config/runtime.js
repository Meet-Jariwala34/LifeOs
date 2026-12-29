const { validSecret } = require('../middleware/auth');

function parseOrigins(raw = '') {
  if (!raw.trim()) return [];
  return raw.split(',').map(value => {
    const url = new URL(value.trim());
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password ||
        url.pathname !== '/' || url.search || url.hash) {
      throw new Error('FRONTEND_URL must contain exact HTTP(S) origins, without paths or credentials.');
    }
    return url.origin;
  });
}

function configIssues(env = process.env) {
  const issues = [];
  if (!/^mongodb(?:\+srv)?:\/\//.test(env.MONGO_URI || '')) issues.push('MONGO_URI: set a valid MongoDB connection URI.');
  if (!validSecret(env.JWT_SECRET)) issues.push('JWT_SECRET: set a random secret of at least 32 bytes.');
  if (!/^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(env.ADMIN_PASSWORD_HASH || '')) {
    issues.push('ADMIN_PASSWORD_HASH: set a bcrypt hash (run npm run password:hash; not the plaintext password).');
  } else {
    const cost = Number(env.ADMIN_PASSWORD_HASH.slice(4, 6));
    if (cost < 10 || cost > 15) issues.push('ADMIN_PASSWORD_HASH: use a bcrypt cost between 10 and 15.');
  }
  try {
    const origins = parseOrigins(env.FRONTEND_URL);
    if (env.NODE_ENV === 'production' && (!origins.length || origins.some(origin => !origin.startsWith('https://')))) {
      issues.push('FRONTEND_URL: configure the exact HTTPS frontend origin in production.');
    }
  } catch { issues.push('FRONTEND_URL: use exact HTTP(S) origins separated by commas; no paths or credentials.'); }
  if (env.N8N_CALLBACK_SECRET && (!validSecret(env.N8N_CALLBACK_SECRET) || env.N8N_CALLBACK_SECRET === env.JWT_SECRET)) {
    issues.push('N8N_CALLBACK_SECRET: use a separate random secret of at least 32 bytes.');
  }
  if (env.PORT && (!/^\d+$/.test(env.PORT) || Number(env.PORT) < 1 || Number(env.PORT) > 65535)) issues.push('PORT: use a valid TCP port.');
  return issues;
}

module.exports = { parseOrigins, configIssues };
