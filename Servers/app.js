const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const { requireUser, requireUserOrAutomation } = require('./middleware/auth');
const auth = require('./routes/login');
const dsa = require('./routes/dsa');
const project = require('./routes/project');
const content = require('./routes/content');
const body = require('./routes/body');
const { dashboardOverview } = require('./controller/dashboard.controller');
const { saveToDb, createAITask, getDailySummary } = require('./controller/Project.controller');
const { stageContentTextOnly } = require('./controller/content.controller');
const dailySummary = require('./controller/dailySummary.controller');

const app = express();
app.disable('x-powered-by');
if (process.env.TRUST_PROXY === '1') app.set('trust proxy', 1);
const allowedOrigins = [
  process.env.FRONTEND_URL?.replace(/\/$/, ''),
  ...(process.env.NODE_ENV !== 'production' ? ['http://localhost:5173', 'http://localhost:3000'] : [])
].filter(Boolean);

app.use(cors({
  origin(origin, cb) {
    if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
    const error = new Error('Origin not allowed.');
    error.status = 403;
    cb(error);
  },
  allowedHeaders: ['Content-Type', 'Authorization', 'X-LifeOS-Automation-Key']
}));
app.use(express.json({ limit: '256kb' }));
app.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  res.set('X-Content-Type-Options', 'nosniff');
  next();
});

app.get('/api/ready', (req, res) => {
  const ready = mongoose.connection.readyState === 1;
  res.status(ready ? 200 : 503).json({ success: ready, status: ready ? 'ready' : 'unavailable' });
});
app.use('/api/auth', auth);

// n8n callbacks retain their existing paths, but only these explicitly listed
// operations accept the automation key. It never grants browser/dashboard access.
app.post('/api/projects/database/save', requireUserOrAutomation, saveToDb);
app.post('/api/task/database/save', requireUserOrAutomation, saveToDb);
app.post('/api/task/create', requireUserOrAutomation, createAITask);
app.post('/api/projects/create', requireUserOrAutomation, createAITask);
app.post('/api/content/stage-text', requireUserOrAutomation, stageContentTextOnly);
app.get('/api/task/daily-summary', requireUserOrAutomation, getDailySummary);
app.get('/api/projects/daily-summary', requireUserOrAutomation, getDailySummary);

app.post('/api/automation/daily-summary', requireUserOrAutomation, dailySummary.generate);
app.post('/api/automation/daily-summary/:date/telegram-sent', requireUserOrAutomation, dailySummary.confirm);
app.post('/api/automation/daily-summary/:date/email-sent', requireUserOrAutomation, dailySummary.confirmEmail);
app.get('/api/daily-summaries', requireUser, dailySummary.history);
app.post('/api/daily-summaries/:date/retry-telegram', requireUser, dailySummary.release);
app.post('/api/daily-summaries/:date/retry-email', requireUser, dailySummary.releaseEmail);

app.get('/api/dashboard', requireUser, dashboardOverview);
app.use('/api/dsa', requireUser, dsa);
app.use('/api/projects', requireUser, project);
app.use('/api/task', requireUser, project);
app.use('/api/content', requireUser, content);
app.use('/api/body', requireUser, body);

app.use((req, res) => res.status(404).json({ success: false, message: 'Route not found.' }));
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  const status = err.status >= 400 && err.status < 500 ? err.status : 500;
  if (status === 500) console.error('Request failed:', err.name);
  res.status(status).json({ success: false, message: status === 500 ? 'Unexpected server error.' : err.message });
});
module.exports = app;
