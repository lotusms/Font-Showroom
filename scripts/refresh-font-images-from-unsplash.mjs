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

const accessKey = process.env.UNSPLASH_ACCESS_KEY;
if (!accessKey) throw new Error('Set UNSPLASH_ACCESS_KEY in .env-local or the environment.');

const themes = {
  nature: 'mountain forest coast landscape nature',
  sports: 'sports stadium athletic',
  music: 'music concert stage',
  cinema: 'cinema theater film',
  christmas: 'christmas decoration holiday',
  wedding: 'wedding flowers celebration',
  coffee: 'coffee cafe warm',
  animals: 'wildlife animals nature',
  space: 'space stars galaxy',
  ocean: 'ocean beach coast',
  city: 'city architecture urban',
  travel: 'travel road adventure',
};

const pools = {};
for (const [theme, query] of Object.entries(themes)) {
  const response = await fetch(`https://api.unsplash.com/search/photos?${new URLSearchParams({ query, per_page: theme === 'nature' ? '12' : '8', orientation: 'landscape' })}`, {
    headers: { Authorization: `Client-ID ${accessKey}` },
  });
  if (!response.ok) throw new Error(`Unsplash search failed for "${theme}" (${response.status})`);
  const result = await response.json();
  pools[theme] = result.results.filter((photo) => photo.urls?.regular).slice(0, theme === 'nature' ? 5 : 2);
  for (const photo of pools[theme]) {
    await fetch(photo.links.download_location, {
      headers: { Authorization: `Client-ID ${accessKey}` },
    });
  }
}

function themeFor(name) {
  const value = name.toLowerCase();
  if (/christmas|holiday|santa|winter|noel/.test(value)) return 'christmas';
  if (/wedding|love|romance|valentine|bride|blossom/.test(value)) return 'wedding';
  if (/music|dance|disco|jazz|concert|rock|sound/.test(value)) return 'music';
  if (/sport|football|soccer|basket|baseball|arena|race|game/.test(value)) return 'sports';
  if (/cinema|movie|film|theatre|theater/.test(value)) return 'cinema';
  if (/coffee|cafe|espresso|brew/.test(value)) return 'coffee';
  if (/dog|cat|horse|cow|wolf|fox|bird|animal|armadillo|wildlife/.test(value)) return 'animals';
  if (/space|moon|galaxy|star|astro|digital/.test(value)) return 'space';
  if (/caribbean|ocean|sea|beach|surf|island/.test(value)) return 'ocean';
  if (/city|urban|metro|street|berlin|brazil/.test(value)) return 'city';
  if (/adventure|travel|road|cowboy|explore|desert/.test(value)) return 'travel';
  return 'nature';
}

function hashText(value) {
  let hash = 0;
  for (const character of value) hash = ((hash << 5) - hash + character.charCodeAt(0)) | 0;
  return Math.abs(hash);
}

const { firebaseAdminDb } = await import('../lib/firebase-admin.js');
const snapshot = await firebaseAdminDb.collection('fonts').get();
let batch = firebaseAdminDb.batch();
let batchCount = 0;
for (const document of snapshot.docs) {
  const data = document.data();
  const theme = themeFor(data.displayName || document.id);
  const pool = pools[theme] || pools.nature;
  const seed = hashText(document.id);
  const photo = pool[seed % pool.length];
  const image = new URL(photo.urls.regular);
  image.searchParams.set('auto', 'format');
  image.searchParams.set('fit', 'crop');
  image.searchParams.set('crop', 'focalpoint');
  image.searchParams.set('fp-x', ((seed % 55) / 100 + 0.22).toFixed(2));
  image.searchParams.set('fp-y', ((seed % 35) / 100 + 0.3).toFixed(2));
  image.searchParams.set('fp-z', String(1 + (seed % 4) * 0.12));
  image.searchParams.set('w', String(1400 + (seed % 6) * 70));
  image.searchParams.set('h', String(900 + (seed % 4) * 30));
  image.searchParams.set('q', String(78 + (seed % 4) * 3));
  batch.update(document.ref, {
    'image.path': '',
    'image.url': image.toString(),
    'image.theme': theme,
    'image.source': 'unsplash',
    'image.credit': {
      photographer: photo.user.name,
      photographerUrl: photo.user.links.html,
      sourceUrl: photo.links.html,
      unsplashId: photo.id,
    },
    updatedAt: new Date(),
  });
  batchCount += 1;
  if (batchCount === 400) {
    await batch.commit();
    batch = firebaseAdminDb.batch();
    batchCount = 0;
  }
}
if (batchCount) await batch.commit();
console.log(JSON.stringify({
  fontsUpdated: snapshot.size,
  sourcePhotos: Object.fromEntries(Object.entries(pools).map(([theme, items]) => [theme, items.length])),
}));
