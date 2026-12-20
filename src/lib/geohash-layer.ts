import Geohash from 'latlon-geohash';
import * as L from 'leaflet';

import { LocationDivIcon, NumberedDivIcon } from '@/components/widgets/geo_types';
import { worldCopyOffset } from '@/lib/geohash';
import './geohash-layer.css';

type GeohashData = { count: number; key: string; latlng: L.LatLng };

const countColour = (count: number) => {
  if (count <= 1) {
    return { color: '#ffea1f', className: 'oni-map-cell-single' };
  }
  if (count <= 10) {
    return { color: '#4470a2', className: 'oni-map-cell-small' };
  }
  if (count <= 30) {
    return { color: '#14a848', className: 'oni-map-cell-medium' };
  }

  return { color: '#ff0000', className: 'oni-map-cell-large' };
};

// Replaces the layer's contents with a count marker and cell outline per geohash bucket.
// Each layer carries its bucket as options.customData.
export const drawGeohashGrid = (
  map: L.Map,
  layer: L.FeatureGroup,
  grid: Record<string, number> | null | undefined,
  { interactive = true } = {},
) => {
  const layerOptions = { interactive, keyboard: interactive };
  layer.clearLayers();
  const buckets = Object.entries(grid ?? {});
  if (buckets.length === 0) {
    return;
  }
  const viewCentreLng = map.getCenter().lng;

  for (const [geohash, count] of buckets) {
    try {
      const decoded = Geohash.decode(geohash);
      const offset = worldCopyOffset(viewCentreLng, decoded.lon);
      const latlon = L.latLng(decoded.lat, decoded.lon + offset);

      const bounds = Geohash.bounds(geohash);
      bounds.ne.lon += offset;
      bounds.sw.lon += offset;

      const customData: GeohashData = { count, key: geohash, latlng: latlon };

      let shape: L.Rectangle | L.Marker;
      if (count > 0) {
        const countMarker = L.marker(latlon, { ...layerOptions, icon: new NumberedDivIcon({ number: count }) });
        L.setOptions(countMarker, { customData });
        countMarker.addTo(layer);

        shape = L.rectangle(
          [
            [bounds.sw.lat, bounds.sw.lon],
            [bounds.ne.lat, bounds.ne.lon],
          ],
          { interactive, ...countColour(count), weight: 1, opacity: 0.7 },
        );
      } else {
        shape = L.marker(latlon, { ...layerOptions, icon: new LocationDivIcon() });
      }

      L.setOptions(shape, { customData });
      shape.addTo(layer);
    } catch (error) {
      console.log('ERROR GEOHASH BUCKET', error);
    }
  }
};
