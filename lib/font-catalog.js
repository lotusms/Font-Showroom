import { firebaseAdminDb } from './firebase-admin.js';

function styleRank(style) {
  const value = style.toLowerCase();
  const group = /small caps/.test(value) ? 1000
    : /semi condensed/.test(value) ? 2000
      : /condensed/.test(value) ? 3000
        : /wide|display|decorative/.test(value) ? 4000
          : 0;
  const weight = /hairline|thin/.test(value) ? 100
    : /extra light|ultra light/.test(value) ? 200
      : /\blight\b/.test(value) ? 300
        : /regular|roman|normal/.test(value) ? 400
          : /\bmedium\b/.test(value) ? 500
            : /semi bold/.test(value) ? 600
              : /\bbold\b/.test(value) && !/extra|ultra/.test(value) ? 700
                : /extra bold/.test(value) ? 800
                  : /ultra bold/.test(value) ? 850
                    : /black/.test(value) ? 900
                      : /heavy/.test(value) ? 950
                    : 450;
  return group + weight + (/\bitalic\b/.test(value) ? 1 : 0);
}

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
      })).sort((a, b) => styleRank(a.style) - styleRank(b.style) || a.style.localeCompare(b.style));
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
