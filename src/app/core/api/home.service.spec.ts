import { cleanSections } from './home.service';

const ID = '0195c1de-7a10-7c3e-9d2a-1b2c3d4e5f60';

describe('home page sections from the shop', () => {
  it('keeps a well-formed section', () => {
    const [s] = cleanSections([{ id: ID, layout: 'HERO', title: ' Made for one. ', primaryLabel: 'Design a suit', primaryLink: '/design/suit',
      imageUrl: `/api/v1/public/media/${ID}`, imageWidth: 2000, imageHeight: 1125, textColour: 'LIGHT' }]);
    expect(s).toMatchObject({ layout: 'HERO', title: 'Made for one.', primaryLink: '/design/suit', primaryLabel: 'Design a suit',
      imageUrl: `/api/v1/public/media/${ID}`, textColour: 'LIGHT', imageWidth: 2000 });
  });

  it('drops sections with no title or an unknown layout', () => {
    expect(cleanSections([{ layout: 'HERO', title: '  ' }, { layout: 'POPUP', title: 'Hello' }, null, 'x'])).toEqual([]);
    expect(cleanSections('nonsense')).toEqual([]);
  });

  it('never lets a button leave the site or a picture come from elsewhere', () => {
    const [s] = cleanSections([{ layout: 'TILE', title: 'Suits', primaryLabel: 'Go', primaryLink: 'https://example.com',
      secondaryLabel: 'More', secondaryLink: '//example.com', imageUrl: 'https://example.com/a.jpg' }]);
    expect(s.primaryLink).toBeNull();
    expect(s.primaryLabel).toBeNull();
    expect(s.secondaryLink).toBeNull();
    expect(s.imageUrl).toBeNull();
  });
});
