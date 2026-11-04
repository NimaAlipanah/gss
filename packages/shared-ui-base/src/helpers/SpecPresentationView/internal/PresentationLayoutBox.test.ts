import { describe, expect, it } from 'vitest';
import { horizontalStackChildSx } from './PresentationLayoutBox';

describe('horizontalStackChildSx', () => {
  it('applies explicit percent width even when flex mode is grow', () => {
    const sx = horizontalStackChildSx({
      childCount: 2,
      childId: 'row_track_fill',
      childFlexById: { row_track_spacer: 'grow' },
      parentFlexWrap: 'nowrap',
      explicitWidth: '93%',
    });
    expect(sx.width).toBe('93%');
    expect(sx.flex).toBe('0 0 93%');
  });

  it('applies explicit percent width for single horizontal child', () => {
    const sx = horizontalStackChildSx({
      childCount: 1,
      childId: 'only_fill',
      childFlexById: {},
      parentFlexWrap: 'nowrap',
      explicitWidth: '40%',
    });
    expect(sx.width).toBe('40%');
    expect(sx.flex).toBe('0 0 40%');
  });
});
