import type { LatLngBounds } from 'leaflet';

// Matches Leaflet zoom levels to OpenSearch geohash grid precision.
export const geohashPrecision = (zoomLevel: number) => Math.min(7, Math.max(1, Math.floor(zoomLevel / 2)));

const clampLat = (lat: number) => Math.min(90, Math.max(-90, lat));

// Wrapping each corner of a view wider than the world would invert the box, so search the whole world instead.
export const searchBounds = (view: LatLngBounds) => {
  const wholeWorld = view.getEast() - view.getWest() >= 360;
  const ne = view.getNorthEast().wrap();
  const sw = view.getSouthWest().wrap();

  return {
    topRight: { lat: clampLat(ne.lat), lng: wholeWorld ? 180 : ne.lng },
    bottomLeft: { lat: clampLat(sw.lat), lng: wholeWorld ? -180 : sw.lng },
  };
};
