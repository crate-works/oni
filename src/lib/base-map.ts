import * as L from 'leaflet';

import { ui } from '@/configuration';

export const OSM_ATTRIBUTION = 'Map data &copy; <a href="http://openstreetmap.org">OpenStreetMap</a> contributors';

export const addOsmTiles = (map: L.Map) =>
  L.tileLayer('//{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: OSM_ATTRIBUTION }).addTo(map);

export const configuredBounds = () => {
  const { topRight, bottomLeft } = ui.mapConfig.boundingBox;

  return L.latLngBounds(L.latLng(bottomLeft), L.latLng(topRight));
};
