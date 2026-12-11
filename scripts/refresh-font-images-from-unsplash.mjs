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

const themes = {
  nature: [
    'mountain lake', 'forest path', 'ocean cliffs', 'desert dunes', 'waterfall river',
    'fog landscape', 'snow mountains', 'wildflower meadow', 'tropical forest', 'rocky coast',
    'green valley', 'autumn forest', 'winter trees', 'storm clouds', 'sunset sky',
    'sunrise field', 'misty lake', 'canyon landscape', 'volcanic landscape', 'grassland wildlife',
    'pine forest', 'rain forest', 'rolling hills', 'river valley', 'beach landscape',
    'windy coast', 'moon landscape', 'ice glacier', 'garden flowers', 'national park',
  ],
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
  pools[theme] = [];
  const queries = Array.isArray(query) ? query : [query];
  for (const searchQuery of queries) {
    const response = await fetch(`https://unsplash.com/napi/search/photos?${new URLSearchParams({ query: searchQuery, page: '1', per_page: '30', orientation: 'landscape' })}`);
    if (!response.ok) throw new Error(`Unsplash search failed for "${theme}" query "${searchQuery}" (${response.status})`);
    const result = await response.json();
    pools[theme].push(...result.results.filter((photo) => photo.urls?.regular && !photo.plus && !photo.premium));
  }
  pools[theme] = [...new Map(pools[theme].map((photo) => [photo.id, photo])).values()];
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
const usedPhotos = new Set();
const allPhotos = Object.values(pools).flat();
console.log('Available photos', JSON.stringify(Object.fromEntries(Object.entries(pools).map(([key, value]) => [key, value.length]))), 'unique', new Set(allPhotos.map((photo) => photo.id)).size);
let batch = firebaseAdminDb.batch();
let batchCount = 0;
for (const document of snapshot.docs) {
  const data = document.data();
  const theme = themeFor(data.displayName || document.id);
  const preferredPool = pools[theme] || pools.nature;
  const seed = hashText(document.id);
  const orderedPool = [
    ...preferredPool.slice(seed % preferredPool.length),
    ...preferredPool.slice(0, seed % preferredPool.length),
    ...pools.nature,
    ...allPhotos,
  ];
  const photo = orderedPool.find((item) => !usedPhotos.has(item.id));
  if (!photo) throw new Error('Not enough unique Unsplash photos for the current catalog.');
  usedPhotos.add(photo.id);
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
      downloadLocation: photo.links.download_location,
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
  uniquePhotos: usedPhotos.size,
  sourcePhotos: Object.fromEntries(Object.entries(pools).map(([theme, items]) => [theme, items.length])),
}));
