# Daily summary — n8n + Telegram + dashboard

The app remains MERN; n8n uses Supabase PostgreSQL for its own persistence only. The summary is calculated on the backend from existing MongoDB collections and written to a **new** DailySummary collection, once per IST calendar date. Prior records and automations are unchanged. This is an immutable as-of-run snapshot, not a full end-of-day audit; the 11 PM report excludes later activity. Project updates count changed projects, not newly completed individual steps. DSA counts distinct problems with recorded review events by calendar date, not legacy inferred solves. Nutrition is reported only as recorded, with no dietary targets.

## Setup

1. Merge/deploy this change to the LifeOS API and Vercel frontend (after review). Confirm that the protected endpoints exist. No manual SQL tables or MongoDB migration scripts are necessary.
2. Import `LifeOS_Daily_Summary.json` into n8n. It starts inactive.
3. In n8n, create a **Header Auth** credential called LifeOS Automation: Name = `X-LifeOS-Automation-Key`, Value = the existing backend Render `N8N_CALLBACK_SECRET` (copy directly between private dashboards; don't paste into workflow JSON). Assign it to both HTTP Request nodes. The URL is the current LifeOS Render backend; update both URLs if it changes.
4. In Telegram, create a private bot using @BotFather, send /start in its private chat, and create a Telegram API credential in n8n from the bot token. Select it on Send Telegram report. Replace `REPLACE_WITH_PRIVATE_CHAT_ID` with your own chat ID (e.g. use a temporary Telegram Trigger receiving your /start message; copy `message.chat.id` and delete the test workflow if no longer needed). Do not use a public group. The text contains personal productivity/fitness metrics.
5. Execute the workflow manually once **after** both credentials and the chat ID are configured. The first run per date saves that day's snapshot and claims Telegram delivery. Check Telegram and the dashboard's Daily summary card. A second run must reuse the same saved snapshot and skip sending another message. A manual run before 11 PM creates today's snapshot early; the scheduled run will not replace it.
6. Publish/activate only once verified. Schedule is 11 PM Asia/Kolkata. Render free services can spin down without inbound requests; scheduled triggers are not guaranteed to run while asleep. For reliable unattended schedules use always-on hosting or an authorized external scheduler; don't assume a free instance will wake itself.

## Recovery and privacy

- The dashboard is saved before Telegram delivery, even if the bot fails. A single atomic claim prevents automatic duplicate messages; an ambiguous delivery remains "Delivery unconfirmed" and subsequent runs skip Telegram. The confirmation callback retries safely. There is no auto-retry of send (Telegram does not provide an exactly-once send guarantee).
- If the current day's send failed, verify that no message arrived and the n8n execution has stopped. After at least five minutes, the signed-in dashboard owner can click **Allow Telegram retry** and confirm. Then manually run n8n again. An incorrect confirmation can cause a duplicate; never reset a claim if you might already have received the message.
- Keep Telegram bot tokens, callback key, JWT and database secrets outside Git. Dashboard history needs the owner JWT; the automation key authorizes only explicitly listed callback routes. Success execution data is disabled in the workflow settings; errors may contain report data, so treat execution history as private.
- This workflow is intentionally inactive in source. Do not enable until a private destination is configured. The JSON contains no credential IDs or secret values.
