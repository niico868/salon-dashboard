import { countVisit, SHOW_FULL_VISITS } from '../hints';

jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(), setItem: jest.fn() }));

describe('page tips', () => {
  it('counts a new visit and shows the tip in full at first', () => {
    expect(countVisit(undefined, 1_000_000)).toEqual({ visits: 1, last: 1_000_000, folded: false });
  });
  it('does not count coming back within 20 minutes', () => {
    const first = countVisit(undefined, 0);
    expect(countVisit(first, 5 * 60_000).visits).toBe(1);
  });
  it(`folds the tip after ${SHOW_FULL_VISITS} visits`, () => {
    let s = countVisit(undefined, 0);
    for (let i = 1; i <= SHOW_FULL_VISITS; i++) s = countVisit(s, i * 3_600_000);
    expect(s.visits).toBe(SHOW_FULL_VISITS + 1);
    expect(s.folded).toBe(true);
  });
  it('keeps a tip folded once "Got it" was tapped', () => {
    expect(countVisit({ visits: 1, last: 0, folded: true }, 3_600_000).folded).toBe(true);
  });
});
