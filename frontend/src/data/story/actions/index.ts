import type { ActionGroup, StoryEvent } from '@/features/narrative/types/event';

/** The most actions a President can take in one month. */
export const ACTIONS_PER_MONTH = 2;

export const ACTION_GROUPS: { id: ActionGroup; label: string; icon: string }[] = [
  { id: 'powers', label: 'Kapangyarihan · Powers', icon: '⚖️' },
  { id: 'people', label: 'Mga Tao · People', icon: '🤝' },
  { id: 'public', label: 'Publiko · Public', icon: '📣' },
  { id: 'security', label: 'Seguridad · Security', icon: '🛡️' },
  { id: 'foreign', label: 'Ugnayang Panlabas · Foreign affairs', icon: '🌏' },
];

/**
 * Things the President may choose to do, from the actions menu on the desk.
 * Each is written like a story event, plus an `action` part with its price and its limits.
 * They never arrive by themselves, and most can be used again after a wait.
 */
export const PRESIDENTIAL_ACTIONS: (StoryEvent & { action: NonNullable<StoryEvent['action']> })[] = [
  {
    id: 'act_spending_review',
    action: {
      group: 'powers',
      summary: 'Send auditors through the departments to find money that is not being used well.',
      capital: 10,
      wait: 12,
      needs: [{ when: { cabinet: 'budget', filled: true }, why: 'You need a Budget Secretary to run the review.' }],
    },
    category: 'economy',
    title: 'A review of government spending',
    location: 'Palasyo ng Malaya',
    speaker: '{sec:budget}',
    body: ['{sec:budget} puts a thick folder on your desk. “Every department has something it does not need, {sirmaam}. The question is how hard you want me to look.”'],
    choices: [
      {
        id: 'gentle',
        label: 'Ask departments to offer savings',
        description: 'Polite and quiet. A little money comes back.',
        outcome: 'The departments hand over unused travel funds and three projects nobody remembers starting. It is not much, but nobody is angry.',
        headline: 'Palace collects unused department funds',
        effects: { income: 6, stats: { corruption: -1 } },
      },
      {
        id: 'hard',
        label: 'Freeze every contract not yet started',
        description: 'Much more money, but contractors and their friends in Congress will complain.',
        outcome: 'Offices go quiet as contracts stop. By Friday, a line of worried contractors and even more worried congressmen is waiting outside your door.',
        headline: 'President freezes new contracts, and lawmakers protest',
        effects: { income: 18, stats: { corruption: -2, cohesion: -5, cabinetCohesion: -3, unemployment: 0.1 } },
      },
    ],
  },
  {
    id: 'act_coalition_dinner',
    action: { group: 'people', summary: 'Invite lawmakers to the Palace, feed them well and listen to them.', capital: 6, wait: 4 },
    category: 'congress',
    title: 'Dinner for the coalition',
    location: 'Palace dining hall',
    speaker: 'Speaker {speaker}',
    body: ['Speaker {speaker} says that some members feel forgotten. “They do not need much, {sirmaam}. A good dinner, a photo and ten minutes of your time.”'],
    choices: [
      {
        id: 'simple',
        label: 'Serve a simple meal and listen',
        description: 'Tinola, rice and honest talk.',
        outcome: 'The members talk about roads, clinics and flooded schools until midnight. A few leave smiling. The rest at least leave full.',
        headline: 'Tinola diplomacy: President hears out lawmakers',
        effects: { spend: 0.1, stats: { cohesion: 4 } },
      },
      {
        id: 'promises',
        label: 'Promise projects for their districts',
        description: 'It works better, but it costs money and looks like old politics.',
        outcome: 'The mood warms with every bridge you promise. By dessert, the members are singing. The reporters outside are counting the bridges.',
        headline: 'Bridges for dessert: Palace dinner ends in project promises',
        effects: { spend: 8, stats: { cohesion: 8, corruption: 3, media: 2 } },
      },
    ],
  },
  {
    id: 'act_cabinet_change',
    action: { group: 'people', summary: 'Fire a secretary, ask for a resignation, or move someone to another post.', capital: 5, wait: 1, at: '/office/cabinet' },
    category: 'cabinet',
    title: 'A change in the Cabinet',
    location: 'Cabinet Room',
    body: ['You ask everyone to leave the room except {target}, your {targetRole}.'],
    choices: [
      // The two corruption charges look the same to the player. Which one it is depends on the person's record.
      {
        id: 'graft',
        label: 'Fire them for corruption',
        description: 'The public will cheer, if you can prove it.',
        when: [{ flag: 'target_to', not: true }, { flag: 'target_crooked' }],
        outcome: 'You put the bank records on the table. {target} reads two pages and stops. By noon the whole country has read the rest.',
        headline: 'Secretary fired as Palace shows proof of corruption',
        effects: { removeSecretary: 'graft', stats: { corruption: -3, approval: 1.5, cabinetCohesion: -2, media: -1 } },
      },
      {
        id: 'false_graft',
        label: 'Fire them for corruption',
        description: 'The public will cheer, if you can prove it.',
        when: [{ flag: 'target_to', not: true }, { flag: 'target_crooked', not: true }],
        outcome: '{target} opens every bank account to the reporters. There is nothing in them. By evening, the questions are about you.',
        headline: '“Where is the proof?” Fired secretary opens bank accounts to the press',
        effects: { removeSecretary: 'false_graft', stats: { corruption: 1, approval: -1.5, cabinetCohesion: -6, media: 4 } },
      },
      {
        id: 'results',
        label: 'Fire them for poor results',
        description: 'It looks strong. The others will wonder who is next.',
        when: [{ flag: 'target_to', not: true }],
        outcome: 'The announcement is three sentences long. {target} is out of the building before the cameras have been set up.',
        headline: 'President fires secretary: “The people deserve results”',
        effects: { removeSecretary: 'results', stats: { approval: 0.5, cabinetCohesion: -3, media: 1 } },
      },
      {
        id: 'resign',
        label: 'Ask them to resign quietly',
        description: 'Kinder, and safer. The press will call it weak.',
        when: [{ flag: 'target_to', not: true }],
        outcome: 'The letter says “health reasons”. You both sign it, and you walk {target} to the door yourself.',
        headline: 'Secretary resigns, citing health reasons',
        effects: { removeSecretary: 'resign', stats: { approval: -0.5, cabinetCohesion: -1 } },
      },
      {
        id: 'move',
        label: 'Move them to the new post',
        description: 'You keep the person, but nobody likes being moved.',
        when: [{ flag: 'target_to' }],
        outcome: '{target} asks if this is a promotion. You say that it is a new challenge. You both know what that means.',
        headline: 'Palace announces Cabinet reshuffle',
        effects: { moveSecretary: true, stats: { cabinetCohesion: -2 } },
      },
    ],
  },
  {
    id: 'act_open_palace',
    action: { group: 'public', summary: 'Open the Palace gates and meet the people who line up.', capital: 5, wait: 6 },
    category: 'society',
    title: 'Open the Palace gates',
    location: 'Palace grounds',
    body: ['Families have asked for years to see the Palace from the inside. Your staff can open the grounds for a day. They need to know what kind of day you want.'],
    choices: [
      {
        id: 'listen',
        label: 'Sit at a table and take complaints',
        description: 'Slow and tiring, but people will remember it.',
        outcome: 'You sit under the acacia tree for nine hours. A grandmother asks about her pension. A boy asks if you have a dog. Your staff fills four notebooks.',
        headline: 'Nine hours under the acacia tree',
        effects: { spend: 0.2, stats: { approval: 2, protest: -3 } },
      },
      {
        id: 'fiesta',
        label: 'Hold a fiesta with free food and music',
        description: 'A big, happy crowd. Some will ask who paid for it.',
        outcome: 'There is lechon, a brass band and a very long line for the balloon man. Most people love it. One columnist asks for the receipts.',
        headline: 'Fiesta sa Palasyo draws thousands, and one question about receipts',
        effects: { spend: 3, stats: { approval: 3, media: 3, protest: -1 } },
      },
    ],
  },
  {
    id: 'act_visit_troops',
    action: {
      group: 'security',
      summary: 'Spend a day with soldiers far from the capital.',
      capital: 5,
      wait: 6,
      needs: [{ when: { stat: 'military', gte: 15 }, why: 'The generals do not trust you enough to welcome a visit.' }],
    },
    category: 'crisis',
    title: 'Visit the troops',
    location: 'An army camp in Mindara',
    speaker: '{sec:defense}',
    body: ['The camp is two hours from the nearest paved road. The soldiers eat dried fish and call home once a week. {sec:defense} says no President has visited in eleven years.'],
    choices: [
      {
        id: 'meal',
        label: 'Eat with the soldiers',
        description: 'No speech, just breakfast.',
        outcome: 'You eat dried fish and garlic rice from a metal tray. A corporal shows you a picture of a daughter he has not met yet.',
        headline: 'Breakfast at the edge of the map',
        effects: { spend: 0.1, stats: { military: 4, approval: 0.5 } },
      },
      {
        id: 'allowance',
        label: 'Announce a bigger field allowance',
        description: 'The soldiers will cheer. Teachers and nurses will ask about theirs.',
        outcome: 'The cheer can be heard down the valley. By evening, the teachers’ union has sent a polite letter with a not very polite last line.',
        headline: 'Soldiers get bigger allowance; teachers ask, “And us?”',
        effects: { spend: 10, stats: { military: 9, protest: 2 } },
      },
    ],
  },
  {
    id: 'act_investor_forum',
    action: {
      group: 'foreign',
      summary: 'Bring foreign companies to Maynilad and make the case for Malaya.',
      capital: 8,
      wait: 9,
      needs: [{ when: { stat: 'protest', lte: 80 }, why: 'The streets are too angry. No company will send anyone.' }],
    },
    category: 'diplomacy',
    title: 'A forum for foreign investors',
    location: 'Maynilad',
    speaker: '{sec:trade}',
    body: ['Two hundred executives would come if you invite them yourself. {sec:trade} warns that they will all ask the same thing: “What will you give us?”'],
    choices: [
      {
        id: 'honest',
        label: 'Promise fair rules and nothing else',
        description: 'Fewer handshakes, but nobody can say you sold the country.',
        outcome: 'Some guests check their phones. Others stay until the end and ask serious questions about ports, power and courts.',
        headline: 'President to investors: “Fair rules, no favors”',
        effects: { spend: 1, stats: { investor: 4 } },
      },
      {
        id: 'sweeteners',
        label: 'Offer tax breaks to those who sign now',
        description: 'More deals today, less tax tomorrow.',
        outcome: 'Pens come out all over the ballroom. Local shop owners watch on television and wonder why nobody has ever offered them the same.',
        headline: 'Tax breaks win a room full of signatures',
        effects: { spend: 1, taxRate: -0.05, stats: { investor: 9, growth: 0.1, protest: 2 } },
      },
    ],
  },
];
