# Daily summary — n8n + email + dashboard

The email workflow uses Gmail's HTTPS API, **not SMTP**, because free Render web services block SMTP ports. Do not create Gmail app passwords. Supabase continues to store n8n's internal data; LifeOS stores one immutable snapshot per IST calendar date in MongoDB. No existing data is deleted or migrated. Earlier Telegram fields and callbacks are preserved as an optional legacy channel.

## Setup

1. Merge and deploy the email integration to the LifeOS backend and frontend. Import `LifeOS_Daily_Summary_Email.json` into n8n; it starts inactive. Leave the previous Telegram workflow unpublished.
2. Create a **Header Auth** credential in n8n called LifeOS Automation. Header name: `X-LifeOS-Automation-Key`. Value: the existing backend Render `N8N_CALLBACK_SECRET`. Select it in both LifeOS HTTP Request nodes. Never put the actual key in JSON or in GitHub.
3. In Google Cloud Console, create/select a project, enable **Gmail API**, configure Google Auth Platform (External audience for a personal Gmail account), and add your own Gmail as test user if the app is in Testing. Create a Web application OAuth client; copy the exact OAuth Redirect URL displayed by the Gmail credential in n8n into the client's authorized redirect URIs. Under the Gmail node create **Gmail OAuth2 API** credentials using the Client ID and Client Secret, then sign in with Google and review requested scopes. The [official n8n guide](https://docs.n8n.io/integrations/builtin/credentials/google/oauth-single-service/) walks through the steps for self-hosted n8n. Testing-mode refresh tokens for non-basic scopes typically expire after seven days; for long-term use review Google's OAuth publishing/verification requirements for your own personal-use project. Don't publish to other users or authorize unrelated access.
4. Select this Gmail credential in **Send email with Gmail** and replace `REPLACE_WITH_YOUR_PRIVATE_EMAIL` with your own email address. The JSON intentionally contains no address/token/secret. Review the recipient before execution.
5. Manually execute once after both credentials are configured. The first run per date creates the snapshot. Check Gmail Sent and inbox and the dashboard Daily summary panel; a second run must reuse the same snapshot and skip sending. Manual runs earlier than 11 PM save that day's snapshot early; the scheduled run will not replace it.
6. Publish the email workflow only once verified. It schedules 11 PM Asia/Kolkata. Render free services can sleep while idle, so unattended scheduling is not guaranteed. An always-on deployment or an authorized external scheduler is required for reliable unattended runs.

## Delivery and recovery

- The dashboard is saved before email. An atomic per-day email claim prevents repeated automatic sends. Acceptance by Gmail is marked "Sent"; this is not a guarantee of inbox delivery. The confirmation callback retries safely, but the send itself does not auto-retry.
- If a claim is unconfirmed, check the Gmail Sent folder and inbox and make sure the execution has stopped. Only if the message was not sent, allow an owner-only retry in the LifeOS dashboard after five minutes, then manually execute again. Never release a claim if it might have sent.
- Old reports without an email status remain accessible and can be claimed if they are today's snapshot. Telegram history and endpoints are unchanged. Do not enable both workflows unless you deliberately want both channels.
- The report intentionally contains counts, not task titles; it may still contain personal health/productivity data. Use your own private recipient. Keep OAuth, database, JWT and automation secrets outside GitHub.
- This is an as-of-run snapshot, not a full end-of-day audit. DSA counts distinct recorded review events per calendar date, project updates count changed projects, and nutrition reflects existing logs rather than dietary recommendations.

Legacy workflow: `LifeOS_Daily_Summary.json` (Telegram, inactive).
