import { describe, expect, it } from 'vitest';

import { worldCopyOffset } from '@/lib/geohash';

describe('worldCopyOffset', () => {
  it('leaves a point near the centre of the view alone', () => {
    expect(worldCopyOffset(150, 140)).toBe(0);
  });

  it('moves a point by whole turns to the copy nearest the centre of the view', () => {
    expect(worldCopyOffset(150, -100)).toBe(360);
    expect(worldCopyOffset(-170, 175)).toBe(-360);
    expect(worldCopyOffset(560, -100)).toBe(720);
  });
});
