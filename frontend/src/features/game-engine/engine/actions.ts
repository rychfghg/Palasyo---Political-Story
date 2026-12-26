import { ACTIONS_PER_MONTH } from '@/data/story/actions';
import { EVENTS_BY_ID } from '@/data/story';
import { peso } from '@/features/economy/utils/finance';
import type { Choice, StoryEvent } from '@/features/narrative/types/event';
import type { CampaignState, EventReport } from '../types/campaign';
import { check, checkAll, resolveChoice } from './engine';

const waitKey = (id: string) => `act:${id}`;

/** How many more actions the President may take this month. */
export function actionsLeft(s: CampaignState): number {
  const used = s.flags.actions_month === s.month ? Number(s.flags.actions_used ?? 0) : 0;
  return Math.max(0, ACTIONS_PER_MONTH - used);
}

/** Every reason an action cannot be taken now, in plain words. An empty list means it can. */
export function actionLocks(s: CampaignState, e: StoryEvent): string[] {
  const a = e.action;
  if (!a || !s.economy || !s.government) return ['This is not available.'];
  if (s.month < 0) return ['You can act once your term begins.'];
  if (s.chapterComplete || s.flags.game_over) return ['This chapter is over.'];
  const out: string[] = [];
  const wait = (s.cooldowns?.[waitKey(e.id)] ?? -99) - s.month;
  if (wait > 0) out.push(`You did this recently. Wait ${wait} more month${wait === 1 ? '' : 's'}.`);
  if (actionsLeft(s) === 0) out.push(`You have already taken ${ACTIONS_PER_MONTH} actions this month.`);
  if (s.politics.capital < a.capital) out.push(`It needs ${a.capital} political capital. You have ${Math.floor(s.politics.capital)}.`);
  for (const n of a.needs ?? []) if (!check(s, n.when)) out.push(n.why);
  return out;
}

/** Why one way of doing an action is out of reach, or null. Actions are never paid for with borrowed money. */
export function choiceLock(s: CampaignState, c: Choice): string | null {
  const cost = c.effects.spend ?? 0;
  return cost > (s.economy?.treasury ?? 0) ? `It costs ${peso(cost)}. The Treasury has ${peso(s.economy?.treasury ?? 0)}.` : null;
}

/** Takes an action: charges it once, starts its wait, and returns the result. Returns null, and changes nothing, if it is locked. */
export function performAction(s: CampaignState, eventId: string, choiceId: string): EventReport | null {
  const e = EVENTS_BY_ID[eventId];
  const c = e?.choices.find((x) => x.id === choiceId);
  if (!e?.action || !c || s.lastReport || !checkAll(s, c.when) || actionLocks(s, e).length || choiceLock(s, c)) return null;
  if (e.action.at && !s.flags.target_post) return null;
  // A matter left open on the desk keeps what it already decided, such as a court ruling.
  const open = s.context;
  s.context = null;
  s.flags = { ...s.flags, actions_month: s.month, actions_used: ACTIONS_PER_MONTH - actionsLeft(s) + 1 };
  s.cooldowns = { ...(s.cooldowns ?? {}), [waitKey(e.id)]: s.month + e.action.wait };
  s.politics = { ...s.politics, capital: s.politics.capital - e.action.capital };
  const report = resolveChoice(s, eventId, choiceId);
  report?.notes.push(`You used ${e.action.capital} political capital.`);
  s.context = open;
  return report;
}
