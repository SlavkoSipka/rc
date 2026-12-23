// Customer builds shown on /builds. To add one: put the photos in public/builds/<id>/
// as 1.webp, 2.webp… (about 1600px) plus 1-sm.webp, 2-sm.webp… (about 600px), then add
// an entry at the TOP of this list (newest first).

export interface CustomerBuild {
  id: string;
  car: string;
  title: string;
  builder?: string;
  country?: string;
  link?: { label: string; href: string };
  description: string;
  highlights: string[];
  photos: number; // how many photos are in public/builds/<id>/
  cover?: number; // which photo is the big one (default 1)
}

export const CUSTOMER_BUILDS: CustomerBuild[] = [
  {
    id: 'super-astute',
    car: 'Tamiya Super Astute',
    title: 'Super Astute – Reimagined',
    description:
      'A reimagined Tamiya Super Astute with only a sprinkle of Tamiya parts left on the build. Full carbon chassis, a very stealth-y transmission and precision machined aluminum parts by Custom RC Parts where it really matters.',
    highlights: ['Full carbon chassis', 'Stealth transmission', 'Machined aluminum parts by Custom RC Parts'],
    photos: 10
  },
  {
    id: 'dyna-storm-red',
    car: 'Tamiya Dyna Storm',
    title: 'R.E.D. – Rabbit Experimental Division',
    builder: 'RacerRabbits',
    country: 'Indonesia',
    link: { label: 'racerrabbits.id', href: 'https://racerrabbits.id' },
    description:
      'A classic Dyna Storm brought back as a showroom piece: a blue-to-pink faded body, bright yellow wheels and wing, and a chassis full of carbon and aluminium upgrades. Built to be looked at from every angle.',
    highlights: ['Carbon fibre chassis plates', 'Machined aluminium parts', 'Blue aluminium oil shocks', 'Custom painted body'],
    photos: 10,
    cover: 2
  }
];

export const buildPhoto = (build: CustomerBuild, n: number, small = false) =>
  `/builds/${build.id}/${n}${small ? '-sm' : ''}.webp`;
