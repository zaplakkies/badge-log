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
    ages: '18 to 30',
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
