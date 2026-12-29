const bcrypt = require('bcryptjs');
const { issueToken, validSecret } = require('../middleware/auth');

async function login(req, res, next) {
  try {
    const password = req.body?.password;
    if (typeof password !== 'string' || !password || Buffer.byteLength(password) > 72) {
      return res.status(400).json({ success: false, message: 'Enter a valid password.' });
    }
    const hash = process.env.ADMIN_PASSWORD_HASH;
    if (!validSecret(process.env.JWT_SECRET) || !hash) {
      return res.status(503).json({ success: false, message: 'Sign-in has not been configured.' });
    }
    if (!(await bcrypt.compare(password, hash))) {
      return res.status(401).json({ success: false, message: 'Incorrect password.' });
    }
    return res.json({ success: true, token: issueToken(), expiresIn: 12 * 60 * 60 });
  } catch (error) {
    next(error);
  }
}
module.exports = { login };
