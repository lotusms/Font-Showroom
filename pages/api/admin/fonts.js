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

function inferFamilyName(filename) {
  const words = filename
    .replace(/\.(ttf|otf)$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ');
  const styleWords = new Set([
    'hairline', 'thin', 'light', 'extralight', 'ultralight', 'book', 'regular', 'roman',
    'medium', 'semibold', 'bold', 'extrabold', 'ultrabold', 'black', 'heavy', 'italic',
    'oblique', 'condensed', 'display', 'smallcaps',
  ]);
  return words.filter((word, index) => index === 0 || !styleWords.has(word.toLowerCase())).join(' ');
}

function fingerprintFontFile(filename) {
  return String(filename)
    .replace(/\.(ttf|otf)$/i, '')
    .replace(/personal\s*use/gi, '')
    .replace(/\bdemo\b/gi, '')
    .replace(/\btrial\b/gi, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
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
    if (action === 'preflight') {
      const requested = Array.isArray(request.body.fonts) ? request.body.fonts : [];
      if (!requested.length) return response.status(400).json({ error: 'At least one staged font is required.' });
      const allFonts = await firebaseAdminDb.collection('fonts').get();
      const byId = new Map(allFonts.docs.map((document) => [document.id, document.data()]));
      const existingFingerprints = new Map();
      for (const font of byId.values()) {
        for (const file of font.files || []) {
          existingFingerprints.set(fingerprintFontFile(file.fileName), font.displayName || 'Existing family');
        }
      }
      const staged = new Set();
      const duplicates = [];
      const existingFamilies = [];
      for (const item of requested) {
        const id = String(item.familyName || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        const fileName = String(item.fileName || '');
        const batchKey = `${id}:${fileName.toLowerCase()}`;
        if (staged.has(batchKey)) duplicates.push({ fileName, reason: 'Duplicate in this batch' });
        staged.add(batchKey);
        const existing = byId.get(id);
        const existingFileFamily = existingFingerprints.get(fingerprintFontFile(fileName));
        if (existing) {
          existingFamilies.push({ familyName: existing.displayName, id });
          if ((existing.files || []).some((file) => fingerprintFontFile(file.fileName) === fingerprintFontFile(fileName))) {
            duplicates.push({ fileName, reason: `Already exists in ${existing.displayName}` });
          }
        }
        if (existingFileFamily && !duplicates.some((item) => item.fileName === fileName)) {
          duplicates.push({ fileName, reason: `Already exists in ${existingFileFamily}` });
        }
      }
      return response.status(200).json({ ok: !duplicates.length, duplicates, existingFamilies });
    }

    if (action === 'delete') {
      const id = String(request.body.id || '');
      if (!id) return response.status(400).json({ error: 'A font family is required.' });
      const reference = firebaseAdminDb.collection('fonts').doc(id);
      const snapshot = await reference.get();
      if (!snapshot.exists) return response.status(404).json({ error: 'Font family not found.' });
      const font = snapshot.data();

      await firebaseAdminDb.collection('deletedFonts').doc(id).set({
        id,
        displayName: font.displayName || id,
        deletedAt: new Date(),
        deletedBy: user.uid,
        available: false,
      }, { merge: true });

      const updates = [];
      const users = await firebaseAdminDb.collection('users').get();
      for (const document of users.docs) {
        const userData = document.data();
        for (const field of ['savedFonts', 'fontCollection', 'favorites', 'collections']) {
          if (!Array.isArray(userData[field])) continue;
          const next = userData[field].map((saved) => {
            if (typeof saved === 'string') return saved === id ? { fontId: id, available: false, status: 'unavailable' } : saved;
            if (saved?.fontId === id || saved?.id === id) return { ...saved, available: false, status: 'unavailable' };
            return saved;
          });
          updates.push({ ref: document.ref, field, value: next });
        }
      }

      for (const groupName of ['savedFonts', 'fontCollections', 'favorites', 'fonts']) {
        try {
          const matches = await firebaseAdminDb.collectionGroup(groupName).where('fontId', '==', id).get();
          matches.forEach((document) => updates.push({
            ref: document.ref,
            field: null,
            value: { available: false, status: 'unavailable', unavailableAt: new Date() },
          }));
        } catch {
          // A collection group may not exist or may require a future index; array references remain covered.
        }
      }

      let batch = firebaseAdminDb.batch();
      let batchCount = 0;
      for (const update of updates) {
        if (update.field) batch.update(update.ref, { [update.field]: update.value });
        else batch.set(update.ref, update.value, { merge: true });
        batchCount += 1;
        if (batchCount === 400) {
          await batch.commit();
          batch = firebaseAdminDb.batch();
          batchCount = 0;
        }
      }
      if (batchCount) await batch.commit();

      await Promise.all((font.files || []).filter((file) => file.path).map((file) =>
        firebaseAdminBucket.file(file.path).delete({ ignoreNotFound: true }),
      ));
      if (font.image?.path) {
        await firebaseAdminBucket.file(font.image.path).delete({ ignoreNotFound: true });
      }
      await reference.delete();
      return response.status(200).json({ ok: true, fontId: id });
    }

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

    if (action === 'update') {
      const id = String(request.body.id || '');
      const displayName = String(request.body.familyName || '').trim();
      const classification = String(request.body.classification || 'Display');
      if (!id || !displayName) return response.status(400).json({ error: 'Font family information is required.' });

      const reference = firebaseAdminDb.collection('fonts').doc(id);
      const snapshot = await reference.get();
      if (!snapshot.exists) return response.status(404).json({ error: 'Font family not found.' });
      const allFonts = await firebaseAdminDb.collection('fonts').get();
      const normalizedName = displayName.toLowerCase().replace(/[^a-z0-9]+/g, '');
      const duplicate = allFonts.docs.find((document) => (
        document.id !== id
        && String(document.data().displayName || '').toLowerCase().replace(/[^a-z0-9]+/g, '') === normalizedName
      ));
      if (duplicate) return response.status(409).json({ error: `${displayName} already exists in the collection.` });

      const current = snapshot.data();
      const submittedFiles = Array.isArray(request.body.existingFiles) ? request.body.existingFiles : null;
      const files = [];
      const pathsToDelete = [];
      if (submittedFiles) {
        for (const submitted of submittedFiles) {
          if (submitted.remove) {
            if (submitted.path) pathsToDelete.push(submitted.path);
            continue;
          }
          files.push({
            fileName: submitted.originalFileName || submitted.fileName,
            style: String(submitted.style || 'Regular'),
            format: String(submitted.format || submitted.fileName?.split('.').pop()?.toUpperCase() || 'TTF'),
            path: submitted.path,
          });
        }
        if (!files.length) return response.status(400).json({ error: 'A font family must keep at least one file.' });
      } else {
        files.push(...(current.files || []));
      }
      const originalName = safeFileName(String(request.body.fileName || ''));
      const fontData = String(request.body.data || '');
      if (originalName) {
        if (!/\.(ttf|otf)$/i.test(originalName)) return response.status(400).json({ error: 'Only TTF and OTF files are supported.' });
        const bytes = Buffer.from(fontData, 'base64');
        if (!bytes.length || bytes.length > 10 * 1024 * 1024) return response.status(400).json({ error: 'The font must be smaller than 10 MB.' });
        if (files.some((file) => fingerprintFontFile(file.fileName) === fingerprintFontFile(originalName))) {
          return response.status(409).json({ error: 'That font file already exists in this family.' });
        }
        const fontPath = `fonts/${id}/${Date.now()}-${originalName}`;
        await firebaseAdminBucket.file(fontPath).save(bytes, {
          contentType: originalName.toLowerCase().endsWith('.otf') ? 'font/otf' : 'font/ttf',
          resumable: false,
          metadata: { cacheControl: 'public,max-age=31536000,immutable' },
        });
        files.push({
          fileName: originalName,
          style: String(request.body.style || 'Regular'),
          format: String(request.body.format || originalName.split('.').pop().toUpperCase()),
          path: fontPath,
        });
      }

      let image = current.image || {};
      const externalImageUrl = String(request.body.externalImageUrl || '');
      const imageName = safeFileName(String(request.body.imageName || ''));
      const imageData = Buffer.from(String(request.body.imageData || ''), 'base64');
      if (externalImageUrl) {
        const parsed = new URL(externalImageUrl);
        if (parsed.protocol !== 'https:' || !parsed.hostname.endsWith('.unsplash.com')) return response.status(400).json({ error: 'The external image must be hosted by Unsplash.' });
        if (image.path) await firebaseAdminBucket.file(image.path).delete({ ignoreNotFound: true });
        image = { path: '', url: externalImageUrl, source: 'unsplash', credit: request.body.imageCredit || null };
      } else if (imageName && imageData.length) {
        if (!/\.(jpg|jpeg|png|webp)$/i.test(imageName) || imageData.length > 8 * 1024 * 1024) {
          return response.status(400).json({ error: 'The replacement image must be smaller than 8 MB.' });
        }
        const imageExtension = imageName.split('.').pop().toLowerCase();
        const imagePath = `font-images/${id}-${Date.now()}.${imageExtension}`;
        await firebaseAdminBucket.file(imagePath).save(imageData, {
          contentType: imageExtension === 'png' ? 'image/png' : imageExtension === 'webp' ? 'image/webp' : 'image/jpeg',
          resumable: false,
          metadata: { cacheControl: 'public,max-age=31536000,immutable' },
        });
        if (image.path) await firebaseAdminBucket.file(image.path).delete({ ignoreNotFound: true });
        image = { path: imagePath, url: '', source: 'upload', credit: null };
      }

      await reference.set({
        displayName,
        classification,
        files,
        image,
        updatedAt: new Date(),
        updatedBy: user.uid,
      }, { merge: true });
      await Promise.all(pathsToDelete.map((path) => firebaseAdminBucket.file(path).delete({ ignoreNotFound: true })));
      return response.status(200).json({
        ok: true,
        font: {
          id,
          displayName,
          classification,
          files,
          previewUrl: files[0]?.path ? `/api/admin/font-file?path=${encodeURIComponent(files[0].path)}` : '',
          imageUrl: image.url || (image.path ? `/api/admin/font-file?path=${encodeURIComponent(image.path)}` : ''),
          imageCredit: image.credit || null,
          source: 'firebase',
        },
      });
    }

    if (action === 'upload') {
      const originalName = safeFileName(String(request.body.fileName || ''));
      if (!/\.(ttf|otf)$/i.test(originalName)) return response.status(400).json({ error: 'Only TTF and OTF files are supported.' });
      const bytes = Buffer.from(String(request.body.data || ''), 'base64');
      if (!bytes.length || bytes.length > 10 * 1024 * 1024) return response.status(400).json({ error: 'The font must be smaller than 10 MB.' });
      const imageName = safeFileName(String(request.body.imageName || ''));
      const imageBytes = Buffer.from(String(request.body.imageData || ''), 'base64');
      const externalImageUrl = String(request.body.externalImageUrl || '');
      const familyName = String(request.body.familyName || '').trim() || inferFamilyName(originalName);
      const id = familyName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const reference = firebaseAdminDb.collection('fonts').doc(id);
      const snapshot = await reference.get();
      if (snapshot.exists && (snapshot.data().files || []).some((file) => fingerprintFontFile(file.fileName) === fingerprintFontFile(originalName))) {
        return response.status(409).json({ error: `${originalName} already exists in ${snapshot.data().displayName || familyName}.` });
      }
      const catalog = await firebaseAdminDb.collection('fonts').get();
      const duplicateAnywhere = catalog.docs.find((document) => (
        (document.data().files || []).some((file) => fingerprintFontFile(file.fileName) === fingerprintFontFile(originalName))
      ));
      if (duplicateAnywhere) {
        return response.status(409).json({ error: `${originalName} already exists in ${duplicateAnywhere.data().displayName || 'another family'}.` });
      }
      const hasReplacementImage = Boolean(externalImageUrl || imageName || imageBytes.length);
      if ((hasReplacementImage && !externalImageUrl && (!/\.(jpg|jpeg|png|webp)$/i.test(imageName) || !imageBytes.length || imageBytes.length > 8 * 1024 * 1024))
        || (!snapshot.exists && !hasReplacementImage)) {
        return response.status(400).json({ error: 'A showcase JPG, PNG, or WebP image smaller than 8 MB is required.' });
      }
      if (externalImageUrl && (new URL(externalImageUrl).protocol !== 'https:' || !new URL(externalImageUrl).hostname.endsWith('.unsplash.com'))) {
        return response.status(400).json({ error: 'The external image must be hosted by Unsplash.' });
      }
      const classification = String(request.body.classification || 'Display');
      const style = String(request.body.style || 'Regular');
      const path = `fonts/${Date.now()}-${originalName}`;
      const imageExtension = imageName.split('.').pop().toLowerCase();
      const imagePath = `font-images/${id}-${Date.now()}.${imageExtension || 'jpg'}`;

      await firebaseAdminBucket.file(path).save(bytes, {
        contentType: originalName.toLowerCase().endsWith('.otf') ? 'font/otf' : 'font/ttf',
        resumable: false,
        metadata: { cacheControl: 'public,max-age=31536000,immutable' },
      });
      if (!externalImageUrl && imageName && imageBytes.length) {
        await firebaseAdminBucket.file(imagePath).save(imageBytes, {
          contentType: imageExtension === 'png' ? 'image/png' : imageExtension === 'webp' ? 'image/webp' : 'image/jpeg',
          resumable: false,
          metadata: { cacheControl: 'public,max-age=31536000,immutable' },
        });
      }

      const files = snapshot.exists ? snapshot.data().files || [] : [];
      files.push({ fileName: originalName, style, format: String(request.body.format || originalName.split('.').pop().toUpperCase()), path });
      await reference.set({
        displayName: familyName,
        classification,
        files,
        order: snapshot.exists ? snapshot.data().order ?? 0 : -Date.now(),
        ...(snapshot.exists && !imageName && !externalImageUrl ? {} : { image: {
          path: externalImageUrl ? '' : imagePath,
          url: externalImageUrl || '',
          source: externalImageUrl ? 'unsplash' : 'upload',
          credit: request.body.imageCredit || null,
        } }),
        source: 'firebase',
        updatedAt: new Date(),
        updatedBy: user.uid,
        createdAt: snapshot.exists ? snapshot.data().createdAt || new Date() : new Date(),
      }, { merge: true });
      const saved = (await reference.get()).data();

      return response.status(201).json({
        ok: true,
        font: {
          id,
          displayName: saved.displayName || familyName,
          classification: saved.classification || classification,
          files: saved.files || [{ fileName: originalName, style, path }],
          file: { fileName: originalName, style, format: String(request.body.format || originalName.split('.').pop().toUpperCase()), path },
          previewUrl: `/api/admin/font-file?path=${encodeURIComponent(path)}`,
          imageUrl: saved.image?.url || (saved.image?.path ? `/api/admin/font-file?path=${encodeURIComponent(saved.image.path)}` : ''),
          imageCredit: saved.image?.credit || null,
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
