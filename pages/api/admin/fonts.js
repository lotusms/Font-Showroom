import { firebaseAdminBucket, firebaseAdminDb } from '../../../lib/firebase-admin';
import { getSessionUser } from '../../../lib/user-session';

export const config = {
  api: {
    bodyParser: {
      sizeLimit: '26mb',
    },
  },
};

function safeFileName(filename) {
  return filename.replace(/[^a-z0-9._ -]/gi, '').replace(/\s+/g, '-');
}

export default async function handler(request, response) {
  if (request.method !== 'POST') {
    response.setHeader('Allow', ['POST']);
    return response.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const user = await getSessionUser(request);
    if (!user) return response.status(401).json({ error: 'Sign in to manage the collection.' });
    if (user.role !== 'admin') return response.status(403).json({ error: 'Administrator access is required.' });

    const { action } = request.body || {};
    if (action === 'metadata') {
      const displayName = String(request.body.displayName || '').trim();
      const classification = String(request.body.classification || 'Display').trim();
      const id = String(request.body.id || '').trim();
      if (!displayName || !id) return response.status(400).json({ error: 'A font family is required.' });
      await firebaseAdminDb.collection('fonts').doc(id).set({
        displayName,
        classification,
        updatedAt: new Date(),
        updatedBy: user.uid,
      }, { merge: true });
      return response.status(200).json({ ok: true });
    }

    if (action === 'upload') {
      const originalName = safeFileName(String(request.body.fileName || ''));
      if (!/\.(ttf|otf)$/i.test(originalName)) return response.status(400).json({ error: 'Only TTF and OTF files are supported.' });
      const bytes = Buffer.from(String(request.body.data || ''), 'base64');
      if (!bytes.length || bytes.length > 10 * 1024 * 1024) return response.status(400).json({ error: 'The font must be smaller than 10 MB.' });
      const imageName = safeFileName(String(request.body.imageName || ''));
      const imageBytes = Buffer.from(String(request.body.imageData || ''), 'base64');
      const externalImageUrl = String(request.body.externalImageUrl || '');
      if (!externalImageUrl && (!/\.(jpg|jpeg|png|webp)$/i.test(imageName) || !imageBytes.length || imageBytes.length > 8 * 1024 * 1024)) {
        return response.status(400).json({ error: 'A showcase JPG, PNG, or WebP image smaller than 8 MB is required.' });
      }
      if (externalImageUrl && new URL(externalImageUrl).hostname !== 'images.unsplash.com') {
        return response.status(400).json({ error: 'The external image must be hosted by Unsplash.' });
      }
      const familyName = String(request.body.familyName || '').trim() || originalName.replace(/\.(ttf|otf)$/i, '');
      const classification = String(request.body.classification || 'Display');
      const style = String(request.body.style || 'Regular');
      const id = familyName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const reference = firebaseAdminDb.collection('fonts').doc(id);
      const snapshot = await reference.get();
      if (snapshot.exists) {
        return response.status(409).json({ error: `${snapshot.data().displayName || familyName} already exists in the collection.` });
      }
      const path = `fonts/${Date.now()}-${originalName}`;
      const imageExtension = imageName.split('.').pop().toLowerCase();
      const imagePath = `font-images/${id}-${Date.now()}.${imageExtension || 'jpg'}`;

      await firebaseAdminBucket.file(path).save(bytes, {
        contentType: originalName.toLowerCase().endsWith('.otf') ? 'font/otf' : 'font/ttf',
        resumable: false,
        metadata: { cacheControl: 'public,max-age=31536000,immutable' },
      });
      if (!externalImageUrl) {
        await firebaseAdminBucket.file(imagePath).save(imageBytes, {
          contentType: imageExtension === 'png' ? 'image/png' : imageExtension === 'webp' ? 'image/webp' : 'image/jpeg',
          resumable: false,
          metadata: { cacheControl: 'public,max-age=31536000,immutable' },
        });
      }

      const files = snapshot.exists ? snapshot.data().files || [] : [];
      files.push({ fileName: originalName, style, path });
      await reference.set({
        displayName: familyName,
        classification,
        files,
        order: snapshot.exists ? snapshot.data().order ?? 0 : -Date.now(),
        image: {
          path: externalImageUrl ? '' : imagePath,
          url: externalImageUrl || '',
          source: externalImageUrl ? 'unsplash' : 'upload',
          credit: request.body.imageCredit || null,
        },
        source: 'firebase',
        updatedAt: new Date(),
        updatedBy: user.uid,
        createdAt: snapshot.exists ? snapshot.data().createdAt || new Date() : new Date(),
      }, { merge: true });

      return response.status(201).json({
        ok: true,
        font: {
          id,
          displayName: familyName,
          classification,
          files: [{ fileName: originalName, style, path }],
          file: { fileName: originalName, style, path },
          previewUrl: `/api/admin/font-file?path=${encodeURIComponent(path)}`,
          source: 'firebase',
        },
      });
    }

    return response.status(400).json({ error: 'Unknown font action.' });
  } catch (error) {
    return response.status(500).json({
      error: error.code === 7 || /firestore|storage/i.test(error.message || '')
        ? 'Firebase Firestore and Storage must be enabled before managing uploaded fonts.'
        : 'Unable to update the font collection.',
    });
  }
}
