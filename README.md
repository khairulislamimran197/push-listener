# Project Dev push listener (PC)

Sends a push to every Project Dev phone when the admin creates a notification.
Runs on your PC. No Cloud Functions or Blaze plan needed.
The key stays on this PC only. Never put it in the app.

## Setup (one time)
1. Install Node.js 18 or newer (`node -v` to check).
2. Firebase Console → Project settings → Service accounts → **Generate new private key**.
3. Save the file as `serviceAccountKey.json` in THIS folder. Never zip, upload, or share it.
4. In this folder run: `npm install`

## Run
`npm start`
Keep the window open. You will see "running". When the admin sends a notification:
- terminal shows `sent <id>`
- the entry in the Admin app shows `Push: sent to all phones`
- phones get the push (with picture if one was attached)

Existing notifications are ignored on start. Only new ones are pushed.
If the listener is off when a notification is sent, that notification is not pushed.
It still appears in the app's Notifications page.

## Troubleshooting
- `serviceAccountKey.json not found` → the file is in the wrong folder or has the wrong name.
- `This key belongs to ...` → the key is from another Firebase project.
- `push failed ... messaging/...` → the error text is shown; copy it when asking for help.
- Phone gets nothing but terminal says `sent`: check notification permission, and on Xiaomi/HyperOS turn on Autostart and set Battery saver to "No restrictions".
