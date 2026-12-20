// Project Dev push listener (Render Web Service, free plan).
//
// 1. Watches the "notifications" node in Realtime Database.
// 2. For every NEW entry, sends an FCM DATA message to topic "all".
//    The app's PushService.kt builds the notification on the phone (with picture, if any).
// 3. Writes pushStatus ("sent" or "failed: ...") back to the entry.
// 4. Runs a tiny HTTP server so Render can keep it up. GET /health returns status only, never the key.
//
// The key is read from the environment variable FIREBASE_SERVICE_ACCOUNT_JSON (for Render),
// or from serviceAccountKey.json next to this file (for a PC). It is never printed.

const fs = require("fs");
const http = require("http");
const path = require("path");
const admin = require("firebase-admin");

const EXPECTED_PROJECT = "project-dev-47d7a";
const DATABASE_URL = `https://${EXPECTED_PROJECT}-default-rtdb.firebaseio.com`;
const NODE = "notifications";
const TOPIC = "all";

const startedAt = Date.now();
let listening = false;
let pushesSent = 0;
let lastPushAt = null;
let lastError = null;

function loadServiceAccount() {
  const fromEnv = (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || "").trim();
  if (fromEnv) {
    try {
      return JSON.parse(fromEnv);
    } catch (e) {
      console.error("FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON. Paste the whole key file content.");
      process.exit(1);
    }
  }
  const file = path.join(__dirname, "serviceAccountKey.json");
  if (fs.existsSync(file)) {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  }
  console.error("No key found. Set FIREBASE_SERVICE_ACCOUNT_JSON, or put serviceAccountKey.json next to index.js.");
  process.exit(1);
}

// Health endpoint: Render checks it, and an external pinger (UptimeRobot) calls it so the service does not sleep.
const PORT = Number(process.env.PORT) || 10000;
http.createServer((req, res) => {
  if (req.url === "/" || req.url === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({
      ok: true,
      listening,
      pushesSent,
      lastPushAt,
      lastError,
      uptimeSec: Math.round((Date.now() - startedAt) / 1000),
    }));
    return;
  }
  res.writeHead(404);
  res.end();
}).listen(PORT, "0.0.0.0", () => console.log("health server on port", PORT));

const serviceAccount = loadServiceAccount();
if (serviceAccount.project_id !== EXPECTED_PROJECT) {
  console.error(`This key belongs to "${serviceAccount.project_id}", but the app uses "${EXPECTED_PROJECT}".`);
  process.exit(1);
}

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  databaseURL: DATABASE_URL,
});

const ref = admin.database().ref(NODE);
const known = new Set();

async function pushOne(snap) {
  const n = snap.val() || {};
  if (!n.title && !n.message) return;

  const title = String(n.title || "Project Dev").slice(0, 100);
  const message = String(n.message || "").slice(0, 200);
  const image = String(n.imageUrl || n.image || "");
  const projectId = String(n.projectId || "");

  try {
    const messageId = await admin.messaging().send({
      topic: TOPIC,
      data: { title, message, image, projectId, id: snap.key },
      android: { priority: "high" },
    });
    pushesSent += 1;
    lastPushAt = new Date().toISOString();
    console.log(lastPushAt, "sent", snap.key, messageId);
    await ref.child(snap.key).update({ pushStatus: "sent", pushedAt: Date.now() });
  } catch (e) {
    lastError = String(e.message || e.code || "unknown").slice(0, 200);
    console.error(new Date().toISOString(), "push failed", snap.key, e.code || "", e.message);
    await ref.child(snap.key).update({
      pushStatus: ("failed: " + (e.message || e.code || "unknown")).slice(0, 150),
    });
  }
}

// 1) Remember what already exists, so old notifications are not pushed again on each start.
// A notification written while the service was asleep or restarting is still pushed, but only if it is
// recent (last 30 minutes) and has no pushStatus yet. Older entries are never pushed again.
const CATCH_UP_MS = 30 * 60 * 1000;

ref.once("value").then(async (all) => {
  const now = Date.now();
  let caught = 0;
  const pending = [];
  all.forEach((c) => {
    known.add(c.key);
    const v = c.val() || {};
    const at = Number(v.at) || 0;
    if (!v.pushStatus && at > 0 && now - at < CATCH_UP_MS && (v.title || v.message)) {
      pending.push(c);
    }
  });
  console.log(`Known ${known.size} existing notification(s). Catch-up: ${pending.length}.`);
  for (const c of pending) {
    caught += 1;
    await pushOne(c);
  }
  if (caught) console.log(`Caught up ${caught} recent notification(s).`);

  // 2) Push only entries added after this point.
  ref.on("child_added", (snap) => {
    if (known.has(snap.key)) return;
    known.add(snap.key);
    pushOne(snap);
  }, (err) => {
    lastError = err.message;
    console.error("database listener error:", err.message);
  });

  listening = true;
  console.log(`Project Dev push listener running (${EXPECTED_PROJECT}).`);
}).catch((err) => {
  console.error("startup failed:", err.message);
  process.exit(1);
});
