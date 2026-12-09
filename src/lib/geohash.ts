import type { LatLngBounds } from 'leaflet';

// Matches Leaflet zoom levels to OpenSearch geohash grid precision.
export const geohashPrecision = (zoomLevel: number) => Math.min(7, Math.max(1, Math.floor(zoomLevel / 2)));

// The zoom at which the world's 256px base tile, doubling per level, spans the map's width.
export const worldFitZoom = (mapWidth: number) => Math.max(0, Math.log2(mapWidth / 256));

// Longitude to add to a point to move it to the world copy nearest the centre of the view.
export const worldCopyOffset = (viewCentreLng: number, lng: number) => 360 * Math.round((viewCentreLng - lng) / 360);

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
