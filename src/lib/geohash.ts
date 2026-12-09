// Matches Leaflet zoom levels to OpenSearch geohash grid precision.
export const geohashPrecision = (zoomLevel: number) => Math.min(7, Math.max(1, Math.floor(zoomLevel / 2)));
