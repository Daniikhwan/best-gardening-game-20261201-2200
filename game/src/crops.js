// BLOOMVALE — the five crops. Each one is a real choice: a different
// schedule, a different price, and a season that rewards it.
export const CROPS = {
  carrot: {
    id: 'carrot',
    name: 'Wortel',
    days: 2,
    cost: 3,
    sell: 8,
    season: 'any',
    seasonName: 'Sepanjang tahun',
    leaf: '#3f9e4d',
    fruit: '#e8734a',
    startSeeds: 4,
    blurb: 'Cepat panen, murah.',
  },
  strawberry: {
    id: 'strawberry',
    name: 'Stroberi',
    days: 3,
    cost: 6,
    sell: 18,
    season: 'spring',
    seasonName: 'Musim Semi x2',
    leaf: '#2e7d32',
    fruit: '#e53935',
    startSeeds: 2,
    blurb: 'Manis di musim semi.',
  },
  tomato: {
    id: 'tomato',
    name: 'Tomat',
    days: 3,
    cost: 8,
    sell: 22,
    season: 'summer',
    seasonName: 'Musim Panas x2',
    leaf: '#388e3c',
    fruit: '#d32f2f',
    startSeeds: 2,
    blurb: 'Rajin berbuah di panas.',
  },
  pumpkin: {
    id: 'pumpkin',
    name: 'Labu',
    days: 4,
    cost: 12,
    sell: 35,
    season: 'autumn',
    seasonName: 'Musim Gugur x2',
    leaf: '#558b2f',
    fruit: '#ef6c00',
    startSeeds: 1,
    blurb: 'Lambat, tapi besar.',
  },
  cabbage: {
    id: 'cabbage',
    name: 'Kubis',
    days: 3,
    cost: 7,
    sell: 16,
    season: 'winter',
    seasonName: 'Tahan Musim Dingin',
    leaf: '#7cb342',
    fruit: '#c5e1a5',
    startSeeds: 2,
    blurb: 'Satu-satunya yang tumbuh di salju.',
  },
};

export const CROP_ORDER = ['carrot', 'strawberry', 'tomato', 'pumpkin', 'cabbage'];

/** Growth stages: 0 seed, 1 sprout, 2 growing, 3 mature (ready to harvest). */
export function stageOf(crop) {
  const days = CROPS[crop.type].days;
  if (crop.progress >= days) return 3;
  return Math.min(2, Math.floor((crop.progress / days) * 3));
}

/** A crop is hardy when its season is winter: it still grows in the cold. */
export function isHardy(cropDef) {
  return cropDef.season === 'winter';
}

/** Sell price of one harvested crop in the given season id. */
export function sellPrice(cropDef, seasonId) {
  return cropDef.season === seasonId ? cropDef.sell * 2 : cropDef.sell;
}
