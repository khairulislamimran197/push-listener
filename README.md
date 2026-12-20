# Project Dev push listener

Sends an FCM push to every Project Dev phone when a new entry is written to `notifications`
in Realtime Database. It runs as a Render Background Worker (24/7).

Files:
- `index.js`        the listener
- `package.json`    dependencies (firebase-admin)
- `render.yaml`     Render Blueprint (worker config)
- `.gitignore`      keeps the key and node_modules out of git

---------------------------------------------------------------------
## 1. Create a new service account key (do this first)

The old Easy Pay key was inside an APK, so treat it as leaked: revoke it.

1. Open Firebase Console → project **project-dev-47d7a** → ⚙ Project settings → Service accounts.
2. Click **Manage service account permissions** (opens Google Cloud IAM), find the Firebase Admin SDK
   service account, and delete any old keys you do not use.
3. Back in Firebase Console, click **Generate new private key** → Generate key.
4. A JSON file downloads. Keep it private. You will paste its content into Render in step 5.

## 2. Test on your PC first (optional, recommended)

1. Put the downloaded file in this folder and name it `serviceAccountKey.json`.
2. Run `npm install` then `npm start`.
3. You should see `Project Dev push listener running (project-dev-47d7a).`
4. Send a notification from the Admin app. The terminal shows `sent <id>`.
5. Stop with Ctrl+C. Delete `serviceAccountKey.json` from the PC when the Render setup works.

## 3. Put the code on GitHub (private repo)

1. Create a **private** GitHub repository, for example `project-dev-push-listener`.
2. Upload these files to the ROOT of the repo: `index.js`, `package.json`, `render.yaml`,
   `.gitignore`, `README.md`.
3. Do NOT upload `serviceAccountKey.json` or `node_modules`. `.gitignore` already blocks them.
4. Check on GitHub that the file list has no key file.

## 4. Create the worker on Render

1. Sign up at https://render.com and connect your GitHub account.
2. Option A (easiest): New → **Blueprint** → select the repo → Apply. Render reads `render.yaml`.
   Option B: New → **Background Worker** → select the repo → Runtime: Node →
   Build Command: `npm install` → Start Command: `npm start` → Plan: Starter.
3. Choose a region near you (for example Singapore).

## 5. Add the key as an environment variable

1. Open the worker → **Environment** tab.
2. Add variable: key `FIREBASE_SERVICE_ACCOUNT_JSON`.
3. Value: open the downloaded JSON file in a text editor, select all, copy, and paste the whole content
   (the `{ ... }` with all lines). Save.
4. Render redeploys automatically.

Do not copy the key into the code, the README, a chat, or a screenshot.

## 6. Check it is running

1. Open the worker → **Logs**.
2. Expected first lines: `Ignoring N existing notification(s).` and
   `Project Dev push listener running (project-dev-47d7a).`
3. If you see `FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON`, the paste was incomplete. Paste again.
4. If you see `This key belongs to ...`, the key is from another project. Use the key for project-dev-47d7a.

## 7. End-to-end test

1. Open the Project Dev Admin app → Notify → Send notification (title + message).
2. Render Logs show `sent <id>`.
3. The entry in the Admin list shows `Push: sent to all phones`.
4. The phone shows the push (with picture if you attached one).

Notifications created while the worker is down are not pushed when it comes back. They still appear
in the app's Notifications page.

## 8. Phone checklist

- Notification permission allowed (Android 13+: the app asks on first open).
- Xiaomi / HyperOS / MIUI: Settings → Apps → Project Dev → Autostart ON; Battery saver → No restrictions.
- The phone must have internet. The app must be installed from this build (v37 or newer).

## 9. Operations

- **Restart:** Render dashboard → Manual Deploy → Restart, or push a commit.
- **Cost:** Background Workers are paid on Render. Check the current price on the Render pricing page.
- **Change the key:** create a new key in Firebase, paste it into the Environment variable, then
  delete the old key in Google Cloud IAM.
- **Stop sending:** Render dashboard → Suspend the worker.

## 10. Security checklist

- [ ] The GitHub repo is private.
- [ ] `serviceAccountKey.json` is not in the repo, not in any zip, not in chat.
- [ ] The key is only in the Render environment variable.
- [ ] Old keys are deleted in Google Cloud IAM.
- [ ] The local `serviceAccountKey.json` on your PC is deleted after Render works.
- [ ] Render Logs never show the key (this code does not print it).

## Troubleshooting

| Log message | Meaning | Fix |
|---|---|---|
| `No key found` | Env var empty and no local file | Add `FIREBASE_SERVICE_ACCOUNT_JSON` in Render |
| `not valid JSON` | Pasted text is broken | Paste the full file content again |
| `This key belongs to ...` | Key from another project | Generate a key for project-dev-47d7a |
| `push failed ... messaging/...` | FCM rejected the send | Copy the line and check the error text |
| `database listener error` | Database URL or permission problem | Check DATABASE_URL and the key's role |
| Worker keeps restarting | Crash on start | Read the first error line in Logs |
