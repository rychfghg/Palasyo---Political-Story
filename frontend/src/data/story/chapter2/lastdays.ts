import type { Choice, StoryEvent } from '@/features/narrative/types/event';

/** The last things a President may do. There is time for only three of these five. */
const LAST_ACTS: { flag: string; choice: Omit<Choice, 'id' | 'when'> }[] = [
  {
    flag: 'act_finish',
    choice: {
      label: 'Finish the half-built hospitals', description: 'Pay the contractors and open the doors before you go.',
      outcome: 'Crews work through the night. Eleven provincial hospitals open with the paint still wet. In one of them, a nurse asks if the lights will stay on after June.',
      headline: 'ELEVEN HOSPITALS OPEN IN PRESIDENT’S FINAL DAYS',
      effects: { spend: 25, spendLabel: 'Finishing provincial hospitals', stats: { approval: 3 }, need: { hospitals: 5 }, flags: { act_finish: true } },
    },
  },
  {
    flag: 'act_free',
    choice: {
      label: 'Free the forgotten prisoners', description: 'Old and sick inmates, jailed for years over small crimes.',
      outcome: 'You sign 214 pardons, one by one, reading every name. An old man convicted of stealing rice walks out holding a plastic bag with everything he owns.',
      headline: '214 ELDERLY AND SICK PRISONERS PARDONED',
      effects: { stats: { church: 6, approval: 1, crime: 1 }, flags: { act_free: true } },
    },
  },
  {
    flag: 'act_career',
    choice: {
      label: 'Leave the empty posts to career officials', description: 'No more favors. Let the people who know the work run it.',
      outcome: 'Career officials take charge of 60 empty posts until the next President decides. Three allies who were promised those posts stop answering your calls.',
      effects: { stats: { corruption: -4, cohesion: -5, media: -2 }, flags: { act_career: true } },
    },
  },
  {
    flag: 'act_files',
    choice: {
      label: 'Open the books', description: 'Write an honest report for the next President, mistakes included.',
      outcome: 'Your staff fills nine boxes: debts, unfinished contracts, warnings that were ignored. Some pages have your own signature on them.',
      effects: { stats: { ombudsman: -3, cabinetCohesion: -4, investor: 3 }, flags: { act_files: true } },
    },
  },
  {
    flag: 'act_peace',
    choice: {
      label: 'Visit {rival}', description: 'Six years of insults is long enough.',
      outcome: 'You arrive without cameras. {rival} pours the coffee. You agree on almost nothing, but you leave through the front door, and you shake hands on the steps.',
      effects: { stats: { protest: -5, media: -4, cohesion: -2 }, flags: { act_peace: true } },
    },
  },
];

/** Each last act has its own event. Acts already done are no longer offered. */
export const LAST_ACT_EVENTS = [
  { id: 'hd_act_1', month: 68 },
  { id: 'hd_act_2', month: 69 },
  { id: 'hd_act_3', month: 70 },
];

const lastAct = (n: 1 | 2 | 3, title: string, location: string, body: string[]): StoryEvent => ({
  id: `hd_act_${n}`,
  // The first act follows the opening scene; the others come month by month.
  ...(n === 1 ? {} : { month: LAST_ACT_EVENTS[n - 1].month }),
  priority: 8,
  category: 'chapter',
  title,
  location,
  body,
  choices: LAST_ACTS.map((a) => ({ ...a.choice, id: `hd_${n}_${a.flag}`, when: [{ none: [{ flag: a.flag }] }] })),
});

const start = { schedule: [{ event: 'hd_act_1', inMonths: 0 }] };

