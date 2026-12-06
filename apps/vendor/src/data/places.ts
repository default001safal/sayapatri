/** Wedding cities with their Nepali names. */
export const CITIES: [string, string][] = [
  ['Kathmandu', 'काठमाडौं'],
  ['Lalitpur', 'ललितपुर'],
  ['Bhaktapur', 'भक्तपुर'],
  ['Pokhara', 'पोखरा'],
  ['Chitwan', 'चितवन'],
  ['Butwal', 'बुटवल'],
  ['Biratnagar', 'विराटनगर'],
  ['Birgunj', 'बीरगञ्ज'],
  ['Dharan', 'धरान'],
  ['Janakpur', 'जनकपुर'],
  ['Nepalgunj', 'नेपालगञ्ज'],
  ['Hetauda', 'हेटौंडा'],
  ['Dhangadhi', 'धनगढी'],
];

/** Where couples planning from abroad most often live. */
export const COUNTRIES = ['United States', 'United Kingdom', 'Australia', 'Canada', 'Japan', 'Qatar', 'UAE', 'South Korea'];

/** SAMPLE ONLY — today's weather in each wedding city, in °C. Replace with a weather API. */
export const WEATHER: Record<string, number> = {
  Kathmandu: 22,
  Lalitpur: 22,
  Bhaktapur: 21,
  Pokhara: 24,
  Chitwan: 29,
  Butwal: 28,
  Biratnagar: 27,
  Birgunj: 29,
  Dharan: 25,
  Janakpur: 28,
  Nepalgunj: 29,
  Hetauda: 26,
  Dhangadhi: 30,
};

export const cityNe = (city: string) => CITIES.find(([en]) => en === city)?.[1] ?? city;

/** Phone country codes offered when saving the plan. */
export const DIAL_CODES = [
  { id: 'US', code: '+1', name: 'United States' },
  { id: 'NP', code: '+977', name: 'Nepal' },
  { id: 'GB', code: '+44', name: 'United Kingdom' },
  { id: 'AU', code: '+61', name: 'Australia' },
];
