import { describe, expect, it } from 'vitest';

import { worldFitZoom } from '@/lib/geohash';

describe('worldFitZoom', () => {
  it('fits the width of the world to the map', () => {
    expect(worldFitZoom(1024)).toBe(2);
    expect(worldFitZoom(1700)).toBeCloseTo(2.73, 2);
  });

  it('never goes below the smallest zoom', () => {
    expect(worldFitZoom(0)).toBe(0);
  });
});
