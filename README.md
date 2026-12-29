# LifeOS

A personal productivity workspace built with React, Node.js, Express and MongoDB. It combines coding practice, project tracking, checklists, content planning and fitness logs. Optional n8n workflows automate project and content tasks.

## Features
- A responsive workspace with a consolidated dashboard API, progress cards, seven-day practice activity and task previews.
- Persistent Blind 75 study sets: due questions before new ones, a five-question target, an explicit next-set operation and no repeated review of a problem within a study day. The day resets at 06:00 IST.
- Spaced repetition with 2-, 7-, 15- and 45-day intervals; failed reviews return to the first interval, and mastered problems leave the schedule.
- Manual task creation independently of n8n, plus optional AI-generated task and project workflows.
- Single-owner authentication: bcrypt password hashes, expiring JWTs and authorization on private API routes. Optional n8n callbacks use a separate secret scoped to the declared callback routes.

## Local setup
Requires Node.js 22.12+ or Node.js 24 and a MongoDB database. From the repository root:
 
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
npm test
VITE_API_BACKEND_URL=https://example.invalid/api npm run build
```

The server tests cover study-day boundaries, revision intervals, candidate selection, weekly activity, authentication, callback scope, readiness and login throttling. The rate limiter is process-local; use a shared store before deploying multiple replicas. No production throughput or latency benchmark has been performed.


## Render + Vercel deployment checklist

Use the existing Render service; do not create a new database or change the existing MongoDB URI.

| Render setting | Value |
| --- | --- |
| Branch | main (after reviewing and merging the fix) |
| Root directory | Servers |
| Build command | npm ci |
| Start command | npm start |
| Node version | 24.x (supported range specified in package.json) |
| Health check path | /api/ready |

Set these environment variable **names** in Render, using the actual values in the private dashboard:

- `MONGO_URI`: keep the existing MongoDB URI exactly as configured.
- `NODE_ENV`: production.
- `FRONTEND_URL`: deployed Vercel origin, including https://, without /api or other path. Comma-separated exact origins are supported.
- `JWT_SECRET`: random secret, at least 32 bytes. Rotate the previously exposed password and use a new random secret if needed.
- `ADMIN_PASSWORD_HASH`: run `npm ci` then `npm run password:hash` in Servers; paste only the bcrypt hash value in the Render environment field. Do not paste plaintext, quotes, or the variable-name prefix.
- `N8N_CALLBACK_SECRET`: separate random value at least 32 bytes; set the exact matching header `X-LifeOS-Automation-Key` in every existing n8n HTTP callback node. Keep webhook URLs and workflow definitions unchanged.
- Leave PORT managed by Render. Keep existing n8n webhook environment variables.

The config check (`npm run config:check` in Servers) prints setting names and validation errors, but never secret values. Generate a random secret locally with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`.

The updated service must start and pass readiness before deploying the new frontend. Verify these requests without a login token:
- GET https://lifeos-c2s3.onrender.com/api/version: HTTP 200, JSON with apiVersion 2.
- GET https://lifeos-c2s3.onrender.com/api/ready: HTTP 200 and ready when MongoDB is connected; 503 when unavailable.
- GET https://lifeos-c2s3.onrender.com/api/dashboard: HTTP 401, not 404. Then sign in through the UI and verify dashboard content is loaded.

For Vercel: root directory Client, Vite framework, install command npm ci, build command npm run build, output dist. Set VITE_API_BACKEND_URL to https://lifeos-c2s3.onrender.com/api (the origin without /api also works). Rebuild after any environment changes. Only this public URL belongs in Vercel; secrets stay in Render/n8n.

If Render fails before listening, check its startup log phase (configuration, MongoDB connectivity, indexes, or binding). Never disable authentication or delete records to make a deployment pass. Existing MongoDB indexes are created additively; a duplicate title/index conflict must be handled with a backup and manual review. When the backend is successfully deployed, sign out and sign back in to invalidate an old frontend session. Confirm an existing n8n workflow callback succeeds with the new header before resuming automated workflows.
