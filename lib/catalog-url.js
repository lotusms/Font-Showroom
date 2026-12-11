export function catalogAssetUrl(storagePath) {
  return `/api/catalog/asset?path=${encodeURIComponent(storagePath)}`;
}
