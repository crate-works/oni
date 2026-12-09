import Geohash from 'latlon-geohash';
import * as L from 'leaflet';

import { LocationDivIcon, NumberedDivIcon } from '@/components/widgets/geo_types';
import './geohash-layer.css';

type GeohashData = { count: number; key: string; latlng: L.LatLng };

// Moves a point by whole turns of longitude so it lands in a view that has panned across the antimeridian.
// From: https://stackoverflow.com/a/78175342/1470833
const wrapIntoView = (visibleBounds: L.LatLngBounds, position: L.LatLng) => {
  const west = visibleBounds.getWest();
  const east = visibleBounds.getEast();

  let isVisible = visibleBounds.contains(position);
  if (isVisible) {
    return undefined;
  }

  const initialPos = L.latLng({ lat: position.lat, lng: position.lng });

  if (west < -180) {
    const d = (west - 180) / 360;
    position.lng += 360 * d;
    isVisible = visibleBounds.contains(position);

    if (d < -1 && !isVisible) {
      position = initialPos;
      position.lng += 360 * (d + 1);
    }
  } else if (east > 180) {
    const d = (east + 180) / 360;
    position.lng += 360 * d;
    isVisible = visibleBounds.contains(position);

    if (d > 1 && !isVisible) {
      position = initialPos;
      position.lng += 360 * (d - 1);
    }
  }

  return position;
};

const countColour = (count: number) => {
  if (count <= 1) {
    return '#ffea1f';
  }
  if (count <= 10) {
    return '#4470a2';
  }
  if (count <= 30) {
    return '#14a848';
  }

  return '#ff0000';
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
  const visibleBounds = map.getBounds();

  for (const [geohash, count] of buckets) {
    try {
      const decoded = Geohash.decode(geohash);
      const latlon = L.latLng(decoded.lat, decoded.lon);

      const newPosition = wrapIntoView(visibleBounds, latlon);
      if (newPosition) {
        latlon.lat = newPosition.lat;
        latlon.lng = newPosition.lng;
      }

      const bounds = Geohash.bounds(geohash);
      const newNEBounds = wrapIntoView(visibleBounds, L.latLng(bounds.ne.lat, bounds.ne.lon));
      const newSWBounds = wrapIntoView(visibleBounds, L.latLng(bounds.sw.lat, bounds.sw.lon));
      if (newNEBounds && newSWBounds) {
        bounds.ne.lat = newNEBounds.lat;
        bounds.ne.lon = newNEBounds.lng;
        bounds.sw.lat = newSWBounds.lat;
        bounds.sw.lon = newSWBounds.lng;
      }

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
          { interactive, color: countColour(count), weight: 1, opacity: 0.7 },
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
