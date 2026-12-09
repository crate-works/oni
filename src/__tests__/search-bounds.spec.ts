import * as L from 'leaflet';
import { describe, expect, it } from 'vitest';

import { searchBounds } from '@/lib/geohash';

const view = (south: number, west: number, north: number, east: number) => L.latLngBounds([south, west], [north, east]);

describe('searchBounds', () => {
  it('searches the area in view', () => {
    expect(searchBounds(view(-45, 110, 10, 160))).toEqual({
      topRight: { lat: 10, lng: 160 },
      bottomLeft: { lat: -45, lng: 110 },
    });
  });

  it('keeps a view that crosses the antimeridian', () => {
    expect(searchBounds(view(-30, 150, 0, 200))).toEqual({
      topRight: { lat: 0, lng: -160 },
      bottomLeft: { lat: -30, lng: 150 },
    });
  });

  it('searches the whole world when the view is wider than it', () => {
    expect(searchBounds(view(-80, -300, 80, 300))).toEqual({
      topRight: { lat: 80, lng: 180 },
      bottomLeft: { lat: -80, lng: -180 },
    });
  });

  it('stops at the poles', () => {
    expect(searchBounds(view(-120, 0, 120, 10))).toEqual({
      topRight: { lat: 90, lng: 10 },
      bottomLeft: { lat: -90, lng: 0 },
    });
  });
});
