import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const envFile = await fs.readFile(path.join(root, '.env.local'), 'utf8').catch(() => '');
for (const line of envFile.split(/\r?\n/)) {
  const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (match && !process.env[match[1]]) process.env[match[1]] = match[2];
}
const { firebaseAdminDb, firebaseAdminStorage } = await import('../lib/firebase-admin.js');
const bucket = firebaseAdminStorage.bucket();

function cleanName(filename) {
  return filename
    .replace(/\.(ttf|otf)$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseVariant(filename, order) {
  const words = cleanName(filename).split(' ');
  const styles = {
    extrabold: 'Extra Bold', ultrabold: 'Ultra Bold', semibold: 'Semi Bold', semilight: 'Semi Light',
    bolditalic: 'Bold Italic', blackitalic: 'Black Italic', lightitalic: 'Light Italic',
    hairlineitalic: 'Hairline Italic', demi: 'Demi Bold', bold: 'Bold', bd: 'Bold', black: 'Black',
    bk: 'Black', medium: 'Medium', light: 'Light', lt: 'Light', thin: 'Thin', hairline: 'Hairline',
    book: 'Book', regular: 'Regular', rg: 'Regular', roman: 'Roman', italic: 'Italic', ital: 'Italic',
    it: 'Italic', oblique: 'Oblique',
  };
  const familyWords = [];
  const styleWords = [];
  for (let index = 0; index < words.length; index += 1) {
    const key = words[index].toLowerCase();
    const combined = `${key}${words[index + 1]?.toLowerCase() || ''}`;
    if (index > 0 && ['extrabold', 'ultrabold', 'semibold'].includes(combined)) {
      styleWords.push(styles[combined]);
      index += 1;
    } else if (index > 0 && styles[key]) {
      styleWords.push(styles[key]);
    } else if (!['variablefont', 'variable', 'wght'].includes(key)) {
      familyWords.push(words[index]);
    }
  }
  const familyName = familyWords.join(' ').trim() || cleanName(filename);
  return { familyName, style: [...new Set(styleWords)].join(' ') || 'Regular', fileName: filename, order };
}

function classify(name) {
  const value = name.toLowerCase();
  if (value === 'amazing paradise') return 'Display';
  if (/mono|code|courier|digital|typewriter|console/.test(value)) return 'Monospace';
  if (/script|callig|signature|brush|aisha|allison|allura|bickham|carattere|dancing|cursive|pen|swash/.test(value)) return 'Script';
  if (/hand|blossom|chalk|crayon|comic|marker|sketch|people|bunch|casual|doodle|lettering/.test(value)) return 'Handwritten';
  if (/slab|cooper|rockwell|breymont|britannic/.test(value)) return 'Slab serif';
  if (/serif|abhaya|alegreya|bodoni|cardo|cinzel|cormorant|garamond|century|eras|dustismo/.test(value)) return 'Serif';
  if (/sans|arial|archivo|avenir|barlow|caviar|comfortaa|clemente|aller/.test(value)) return 'Sans serif';
  return 'Display';
}

function idFor(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

async function uploadFile(localPath, storagePath, contentType, existing) {
  if (existing.has(storagePath)) return;
  await bucket.upload(localPath, {
    destination: storagePath,
    resumable: false,
    metadata: { contentType, cacheControl: 'public,max-age=31536000,immutable' },
  });
  existing.add(storagePath);
}

async function runLimited(items, limit, worker) {
  let cursor = 0;
  await Promise.all(Array.from({ length: limit }, async () => {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      await worker(items[index], index);
    }
  }));
}

const [storedFiles] = await bucket.getFiles({ prefix: '' });
const existing = new Set(storedFiles.map((file) => file.name));
const fontDirectory = path.join(root, 'public', 'fonts');
const imageDirectory = path.join(root, 'public', 'font-images');
const fontNames = (await fs.readdir(fontDirectory)).filter((file) => /\.(ttf|otf)$/i.test(file)).sort((a, b) => cleanName(a).localeCompare(cleanName(b)));
const families = new Map();

fontNames.forEach((file, index) => {
  const parsed = parseVariant(file, index);
  const id = idFor(parsed.familyName);
  if (!families.has(id)) families.set(id, { id, displayName: parsed.familyName, order: families.size, files: [] });
  families.get(id).files.push({ fileName: file, style: parsed.style, path: `fonts/${id}/${file}` });
});

const imageNames = (await fs.readdir(imageDirectory)).filter((file) => /\.jpe?g$/i.test(file)).sort();
await runLimited(fontNames, 8, async (file) => {
  const parsed = parseVariant(file);
  const storagePath = `fonts/${idFor(parsed.familyName)}/${file}`;
  await uploadFile(path.join(fontDirectory, file), storagePath, file.toLowerCase().endsWith('.otf') ? 'font/otf' : 'font/ttf', existing);
});
await runLimited(imageNames, 8, async (file) => {
  await uploadFile(path.join(imageDirectory, file), `font-images/${file}`, 'image/jpeg', existing);
});

const documents = [...families.values()].map((family) => ({
  ...family,
  classification: classify(family.displayName),
  imageOrder: 299 + family.order,
  image: { path: `font-images/font-showcase-${String(300 + family.order).padStart(4, '0')}.jpg` },
  source: 'firebase',
  updatedAt: new Date(),
  migratedAt: new Date(),
}));

let batch = firebaseAdminDb.batch();
let batchCount = 0;
for (const document of documents) {
  batch.set(firebaseAdminDb.collection('fonts').doc(document.id), document, { merge: true });
  batchCount += 1;
  if (batchCount === 400) {
    await batch.commit();
    batch = firebaseAdminDb.batch();
    batchCount = 0;
  }
}
if (batchCount) await batch.commit();

console.log(JSON.stringify({ families: documents.length, fontFiles: fontNames.length, images: imageNames.length }));
