// Static design/preset data for DailyTrack v3.

export const APP_VERSION = '3.1.0';

export const COLORS = [
  { id: 'ember', name: 'Ember', value: '#E06A1F' },
  { id: 'honey', name: 'Honey', value: '#C7941A' },
  { id: 'leaf', name: 'Leaf', value: '#358A66' },
  { id: 'ocean', name: 'Ocean', value: '#2B86A3' },
  { id: 'sky', name: 'Sky', value: '#4A76CC' },
  { id: 'violet', name: 'Violet', value: '#7A61C9' },
  { id: 'berry', name: 'Berry', value: '#B55287' },
  { id: 'coral', name: 'Coral', value: '#C9524F' },
  { id: 'moss', name: 'Moss', value: '#748B39' },
  { id: 'cedar', name: 'Cedar', value: '#8B6A4E' },
];

export const DEFAULT_COLOR = '#E06A1F';
export const DEFAULT_ICON = 'target';

export const ICON_CHOICES = [
  { id: 'book', label: 'Read' },
  { id: 'drop', label: 'Water' },
  { id: 'walk', label: 'Walk' },
  { id: 'stretch', label: 'Stretch' },
  { id: 'meditate', label: 'Meditate' },
  { id: 'leaf', label: 'Nature' },
  { id: 'dumbbell', label: 'Fitness' },
  { id: 'moon', label: 'Sleep' },
  { id: 'sun', label: 'Morning' },
  { id: 'coffee', label: 'Drink' },
  { id: 'pen', label: 'Write' },
  { id: 'heart', label: 'Care' },
  { id: 'apple', label: 'Food' },
  { id: 'music', label: 'Music' },
  { id: 'code', label: 'Code' },
  { id: 'target', label: 'Goal' },
];

export const ICON_IDS = ICON_CHOICES.map((i) => i.id);

export const TIME_GROUPS = [
  { id: 'morning', label: 'Morning', icon: 'sunrise', order: 0 },
  { id: 'afternoon', label: 'Afternoon', icon: 'sun', order: 1 },
  { id: 'evening', label: 'Evening', icon: 'moon', order: 2 },
  { id: 'anytime', label: 'Anytime', icon: 'clock', order: 3 },
];

export const TIME_GROUP_IDS = TIME_GROUPS.map((g) => g.id);

export function timeGroup(id) {
  return TIME_GROUPS.find((g) => g.id === id) || TIME_GROUPS[3];
}

