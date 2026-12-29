require('dotenv').config({ quiet: true });
const { configIssues } = require('../config/runtime');
const issues = configIssues();
if (issues.length) {
  console.error('Configuration invalid:\n- ' + issues.join('\n- '));
  process.exitCode = 1;
} else {
  console.log('Configuration format passed. No connection or secret values were printed.');
  if (!process.env.N8N_CALLBACK_SECRET) console.warn('Optional automation callbacks are not configured.');
}
