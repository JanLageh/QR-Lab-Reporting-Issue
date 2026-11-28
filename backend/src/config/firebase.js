const fs = require('fs');
const path = require('path');
const admin = require('firebase-admin');
const env = require('./env');

let firestoreInstance = null;
let initialized = false;
let databaseMode = 'uninitialized';

function initFirebase() {
  if (initialized) {
    return { db: firestoreInstance, mode: databaseMode };
  }
  initialized = true;

  if (env.useMemoryFallback) {
    databaseMode = 'local-fallback';
    console.log('[DB] USE_MEMORY_FALLBACK=true -> using local JSON fallback store.');
    return { db: null, mode: databaseMode };
  }

  try {
    if (admin.apps.length > 0) {
      firestoreInstance = admin.firestore();
      databaseMode = 'firestore';
      return { db: firestoreInstance, mode: databaseMode };
    }

    // 1. Inline JSON credential (e.g., Render, Railway, Cloud Run)
    if (env.firebaseServiceAccountJson) {
      const serviceAccount = JSON.parse(env.firebaseServiceAccountJson);
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
      });
      firestoreInstance = admin.firestore();
      databaseMode = 'firestore';
      console.log('[DB] Connected to Firebase Firestore via FIREBASE_SERVICE_ACCOUNT_JSON.');
      return { db: firestoreInstance, mode: databaseMode };
    }

    // 2. Service account file path
    const resolvedPath = path.resolve(__dirname, '../../', env.firebaseServiceAccountPath);
    if (fs.existsSync(resolvedPath)) {
      const serviceAccount = JSON.parse(fs.readFileSync(resolvedPath, 'utf8'));
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
      });
      firestoreInstance = admin.firestore();
      databaseMode = 'firestore';
      console.log(`[DB] Connected to Firebase Firestore via ${resolvedPath}.`);
      return { db: firestoreInstance, mode: databaseMode };
    }

    // 3. Firestore Emulator or Application Default Credentials
    if (env.firestoreEmulatorHost || process.env.GOOGLE_APPLICATION_CREDENTIALS) {
      admin.initializeApp({
        projectId: process.env.FIREBASE_PROJECT_ID || 'qr-lab-issue-reporting',
      });
      firestoreInstance = admin.firestore();
      databaseMode = env.firestoreEmulatorHost ? 'firestore-emulator' : 'firestore';
      console.log(`[DB] Connected to Firebase Firestore (${databaseMode}).`);
      return { db: firestoreInstance, mode: databaseMode };
    }

    // 4. No credentials found -> gracefully fall back for immediate local development/demo
    databaseMode = 'local-fallback';
    console.warn(
      '[DB] Firebase serviceAccountKey.json not found. Running in local fallback mode.\n' +
        '     To connect to Firebase Firestore, place your serviceAccountKey.json in backend/ or set FIREBASE_SERVICE_ACCOUNT_JSON.'
    );
    return { db: null, mode: databaseMode };
  } catch (err) {
    databaseMode = 'local-fallback';
    console.error('[DB] Failed to initialize Firebase Admin SDK, falling back to local store:', err.message);
    return { db: null, mode: databaseMode };
  }
}

function getDatabaseMode() {
  if (!initialized) initFirebase();
  return databaseMode;
}

function getFirestoreDb() {
  if (!initialized) initFirebase();
  return firestoreInstance;
}

module.exports = {
  initFirebase,
  getFirestoreDb,
  getDatabaseMode,
};
