# Project Dev push listener (Render Web Service, free plan)

Sends an FCM push to every Project Dev phone when a new entry is written to `notifications`
in Realtime Database.

Files:
- `index.js`                 the listener and a small health endpoint
- `package.json`             dependencies (firebase-admin)
- `render.yaml`              Render Blueprint for a FREE Web Service
- `render-worker.yaml.example`  alternative for a paid Background Worker
- `.gitignore`               keeps the key and node_modules out of git

---------------------------------------------------------------------
## 1. Create a new service account key (do this first)

The old Easy Pay key was inside an APK, so treat it as leaked: revoke it.

1. Firebase Console → project **project-dev-47d7a** → ⚙ Project settings → Service accounts.
2. Click **Manage service account permissions** (Google Cloud IAM), and delete old keys you do not use.
3. Back in Firebase Console, click **Generate new private key**. A JSON file downloads. Keep it private.

## 2. Test on your PC first (optional)

1. Save the JSON as `serviceAccountKey.json` in this folder.
2. `npm install`, then `npm start`.
3. Open http://localhost:10000/health in a browser. You should see `"listening": true`.
4. Send a notification from the Admin app. The terminal shows `sent <id>`.
5. Ctrl+C to stop. Delete `serviceAccountKey.json` from the PC once Render works.

## 3. Put the code on GitHub (private)

1. Create a **private** GitHub repository, for example `project-dev-push-listener`.
2. Upload to the ROOT: `index.js`, `package.json`, `render.yaml`, `render-worker.yaml.example`,
   `.gitignore`, `README.md`.
3. Do NOT upload `serviceAccountKey.json` or `node_modules`.

## 4. Create the Web Service on Render

1. Sign up at https://render.com and connect GitHub.
2. Option A: New → **Blueprint** → select the repo → Apply. Render reads `render.yaml`.
   Option B: New → **Web Service** → select the repo →
   - Runtime: Node
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Instance Type: **Free**
   - Health Check Path: `/health`
3. Choose a region near you.

## 5. Add the key as an environment variable

1. Service → **Environment** tab → Add variable.
2. Key: `FIREBASE_SERVICE_ACCOUNT_JSON`
3. Value: open the JSON file, copy everything (`{` to `}`), paste. Save. Render redeploys.

Never paste the key into code, README, chat, or a screenshot.

## 6. Check it is running

1. Service → **Logs**. You should see:
   - `health server on port 10000`
   - `Ignoring N existing notification(s).`
   - `Project Dev push listener running (project-dev-47d7a).`
2. Open `https://<your-service>.onrender.com/health`. It should show `"listening": true`.

Your service URL is shown at the top of the Render service page.

## 7. Keep it awake (required on the free plan)

Render's free Web Service sleeps after about 15 minutes with no incoming HTTP requests. A sleeping
service does not listen for notifications, so pushes would be missed. Use a free external pinger:

1. Create a free account at https://uptimerobot.com.
2. Add New Monitor → type **HTTP(s)** → URL `https://<your-service>.onrender.com/health` →
   Monitoring Interval **5 minutes**.
3. Save. The monitor should show "Up".

The pinger's requests keep the service awake. Outgoing connections to Firebase do not count as activity,
so the pinger is needed.

## 7b. Always-on: what really keeps it running

- **Free Web Service + UptimeRobot (this guide):** works in practice, because the pinger keeps the
  service from sleeping. It is not guaranteed. Render may still restart or redeploy it.
- **Catch-up after a restart:** when the service starts, it pushes any notification that is less than
  30 minutes old and has no `pushStatus`. So a short restart does not lose a push.
- **Guaranteed always-on:** a paid Render **Web Service** on the Starter plan does not sleep. Set
  `plan: starter` in `render.yaml`. This costs money, but it is the only option that does not depend on a pinger.

Check Render's pricing page for the current price.

## 8. End-to-end test

1. Admin app → Notify → Send notification.
2. Render Logs show `sent <id>`.
3. The Admin list shows `Push: sent to all phones` for that entry.
4. The phone gets the push, with the picture if one was attached.

## 9. Phone checklist

- Notification permission allowed (Android 13+).
- Xiaomi / HyperOS / MIUI: Autostart ON, Battery saver → No restrictions.
- The app must be the latest build (v37 or newer).

## 10. Limits to know

- The free plan gives 750 instance hours per month. One service running 24/7 uses about 744 hours,
  so keep only this one free web service on that account.
- After a redeploy or a Render restart, notifications created during that short downtime are not pushed.
  They still appear in the app's Notifications page.
- Free instances can be slow to respond right after waking. Keeping the pinger running avoids this.

## 11. Security checklist

- [ ] GitHub repo is private.
- [ ] `serviceAccountKey.json` is not in the repo, a zip, or chat.
- [ ] The key is only in the Render environment variable.
- [ ] Old keys are deleted in Google Cloud IAM.
- [ ] Local `serviceAccountKey.json` on the PC is deleted.
- [ ] `/health` shows status only, never the key.

## Troubleshooting

| Log or symptom | Meaning | Fix |
|---|---|---|
| Deploy fails on health check | `/health` not reached | Check Start Command is `npm start` and Health Check Path is `/health` |
| `No key found` | env variable empty | Add `FIREBASE_SERVICE_ACCOUNT_JSON` |
| `not valid JSON` | paste incomplete | Paste the full JSON again |
| `This key belongs to ...` | key from another project | Generate a key for project-dev-47d7a |
| Service shows "sleeping" or pushes missed | pinger not set or stopped | Check UptimeRobot monitor is Up |
| `push failed ... messaging/...` | FCM rejected the send | Copy that line and check the error |
| `database listener error` | database or permission problem | Check the key's role and the database URL |
