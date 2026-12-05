import { meanColour } from './photo-tone';

describe('the overall colour of a cloth photo', () => {
  it('is the mean of its pixels', () => {
    expect(meanColour([100, 60, 20, 255, 60, 40, 20, 255])).toBe('#503214');
  });

  it('leaves see-through pixels out', () => {
    expect(meanColour([255, 255, 255, 0, 10, 20, 30, 255])).toBe('#0a141e');
  });

  it('is unknown for a photo with nothing in it', () => {
    expect(meanColour([0, 0, 0, 0])).toBeUndefined();
    expect(meanColour([])).toBeUndefined();
  });
});
