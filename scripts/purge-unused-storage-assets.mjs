import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = await fs.readFile(path.join(root, '.env-local'), 'utf8').catch(() => '');
for (const line of env.split(/\r?\n/)) {
  const separator = line.indexOf('=');
  if (separator > 0) {
    const key = line.slice(0, separator).trim();
    if (key && !process.env[key]) process.env[key] = line.slice(separator + 1).trim();
  }
}

const { firebaseAdminDb, firebaseAdminBucket } = await import('../lib/firebase-admin.js');
const referenced = new Set();
const snapshot = await firebaseAdminDb.collection('fonts').get();
snapshot.forEach((document) => {
  const data = document.data();
  for (const file of data.files || []) if (file.path) referenced.add(file.path);
  if (data.image?.path) referenced.add(data.image.path);
});

const [files] = await firebaseAdminBucket.getFiles({ prefix: 'font-images/' });
const unused = files.filter((file) => !referenced.has(file.name));
for (const file of unused) await file.delete();

console.log(JSON.stringify({ checked: files.length, referenced: files.length - unused.length, deleted: unused.length }));
