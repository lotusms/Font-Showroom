import { firebaseAdminStorage } from '../../../lib/firebase-admin';

const PUBLIC_PREFIXES = ['fonts/', 'font-images/'];

export default async function handler(request, response) {
  if (request.method !== 'GET') {
    response.setHeader('Allow', ['GET']);
    return response.status(405).json({ error: 'Method not allowed' });
  }

  const objectPath = String(request.query.path || '');
  if (!PUBLIC_PREFIXES.some((prefix) => objectPath.startsWith(prefix)) || objectPath.includes('..')) {
    return response.status(400).json({ error: 'Invalid catalog path.' });
  }

  try {
    const file = firebaseAdminStorage.bucket().file(objectPath);
    const [metadata] = await file.getMetadata();
    const [contents] = await file.download();
    response.setHeader('Content-Type', metadata.contentType || 'application/octet-stream');
    response.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
    return response.status(200).send(contents);
  } catch {
    return response.status(404).json({ error: 'Catalog asset not found.' });
  }
}
