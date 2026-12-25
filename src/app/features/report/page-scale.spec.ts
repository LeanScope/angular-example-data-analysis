import { pageScale } from './report-view';

describe('pageScale', () => {
  it('keeps full size when the A4 page fits', () => {
    expect(pageScale(1400)).toBe(1);
  });

  it('shrinks the page to the width minus the gutters', () => {
    const scale = pageScale(600);
    expect(scale).toBeLessThan(1);
    expect(scale * ((297 / 25.4) * 96)).toBeCloseTo(600 - 32);
  });

  it('stays at 1 before the view has a width', () => {
    expect(pageScale(0)).toBe(1);
  });
});
