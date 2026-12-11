export default async function handler(request, response) {
  if (request.method !== 'POST') {
    response.setHeader('Allow', ['POST']);
    return response.status(405).json({ error: 'Method not allowed' });
  }

  const accessKey = process.env.UNSPLASH_ACCESS_KEY;
  const downloadLocation = String(request.body?.downloadLocation || '');
  if (!accessKey || !downloadLocation) return response.status(204).end();

  try {
    const url = new URL(downloadLocation);
    if (url.hostname !== 'api.unsplash.com') return response.status(400).json({ error: 'Invalid Unsplash download location.' });
    await fetch(url, { headers: { Authorization: `Client-ID ${accessKey}` } });
    return response.status(204).end();
  } catch {
    return response.status(204).end();
  }
}
