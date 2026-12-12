// Which wiki pages and categories belong to each section.
//
// The wiki mixes badge pages with galleries, games and uniform pages in the
// same categories, so each group has an `include` pattern (and optionally an
// `exclude` pattern) that picks out the real badge pages by title.
// Advancement tracks are listed in the order a youth member works through them.

export const SECTIONS = {
  meerkat: {
    id: 'meerkat',
    name: 'Meerkats',
    member: 'Meerkat',
    ages: '5 to 7',
    ageFrom: 5,
    ageOut: 7, // Burrowing Up Badge page: go up to Cubs after the 7th birthday
    next: 'cub',
    color: '#e07b24',
    emoji: '🐾',
    advancement: [
      'Meerkat Membership',
      'Meerkat Bronze Star',
      'Meerkat Silver Star',
      'Meerkat Gold Star',
      'Burrowing Up Badge',
    ],
    groups: [
      { id: 'challenge', name: 'Challenge Badges', category: 'Meerkat Challenge Badges', include: /^Meerkat .+ Badge$/ },
      { id: 'interest', name: 'Interest Badges', category: 'Meerkat Interest Badges', include: /^Meerkat .+ Badge$/ },
      { id: 'special', name: 'Special Badges', category: 'Meerkat Special Badges', include: /Badge$/, exclude: /discontinued/i },
    ],
  },
  cub: {
    id: 'cub',
    name: 'Cubs',
    member: 'Cub',
    ages: '7 to 11',
    ageFrom: 7,
    ageOut: 11, // Cubs page: 7 to 11; Leaping Wolf page: done before the 11th birthday
    next: 'scout',
    color: '#d9a400',
    emoji: '🐺',
    advancement: [
      'Cub Membership',
      'Silver Wolf',
      'Gold Wolf',
      'Leaping Wolf',
      'Link Badge',
    ],
    groups: [
      {
        id: 'challenge', name: 'Challenges', category: 'Cub Programme',
        include: /^Cub (Aptitude|Awareness|Community|Outdoor) Challenge - |^Cub Promise and Law Challenge$/,
      },
      { id: 'interest', name: 'Interest Badges', category: 'Cub Interest Badges', include: /^Cub .+ Badge$/ },
    ],
  },
  scout: {
    id: 'scout',
    name: 'Scouts',
    member: 'Scout',
    ages: '11 to 18',
    ageFrom: 11,
    ageOut: 18, // Springbok page: everything done before the 18th birthday
    next: 'rover',
    color: '#2f7d4f',
    emoji: '⛺',
    advancement: [
      'Scout Troop Membership',
      'Traveller Advancement Level',
      'Discoverer Advancement Level',
      'First Class Advancement Level',
      'Springbok Scout Award',
    ],
    groups: [
      { id: 'scoutcraft', name: 'Scoutcraft Badges', category: 'Scoutcraft Badges', include: /Scoutcraft Badge$|^Food for Life - / },
      { id: 'interest', name: 'Interest Badges', category: 'Scout Interest Badges', include: /Scout Interest Badge$/ },
      { id: 'awards', name: 'Challenge Awards & Licences', category: 'Scout Challenge Awards & Licences', include: /./, exclude: /^(Cub|Meerkat) Instructor$/ },
    ],
  },
  rover: {
    id: 'rover',
    name: 'Rovers',
    member: 'Rover',
    ages: '18 and up',
    ageFrom: 18,
    // The wiki says Rovers join between 18 and 26 but gives no upper limit.
    // 30 is a placeholder: CONFIRM WITH SCOUTS SOUTH AFRICA.
    ageOut: 30,
    next: null,
    color: '#b23a3a',
    emoji: '🧭',
    advancement: [
      'Personal Bar',
      'Movement Bar',
      'Community Bar',
      'Leadership Bar',
      'BP Rover Award',
    ],
    groups: [
      { id: 'proficiency', name: 'Proficiency Awards', category: 'Rover Proficiency Awards', include: /Award$/, exclude: /^Rover (Challenge|Proficiency) Awards?$/ },
      { id: 'challenge', name: 'Challenge Awards', category: 'Rover Challenge Awards', include: /./, exclude: /uniform/i },
    ],
  },
};

export const SECTION_LIST = Object.values(SECTIONS);

// Age rules for individual advancement levels, from their wiki pages.
// `from`: earliest age to start, `by`: must be finished before this age.
export const LEVEL_AGES = {
  'Burrowing Up Badge': { from: 7 - 6 / 52, note: 'Start 6 weeks before your 7th birthday' },
  'Gold Wolf': { from: 9, note: 'Start after Silver Wolf, or at 9' },
  'Leaping Wolf': { from: 10, by: 11, note: 'From 10, finished before your 11th birthday' },
  'Link Badge': { from: 10.5, by: 11, note: 'From 10½, before you go up to Scouts' },
  'Springbok Scout Award': { by: 18, note: 'Everything done before your 18th birthday' },
};

/** Turn a wiki page title into a shorter display name inside its section. */
export function shortName(title, sectionId) {
  const s = SECTIONS[sectionId];
  let t = title;
  if (s) t = t.replace(new RegExp(`^${s.member} `), '');
  return t
    .replace(/ Scout Interest Badge$/, '')
    .replace(/ Scoutcraft Badge$/, '')
    .replace(/ Badge$/, '')
    .replace(/^(Aptitude|Awareness|Community|Outdoor) Challenge - /, '$1: ')
    .replace(/ Advancement Level$/, '');
}
