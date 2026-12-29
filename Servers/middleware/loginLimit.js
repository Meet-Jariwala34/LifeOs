// Process-local login throttle. For multiple API replicas, replace with a shared
// rate-limit store and configure trusted proxies to match the deployment.
function createLoginLimit({ limit = 8, windowMs = 15 * 60_000, now = Date.now } = {}) {
  const attempts = new Map();
  return (req, res, next) => {
    const time = now();
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    if (!attempts.has(ip)) {
      for (const [key, record] of attempts) if (record.until <= time) attempts.delete(key);
      if (attempts.size >= 10_000) {
        return res.status(429).json({ success: false, message: 'Try again later.' });
      }
    }
    let record = attempts.get(ip);
    if (!record || record.until <= time) {
      record = { count: 0, until: time + windowMs };
      attempts.set(ip, record);
    }
    if (record.count >= limit) {
      res.set('Retry-After', String(Math.ceil((record.until - time) / 1000)));
      return res.status(429).json({ success: false, message: 'Too many sign-in attempts. Try again later.' });
    }
    record.count++;
    next();
  };
}
module.exports = { createLoginLimit };
