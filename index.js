// Project Dev push listener.
//
// 1. Watches the "notifications" node in Realtime Database.
// 2. For every NEW entry, sends an FCM DATA message to topic "all".
//    The app's PushService.kt builds the notification on the phone (with picture, if any).
// 3. Writes pushStatus ("sent" or "failed: ...") back to the entry.
//
// The key is read from the environment variable FIREBASE_SERVICE_ACCOUNT_JSON (for Render),
// or from serviceAccountKey.json next to this file (for your PC). It is never printed.

const fs = require("fs");
const path = require("path");
const admin = require("firebase-admin");

const EXPECTED_PROJECT = "project-dev-47d7a";
const DATABASE_URL = `https://${EXPECTED_PROJECT}-default-rtdb.firebaseio.com`;
const NODE = "notifications";
const TOPIC = "all";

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
    console.log(new Date().toISOString(), "sent", snap.key, messageId);
    await ref.child(snap.key).update({ pushStatus: "sent", pushedAt: Date.now() });
  } catch (e) {
    console.error(new Date().toISOString(), "push failed", snap.key, e.code || "", e.message);
    await ref.child(snap.key).update({
      pushStatus: ("failed: " + (e.message || e.code || "unknown")).slice(0, 150),
    });
  }
}

// 1) Remember what already exists, so old notifications are not pushed again on each start.
ref.once("value").then((all) => {
  all.forEach((c) => { known.add(c.key); });
  console.log(`Ignoring ${known.size} existing notification(s).`);

  // 2) Push only entries added after this point.
  ref.on("child_added", (snap) => {
    if (known.has(snap.key)) return;
    known.add(snap.key);
    pushOne(snap);
  }, (err) => console.error("database listener error:", err.message));

  console.log(`Project Dev push listener running (${EXPECTED_PROJECT}).`);
}).catch((err) => {
  console.error("startup failed:", err.message);
  process.exit(1);
});
