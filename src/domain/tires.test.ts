import { describe, expect, it } from 'vitest';
import { getTireStatus, rotateTires } from './tires';

describe('tires domain', () => {
  const sample = { fl: 5.2, fr: 5.1, rl: 4.3, rr: 4.2 };

  it('rotates front-to-rear straight', () => {
    expect(rotateTires(sample, 'rotate_front_rear')).toEqual({
      fl: 4.3,
      fr: 4.2,
      rl: 5.2,
      rr: 5.1,
    });
  });

  it('rotates RWD cross (rear straight to front, front cross to rear)', () => {
    expect(rotateTires(sample, 'rotate_rwd_cross')).toEqual({
      fl: 4.3,
      fr: 4.2,
      rl: 5.1,
      rr: 5.2,
    });
  });

  it('rotates X cross diagonally', () => {
    expect(rotateTires(sample, 'rotate_x_cross')).toEqual({
      fl: 4.2,
      fr: 4.3,
      rl: 5.1,
      rr: 5.2,
    });
  });

  it('classifies tread depth thresholds', () => {
    expect(getTireStatus(4.5)).toBe('good');
    expect(getTireStatus(4.0)).toBe('good');
    expect(getTireStatus(3.9)).toBe('warning');
    expect(getTireStatus(2.5)).toBe('warning');
    expect(getTireStatus(2.4)).toBe('danger');
  });
});