/** The last hundred days: power slips away, time runs out, and the keys change hands. */
export const LAST_DAYS_2: StoryEvent[] = [
  {
    id: 'hd_start', month: 68, priority: 9, category: 'chapter', title: 'Ang Huling Sandaang Araw', location: 'Your study, Palasyo, March 22, 2033',
    body: [
      'One hundred days. Someone in the staff room has started crossing them off a calendar.',
      'The phones are quieter. Governors who once waited three hours to see you now send their regrets. Two of your undersecretaries have asked for letters of recommendation.',
      '{sec:executive} puts a list on your desk. “We cannot do everything, {sirmaam}. We have time for three things. Maybe.”',
    ],
    variants: [
      { when: [{ stat: 'approval', gte: 55 }], text: 'Outside the gate, people still wait to take a photo with you.' },
      { when: [{ stat: 'approval', lte: 35 }], text: 'Outside the gate, someone has hung a countdown of their own.' },
    ],
    choices: [
      { id: 'hd_work', label: '“We work until the last hour.”', description: 'No goodbyes yet.', outcome: 'The lights in the Palasyo stay on past midnight. Some of the staff are inspired. Some are updating their résumés.', effects: { ...start, stats: { approval: 1, cabinetCohesion: -2 } } },
      { id: 'hd_thank', label: '“First, we thank the people who stayed.”', description: 'The cooks, the guards, the typists.', outcome: 'You shake 600 hands in one afternoon. A gardener who has served five Presidents tells you that you are the first to ask his name.', effects: { ...start, stats: { cabinetCohesion: 5, family: 2 } } },
      { id: 'hd_calls', label: '“Get those governors on the phone.”', description: 'You are still the President.', outcome: 'They answer, eventually. They are polite. They promise nothing.', effects: { ...start, stats: { capital: 4, cohesion: -2 } } },
    ],
  },
  lastAct(1, 'Ang Unang Huling Gawain', 'Your study, Palasyo', [
    'The list has five lines. There is time for three.',
    'Whatever you leave out will belong to someone else, or to no one.',
  ]),
  lastAct(2, 'Ang Ikalawang Huling Gawain', 'Your study, Palasyo', [
    'Half of the staff rooms are already empty. The list is shorter now.',
    'There is time for this one, and one more after it.',
  ]),
  lastAct(3, 'Ang Huling Gawain', 'Your study, Palasyo', [
    'Boxes line the hallway. Your portrait has already been measured for its frame.',
    'This is the last thing you will do as President. The rest of the list stays undone.',
  ]),
  {
    id: 'hd_handover', month: 71, priority: 11, category: 'chapter', title: 'Ang Paglilipat', location: 'Palasyo, the week before June 30, 2033',
    speaker: '{nextPresident}',
    when: [{ none: [{ resolved: 'the_reckoning' }] }],
    body: [
      '{nextPresident} sits in the visitor’s chair, looking at the one you are in.',
      '“So,” they say. “What should I know?”',
    ],
    variants: [
      { when: [{ flag: 'successor_won' }], text: 'You chose this person. In the campaign they said your name in every speech. Today they have not said it once.' },
      { when: [{ flag: 'successor_won', is: false }], text: 'All through the campaign, this person called you the worst thing to happen to the Republic. Now they need your help, and both of you know it.' },
      { when: [{ flag: 'act_peace' }, { flag: 'successor_won', is: false }, { flag: 'opposition_candidate', is: '{rival}' }], text: 'You have already shared one honest cup of coffee. This is the second.' },
      { when: [{ flag: 'act_peace' }, { none: [{ flag: 'successor_won', is: false }, { flag: 'opposition_candidate', is: '{rival}' }] }], text: 'Word of your visit to {rival} has reached them. They seem a little less sure of what to expect from you.' },
    ],
    choices: [
      { id: 'hh_books', label: 'Give them the nine boxes', description: 'Everything your staff wrote down.', when: [{ flag: 'act_files' }], outcome: 'They read for two hours without speaking. At the door they stop. “Nobody has ever done this,” they say. You are not sure if it is thanks.', headline: 'OUTGOING PRESIDENT HANDS OVER FULL RECORDS', effects: { stats: { ombudsman: -8, media: -5, approval: 2 }, flags: { handover: 'books' } } },
      { id: 'hh_honest', label: 'Tell them the truth', description: 'The debts, the threats, and your own mistakes.', outcome: 'You talk until the coffee is cold. You tell them which generals to trust, which bills will come due, and which decision still keeps you awake.', effects: { stats: { ombudsman: -4, media: -2 }, flags: { handover: 'honest' } } },
      { id: 'hh_polite', label: 'Keep it short and polite', description: 'Let them learn the way you did.', outcome: 'You show them the garden, the elevator that sticks, and the good chair. The whole visit takes 20 minutes.', effects: { flags: { handover: 'polite' } } },
      { id: 'hh_hide', label: '“Everything is in order.”', description: 'Say nothing about the problems.', outcome: 'They nod and write nothing down. That evening, two of your aides are seen carrying a shredder out of the building.', effects: { stats: { ombudsman: 8, corruption: 2 }, flags: { handover: 'hidden' } } },
    ],
  },
];
