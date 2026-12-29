# LifeOS

A personal productivity workspace built with React, Node.js, Express and MongoDB. It combines coding practice, project tracking, checklists, content planning and fitness logs. Optional n8n workflows automate project and content tasks.

## Features
- A responsive workspace with a consolidated dashboard API, progress cards, seven-day practice activity and task previews.
- Persistent Blind 75 study sets: due questions before new ones, a five-question target, an explicit next-set operation and no repeated review of a problem within a study day. The day resets at 06:00 IST.
- Spaced repetition with 2-, 7-, 15- and 45-day intervals; failed reviews return to the first interval, and mastered problems leave the schedule.
- Manual task creation independently of n8n, plus optional AI-generated task and project workflows.
- Single-owner authentication: bcrypt password hashes, expiring JWTs and authorization on private API routes. Optional n8n callbacks use a separate secret scoped to the declared callback routes.

## Local setup
Requires Node.js 22+ and a MongoDB database. From the repository root:
 
```sh
cd Servers
npm ci
cp .env.example .env
npm run password:hash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Follow the password prompt and paste the resulting bcrypt hash into `ADMIN_PASSWORD_HASH` in `Servers/.env`. Use the random string as `JWT_SECRET`, configure `MONGO_URI`, and run `npm run dev`.

In another terminal:

```sh
cd Client
npm ci
cp .env.example .env
npm run dev
```

Open the local Vite URL. Never commit real credentials. In deployment, update `FRONTEND_URL` and `VITE_API_BACKEND_URL` to the corresponding origins. The API exposes `GET /api/ready` for readiness checks.

### Optional n8n integrations
Set workflow webhook URLs in the backend environment. Generate a **different** random value for `N8N_CALLBACK_SECRET`. For workflow HTTP nodes that call LifeOS's save, create, staging or daily-summary callback APIs, include the header `X-LifeOS-Automation-Key` with that exact secret. Store secrets in n8n credentials or environment configuration, not in the repository. Browser requests use a bearer JWT instead. The app does not require n8n for manual tasks or coding practice.

### Updating an existing deployment
Configure the new password hash, JWT secret and callback key before deploying; rotate any previously exposed password and invalidate old sessions. Existing MongoDB records are retained. New daily deck and review history are tracked from the first review under this version; old solved timestamps are not treated as verified review events. Database indexes are initialized at startup; back up an existing database and resolve any duplicate DSA titles before deployment. This is a single-user workspace, not a multi-tenant service.

## Verification

```sh
cd Servers
npm test
cd ../Client
npm run build
```

The server tests cover study-day boundaries, revision intervals, candidate selection, weekly activity, authentication, callback scope, readiness and login throttling. The rate limiter is process-local; use a shared store before deploying multiple replicas. No production throughput or latency benchmark has been performed.

### Daily summary automation

Import the [email daily summary workflow](automation/LifeOS_Daily_Summary_Email.json), then follow [secure setup and testing](automation/README.md). The daily report is saved to MongoDB and displayed on the authenticated dashboard before Gmail API delivery. The legacy Telegram workflow is retained as an inactive optional alternative. No additional application database is required.
