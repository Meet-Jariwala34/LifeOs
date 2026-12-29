const jwt = require('jsonwebtoken');
const { timingSafeEqual, createHash } = require('node:crypto');

const ISSUER = 'lifeos';
const AUDIENCE = 'lifeos-workspace';

function validSecret(value) {
  return typeof value === 'string' && Buffer.byteLength(value) >= 32;
}

function issueToken(secret = process.env.JWT_SECRET) {
  return jwt.sign({ role: 'admin' }, secret, {
    algorithm: 'HS256', issuer: ISSUER, audience: AUDIENCE,
    subject: 'workspace-owner', expiresIn: '12h'
  });
}

function userAuthorized(req, secret = process.env.JWT_SECRET) {
  const match = /^Bearer ([^\s]+)$/.exec(req.get('Authorization') || '');
  if (!validSecret(secret) || !match) return false;
  try {
    const decoded = jwt.verify(match[1], secret, {
      algorithms: ['HS256'], issuer: ISSUER, audience: AUDIENCE
    });
    return decoded.role === 'admin' && decoded.sub === 'workspace-owner';
  } catch {
    return false;
  }
}

function automationAuthorized(req, secret = process.env.N8N_CALLBACK_SECRET) {
  const supplied = req.get('X-LifeOS-Automation-Key');
  if (!validSecret(secret) || typeof supplied !== 'string') return false;
  const digest = value => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(supplied), digest(secret));
}

function deny(res) {
  return res.status(401).json({ success: false, message: 'Authentication required.' });
}

function requireUser(req, res, next) {
  return userAuthorized(req) ? next() : deny(res);
}

function requireUserOrAutomation(req, res, next) {
  return userAuthorized(req) || automationAuthorized(req) ? next() : deny(res);
}

module.exports = { issueToken, requireUser, requireUserOrAutomation, validSecret };
