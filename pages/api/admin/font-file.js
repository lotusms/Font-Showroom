import { firebaseAdminStorage } from '../../../lib/firebase-admin';
import { getSessionUser } from '../../../lib/user-session';

export default async function handler(request, response) {
  if (request.method !== 'GET') {
    response.setHeader('Allow', ['GET']);
    return response.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const user = await getSessionUser(request);
    if (!user) return response.status(401).json({ error: 'Sign in to preview uploaded fonts.' });
    if (user.role !== 'admin') return response.status(403).json({ error: 'Administrator access is required.' });

    const objectPath = String(request.query.path || '');
    if (!objectPath.startsWith('fonts/') || !/\.(ttf|otf)$/i.test(objectPath) || objectPath.includes('..')) {
      return response.status(400).json({ error: 'Invalid font path.' });
    }
    const [contents] = await firebaseAdminStorage.bucket().file(objectPath).download();
    response.setHeader('Content-Type', objectPath.toLowerCase().endsWith('.otf') ? 'font/otf' : 'font/ttf');
    response.setHeader('Cache-Control', 'private, max-age=300');
    return response.status(200).send(contents);
  } catch {
    return response.status(404).json({ error: 'Font file not found.' });
  }
}
