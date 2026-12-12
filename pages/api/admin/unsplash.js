import { getSessionUser } from '../../../lib/user-session';

export default async function handler(request, response) {
  if (request.method !== 'GET') {
    response.setHeader('Allow', ['GET']);
    return response.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const user = await getSessionUser(request);
    if (!user) return response.status(401).json({ error: 'Sign in to search images.' });
    if (user.role !== 'admin') return response.status(403).json({ error: 'Administrator access is required.' });

    const accessKey = process.env.UNSPLASH_ACCESS_KEY;
    if (request.query.trigger) {
      const triggerUrl = new URL(String(request.query.trigger));
      if (triggerUrl.hostname !== 'api.unsplash.com') {
        return response.status(400).json({ error: 'Invalid Unsplash download trigger.' });
      }
      if (!accessKey) return response.status(200).json({ ok: true, tracked: false });
      const triggerResponse = await fetch(triggerUrl, {
        headers: { Authorization: `Client-ID ${accessKey}` },
      });
      if (!triggerResponse.ok) {
        return response.status(200).json({ ok: true, tracked: false, warning: 'Unsplash download tracking is temporarily rate limited.' });
      }
      const download = await triggerResponse.json();
      return response.status(200).json({ ok: true, url: download.url });
    }

    const query = String(request.query.q || '').trim();
    if (!query) return response.status(400).json({ error: 'Enter an image search term.' });

    const params = new URLSearchParams({ query, per_page: '24', orientation: 'landscape' });
    let searchResponse;
    if (accessKey) {
      searchResponse = await fetch(`https://api.unsplash.com/search/photos?${params}`, {
        headers: { Authorization: `Client-ID ${accessKey}` },
      });
    }
    if (!searchResponse || searchResponse.status === 403 || searchResponse.status === 429) {
      searchResponse = await fetch(`https://unsplash.com/napi/search/photos?${params}`);
    }
    if (!searchResponse.ok) {
      return response.status(searchResponse.status).json({ error: 'Unsplash search could not be completed.' });
    }
    const result = await searchResponse.json();
    return response.status(200).json({
      photos: result.results.filter((photo) => !photo.plus && !photo.premium).map((photo) => ({
        id: photo.id,
        thumb: photo.urls.small,
        image: photo.urls.regular,
        download: photo.urls.raw,
        downloadLocation: photo.links.download_location,
        alt: photo.alt_description || photo.description || query,
        photographer: photo.user.name,
        photographerUrl: photo.user.links.html,
        sourceUrl: photo.links.html,
      })),
    });
  } catch (error) {
    return response.status(500).json({ error: 'Image search is unavailable.' });
  }
}