export const STARTER_TEMPLATES = [
  {
    id: 'read',
    name: 'Read 10 pages',
    icon: 'book',
    color: '#C7941A',
    type: 'check',
    target: 1,
    unit: '',
    minimum: 1,
    timeOfDay: 'evening',
    schedule: { type: 'daily', weekdays: [1, 2, 3, 4, 5], timesPerWeek: 3, intervalDays: 2 },
    blurb: 'A few pages, any book.',
  },
  {
    id: 'water',
    name: 'Drink water',
    icon: 'drop',
    color: '#2B86A3',
    type: 'count',
    target: 8,
    unit: 'glasses',
    minimum: 4,
    timeOfDay: 'anytime',
    schedule: { type: 'daily', weekdays: [1, 2, 3, 4, 5], timesPerWeek: 3, intervalDays: 2 },
    blurb: '8 glasses · minimum 4 still counts.',
  },
  {
    id: 'walk',
    name: 'Walk 20 min',
    icon: 'walk',
    color: '#358A66',
    type: 'duration',
    target: 20,
    unit: 'min',
    minimum: 5,
    timeOfDay: 'morning',
    schedule: { type: 'weekdays', weekdays: [1, 2, 3, 4, 5], timesPerWeek: 3, intervalDays: 2 },
    blurb: 'Weekdays · a 5-minute stroll counts.',
  },
  {
    id: 'stretch',
    name: 'Stretch 5 min',
    icon: 'stretch',
    color: '#B55287',
    type: 'duration',
    target: 5,
    unit: 'min',
    minimum: 2,
    timeOfDay: 'anytime',
    schedule: { type: 'daily', weekdays: [1, 2, 3, 4, 5], timesPerWeek: 3, intervalDays: 2 },
    blurb: 'Tiny and doable most days.',
  },
  {
    id: 'meditate',
    name: 'Meditate 5 min',
    icon: 'meditate',
    color: '#7A61C9',
    type: 'duration',
    target: 5,
    unit: 'min',
    minimum: 2,
    timeOfDay: 'evening',
    schedule: { type: 'daily', weekdays: [1, 2, 3, 4, 5], timesPerWeek: 3, intervalDays: 2 },
    blurb: 'A short wind-down before bed.',
  },
  {
    id: 'sleep',
    name: 'Sleep by 11',
    icon: 'moon',
    color: '#4A76CC',
    type: 'check',
    target: 1,
    unit: '',
    minimum: 1,
    timeOfDay: 'evening',
    schedule: { type: 'daily', weekdays: [1, 2, 3, 4, 5], timesPerWeek: 3, intervalDays: 2 },
    blurb: 'Lights out before 11.',
  },
  {
    id: 'journal',
    name: 'Journal one line',
    icon: 'pen',
    color: '#C9524F',
    type: 'check',
    target: 1,
    unit: '',
    minimum: 1,
    timeOfDay: 'evening',
    schedule: { type: 'daily', weekdays: [1, 2, 3, 4, 5], timesPerWeek: 3, intervalDays: 2 },
    blurb: 'One sentence is a complete entry.',
  },
  {
    id: 'nosugar',
    name: 'No added sugar',
    icon: 'leaf',
    color: '#748B39',
    type: 'check',
    target: 1,
    unit: '',
    minimum: 1,
    timeOfDay: 'anytime',
    schedule: { type: 'weekdays', weekdays: [1, 2, 3, 4, 5], timesPerWeek: 3, intervalDays: 2 },
    blurb: 'Weekdays only, weekends are yours.',
  },
];

export function getTemplate(id) {
  return STARTER_TEMPLATES.find((t) => t.id === id) || null;
}

export function guessIconForName(name = '') {
  const n = String(name).toLowerCase();
  const rules = [
    [/read|book|study|learn/, 'book'],
    [/water|drink|hydrat/, 'drop'],
    [/walk|run|step|cardio/, 'walk'],
    [/stretch|yoga|mobility/, 'stretch'],
    [/meditat|breath|mind/, 'meditate'],
    [/sleep|bed|night/, 'moon'],
    [/journal|write|gratitude|note/, 'pen'],
    [/sugar|eat|food|diet|fruit|veg/, 'apple'],
    [/gym|lift|workout|exercise|push/, 'dumbbell'],
    [/coffee|tea|drink/, 'coffee'],
    [/code|build|ship|practice/, 'code'],
    [/music|piano|guitar|sing/, 'music'],
    [/heart|care|skin|med/, 'heart'],
  ];
  for (const [pattern, icon] of rules) if (pattern.test(n)) return icon;
  return DEFAULT_ICON;
}

export function colorValue(colorIdOrHex) {
  const byId = COLORS.find((c) => c.id === colorIdOrHex);
  if (byId) return byId.value;
  return /^#[0-9a-fA-F]{6}$/.test(String(colorIdOrHex)) ? colorIdOrHex : DEFAULT_COLOR;
}

export const SCHEDULE_CHOICES = [
  { id: 'daily', label: 'Every day', hint: 'A daily rhythm.' },
  { id: 'weekdays', label: 'Specific days', hint: 'Pick the weekdays that fit.' },
  { id: 'timesPerWeek', label: 'Per week', hint: 'Flexible, any days you like.' },
  { id: 'interval', label: 'Every N days', hint: 'A repeating interval.' },
];

export const TYPE_CHOICES = [
  { id: 'check', label: 'Yes / no', hint: 'Simply done or not.' },
  { id: 'count', label: 'Count', hint: 'e.g. 8 glasses, 20 pages.' },
  { id: 'duration', label: 'Duration', hint: 'Minutes of an activity.' },
];
