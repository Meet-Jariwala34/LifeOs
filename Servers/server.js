require('dotenv').config();
const { validSecret } = require('./middleware/auth');

async function start() {
  if (!validSecret(process.env.JWT_SECRET) || !process.env.ADMIN_PASSWORD_HASH || !process.env.MONGO_URI) {
    throw new Error('Configure MONGO_URI, ADMIN_PASSWORD_HASH and JWT_SECRET (at least 32 bytes).');
  }
  const app = require('./app');
  const connectDB = require('./config/db');
  await connectDB();
  await Promise.all([require('./model/DSA').init(), require('./model/DailyDeck').init()]);
  const port = Number(process.env.PORT || 5000);
  const server = app.listen(port, '0.0.0.0', () => console.log(`LifeOS listening on port ${port}`));
  process.on('SIGTERM', () => server.close(() => process.exit(0)));
}
start().catch(error => { console.error(error.message); process.exitCode = 1; });
