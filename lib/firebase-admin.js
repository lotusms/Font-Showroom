import fs from 'node:fs';
import path from 'node:path';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';

function loadServiceAccount() {
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    return JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
  }

  const credentialPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
  if (!credentialPath) {
    throw new Error('Firebase Admin requires FIREBASE_SERVICE_ACCOUNT_JSON or FIREBASE_SERVICE_ACCOUNT_PATH.');
  }

  const resolvedPath = path.isAbsolute(credentialPath)
    ? credentialPath
    : path.join(process.cwd(), credentialPath);

  return JSON.parse(fs.readFileSync(resolvedPath, 'utf8'));
}

const app = getApps()[0] || initializeApp({
  credential: cert(loadServiceAccount()),
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || 'fontshowroom-c4200.firebasestorage.app',
});

export const firebaseAdminApp = app;
export const firebaseAdminAuth = getAuth(app);
export const firebaseAdminDb = getFirestore(app);
export const firebaseAdminStorage = getStorage(app);
export const firebaseAdminBucket = firebaseAdminStorage.bucket(
  process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || 'fontshowroom-c4200.firebasestorage.app',
);
