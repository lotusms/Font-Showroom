import { firebaseAdminDb } from './firebase-admin.js';

export async function loadFontCatalog() {
  const snapshot = await firebaseAdminDb.collection('fonts').orderBy('order').get();
  return snapshot.docs
    .map((document) => {
      const data = document.data();
      const variants = (data.files || []).map((file) => ({
        file: file.fileName,
        style: file.style || 'Regular',
        extension: file.fileName.split('.').pop(),
        storagePath: file.path,
        id: `${document.id}-${file.fileName}`,
      }));
      return {
        id: document.id,
        file: variants[0]?.file || '',
        index: data.order || 0,
        imageIndex: data.imageOrder || data.order || 0,
        imagePath: data.image?.path || '',
        imageUrl: data.image?.url || '',
        imageCredit: data.image?.credit || null,
        name: data.displayName,
        extension: variants[0]?.extension || 'ttf',
        storagePath: variants[0]?.storagePath || '',
        variants,
        classification: data.classification || 'Display',
      };
    })
    .filter((font) => font.variants.length)
    .sort((a, b) => a.name.localeCompare(b.name));
}
