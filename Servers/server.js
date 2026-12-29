require('dotenv').config({ quiet: true });
const { configIssues } = require('./config/runtime');

async function start() {
  const issues = configIssues();
  if (issues.length) {
    console.error('[startup] Configuration invalid:\n- ' + issues.join('\n- '));
    process.exitCode = 1;
    return;
  }
  if (!process.env.N8N_CALLBACK_SECRET) console.warn('[startup] Automation callbacks need N8N_CALLBACK_SECRET; private API stays protected.');
  const mongoose = require('mongoose');
  let phase = 'loading application';
  try {
    const app = require('./app');
    phase = 'connecting to MongoDB';
    await require('./config/db')();
    phase = 'initializing DSA indexes';
    // Explicit creation is additive; never drop or synchronize existing indexes.
    await Promise.all([require('./model/DSA').createIndexes(), require('./model/DailyDeck').createIndexes()]);
    phase = 'binding HTTP port';
    const port = Number(process.env.PORT || 5000);
    const server = app.listen(port, '0.0.0.0');
    await new Promise((resolve, reject) => {
      server.once('listening', resolve);
      server.once('error', reject);
    });
    console.log('[startup] LifeOS API v2 listening on port ' + port);
    const shutdown = () => server.close(async () => {
      await mongoose.disconnect().catch(() => {});
      process.exit(0);
    });
    process.once('SIGTERM', shutdown);
    process.once('SIGINT', shutdown);
  } catch (error) {
    // Never print the original MongoDB URI, credentials, or arbitrary error text.
    const name = typeof error.name === 'string' && /^[A-Za-z]+$/.test(error.name) ? error.name : 'Error';
    const code = typeof error.code === 'number' ? ' (code ' + error.code + ')' : '';
    console.error('[startup] Failed while ' + phase + ': ' + name + code + '.');
    if (phase === 'connecting to MongoDB') console.error('[startup] Check MONGO_URI, database connectivity, access rules and authentication.');
    if (phase === 'initializing DSA indexes') console.error('[startup] Check index permissions and duplicate DSA titles. Back up and review before changing records.');
    await mongoose.disconnect().catch(() => {});
    process.exitCode = 1;
  }
}

start();
