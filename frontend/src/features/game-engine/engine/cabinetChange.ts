import { CABINET_POSTS, VP_NOMINEE_ID } from '@/data/government/cabinet';
import type { Effects } from '@/features/narrative/types/event';
import type { CampaignState, EventReport } from '../types/campaign';
import { seededRandom } from '../utils/random';
import { actionLocks, performAction } from './actions';
import { availableChoices, EVENTS_BY_ID, findNominee, fireCabinet, freshNames } from './engine';
import { DIRTY } from './society';

export const CABINET_CHANGE = 'act_cabinet_change';

/** Integrity at or below this means a corruption charge would hold up. */
const CROOKED = 4;
const clamp = (n: number) => Math.max(0, Math.min(100, n));
const titleOf = (post: string) => CABINET_POSTS.find((p) => p.id === post)?.title ?? 'official';
const seatOf = (s: CampaignState, post: string) => s.cabinet.find((c) => c.postId === post);
const trustKey = (post: string, id: string) => `cab:${post}:${id}`;

/** The state with a secretary (and, for a move, a new post) picked for the action. */
function withTarget(s: CampaignState, post: string, to?: string): CampaignState {
  const n = findNominee(s, post, seatOf(s, post)?.nomineeId ?? null);
  return { ...s, flags: { ...s.flags, target_post: post, target_to: to ?? '', target_name: n?.name ?? '', target_role: titleOf(post), target_crooked: !!n && n.integrity <= CROOKED } };
}

/** The ways to let this secretary go, or to move them if a new post is given. */
export const cabinetChoices = (s: CampaignState, post: string, to?: string) => availableChoices(withTarget(s, post, to), EVENTS_BY_ID[CABINET_CHANGE]);

/** Department secretaries need the Commission's approval, so only people who already have it (or the Vice President) can take one of those posts. */
const canHold = (s: CampaignState, from: string, to: string) => {
  const seat = seatOf(s, from);
  return !CABINET_POSTS.find((p) => p.id === to)?.requiresConfirmation || seat?.status === 'confirmed' || seat?.nomineeId === VP_NOMINEE_ID;
};

/** Suspects stay where they are while the hunt for the spy is on. */
function underInvestigation(s: CampaignState, post: string): boolean {
  if (s.flags.spy_accused || ![s.flags.spy_s1, s.flags.spy_s2, s.flags.spy_s3].includes(post)) return false;
  const hunt = (id: string) => id === 'tw_spy_clues' || id === 'tw_spy_second';
  return s.queue.some(hunt) || s.scheduled.some((x) => hunt(x.event));
}
const HUNT = 'Investigators ask you to leave this office alone until they finish their work.';

/** Posts this secretary could move to. If someone is there already, the two trade places. */
export function moveOptions(s: CampaignState, post: string): { post: string; title: string; holder?: string }[] {
  if (!seatOf(s, post)?.nomineeId) return [];
  return s.cabinet
    .filter((c) => c.postId !== post && canHold(s, post, c.postId) && (!c.nomineeId || canHold(s, c.postId, post)) && !underInvestigation(s, c.postId))
    .map((c) => ({ post: c.postId, title: titleOf(c.postId), holder: findNominee(s, c.postId, c.nomineeId)?.name }));
}

/** Why this secretary cannot be fired or moved now. An empty list means they can. */
export function cabinetChangeLocks(s: CampaignState, post: string): string[] {
  if (!seatOf(s, post)?.nomineeId) return ['This post is vacant.'];
  return [...actionLocks(s, EVENTS_BY_ID[CABINET_CHANGE]), ...(underInvestigation(s, post) ? [HUNT] : [])];
}

/** Fires, eases out or moves a secretary. Returns null, and changes nothing, if that is not possible. */
export function changeCabinet(s: CampaignState, choiceId: string, post: string, to?: string): EventReport | null {
  if (cabinetChangeLocks(s, post).length || (to && !moveOptions(s, post).some((o) => o.post === to))) return null;
  const before = s.flags;
  s.flags = withTarget(s, post, to).flags;
  const report = performAction(s, CABINET_CHANGE, choiceId);
  if (!report) s.flags = before;
  // The names stay for the result pop-up; the target itself is used up.
  else s.flags = { ...s.flags, target_post: '', target_to: '' };
  return report;
}

// ───────────────────────── What happens ─────────────────────────

const YEAR = 12;
/** Months in which a secretary was let go, kept for a year. */
export const recentRemovals = (s: CampaignState) => String(s.flags.cabinet_exits ?? '').split(',').filter(Boolean).map(Number).filter((m) => m > s.month - YEAR);

const FAREWELL = {
  warm: ['Thank you for the chance to serve, {sirmaam}. Call me if you ever need me.', 'It was an honor. I will not say a bad word about you.'],
  sore: ['I will let the public judge which one of us failed.', 'I gave you good years, {sirmaam}. I hope the next one lasts longer.'],
  bitter: ['You will hear from me again.', 'I kept notes, {sirmaam}. A lot of notes.'],
};
const FOLLOW_UPS = ['leak', 'testify', 'rally'] as const;

/** Changes the trust of everyone in the Cabinet by the same amount. */
function shakeCabinet(s: CampaignState, by: number) {
  const trust = { ...(s.trust ?? {}) };
  for (const c of s.cabinet) {
    const n = findNominee(s, c.postId, c.nomineeId);
    if (n) trust[trustKey(c.postId, n.id)] = clamp(trustOf(s, c.postId) + by);
  }
  s.trust = trust;
}

function trustOf(s: CampaignState, post: string): number {
  const n = findNominee(s, post, seatOf(s, post)?.nomineeId ?? null);
  if (!n) return 0;
  const rivalVp = n.id === VP_NOMINEE_ID && s.flags.vp_is_ally === false;
  return s.trust?.[trustKey(post, n.id)] ?? (rivalVp ? 30 : 20 + n.loyalty * 6);
}

export function removeSecretary(s: CampaignState, how: NonNullable<Effects['removeSecretary']>, report: EventReport) {
  const post = String(s.flags.target_post ?? '');
  const n = findNominee(s, post, seatOf(s, post)?.nomineeId ?? null);
  if (!n) return;
  const key = trustKey(post, n.id);
  // A soft exit keeps some goodwill. A false charge burns it.
  const feeling = trustOf(s, post) + (how === 'resign' ? 12 : how === 'false_graft' ? -25 : 0);
  const mood = feeling >= 55 ? 'warm' : feeling >= 40 ? 'sore' : 'bitter';

  // Someone who was about to betray you no longer does it from the inside.
  if (s.flags.betrayer_pending && s.flags.betrayer_key === key) {
    const planned = (id: string) => /^b_(leak|testify)_/.test(id);
    s.scheduled = s.scheduled.filter((x) => !planned(x.event));
    s.queue = s.queue.filter((id) => !planned(id));
    s.flags = { ...s.flags, betrayer_pending: false };
  }
  if (s.flags.traitor_post === post) s.flags = { ...s.flags, traitor_post: '' };

  fireCabinet(s, post);
  const { [key]: _gone, ...trust } = s.trust ?? {};
  s.trust = trust;
  const exits = [...recentRemovals(s), s.month];
  s.flags = { ...s.flags, cabinet_exits: exits.join(',') };
  shakeCabinet(s, -(how === 'resign' ? 1 : 2) * exits.length);
  report.notes.push(`${n.name} is out of the Cabinet.`);
  if (exits.length > 1) report.notes.push(`That is ${exits.length} exits in a year. The rest of the Cabinet is getting nervous.`);

  const r = seededRandom(`${s.player?.firstName}${s.player?.lastName}:exit:${key}:${s.month}`);
  const lines = FAREWELL[mood];
  const sir = s.player?.honorific === 'Ginoong' ? 'sir' : 'ma’am';
  report.reactions.push({ who: n.name, text: lines[Math.floor(r() * lines.length)].replace('{sirmaam}', sir), mood: mood === 'warm' ? 'pos' : mood === 'sore' ? 'neutral' : 'neg' });
  if (mood === 'sore') s.politics = { ...s.politics, media: clamp(s.politics.media + 2) };
  if (mood !== 'bitter') return;

  // One bitter ex-secretary at a time takes the stage; testimony needs something to testify about.
  const guilty = Object.keys(s.flags).some((f) => DIRTY.test(f) && s.flags[f]);
  const kinds = FOLLOW_UPS.filter((k) => k !== 'testify' || guilty);
  const kind = kinds[Math.floor(r() * kinds.length)];
  const busy = [...s.queue, ...s.scheduled.map((x) => x.event)].some((id) => id.startsWith('ex_'));
  const next = busy ? undefined : [1, 2, 3].map((i) => `ex_${kind}_${i}`).find((id) => !(id in s.resolved));
  if (!next) {
    s.politics = { ...s.politics, media: clamp(s.politics.media + 4) };
    return;
  }
  s.flags = { ...s.flags, ex_name: n.name, ex_role: titleOf(post) };
  s.scheduled = [...s.scheduled, { event: next, month: s.month + 2 }];
}

export function moveSecretary(s: CampaignState, report: EventReport) {
  const from = String(s.flags.target_post ?? '');
  const to = String(s.flags.target_to ?? '');
  const a = seatOf(s, from);
  const b = seatOf(s, to);
  if (!a?.nomineeId || !b || from === to) return;
  const mover = findNominee(s, from, a.nomineeId)!;
  const other = findNominee(s, to, b.nomineeId);
  const trust = { ...(s.trust ?? {}) };
  const flags = { ...s.flags };
  const carry = (id: string, was: string, now: string, feeling: number) => {
    delete trust[trustKey(was, id)];
    // Nobody likes being moved.
    trust[trustKey(now, id)] = clamp(feeling - 4);
    for (const f of ['hint_', 'betrayed_']) if (s.flags[f + trustKey(was, id)]) flags[f + trustKey(now, id)] = true;
    if (s.flags.betrayer_key === trustKey(was, id)) Object.assign(flags, { betrayer_key: trustKey(now, id), betrayer_role: titleOf(now) });
    for (const f of ['spy_post', 'spy_s1', 'spy_s2', 'spy_s3', 'traitor_post']) if (s.flags[f] === was) flags[f] = now;
    if (id === VP_NOMINEE_ID) flags.vp_in_cabinet = now;
    flags[`cabinet_${now}`] = id;
  };
  const feelings = [trustOf(s, from), trustOf(s, to)];
  flags[`cabinet_${from}`] = '';
  carry(mover.id, from, to, feelings[0]);
  if (other) carry(other.id, to, from, feelings[1]);
  // People who have left a post are not offered for it again, except the Vice President, who has rules of their own.
  const leave = (ids: string[], gone: string | null, arriving: string | null) => [...ids.filter((x) => x !== arriving), ...(gone && gone !== VP_NOMINEE_ID ? [gone] : [])];
  s.cabinet = s.cabinet.map((c) =>
    c.postId === to
      ? { postId: to, nomineeId: a.nomineeId, status: a.status, caVote: a.caVote, rejectedIds: leave(b.rejectedIds, b.nomineeId, a.nomineeId) }
      : c.postId === from
        ? { postId: from, nomineeId: b.nomineeId, status: b.nomineeId ? b.status : 'vacant', caVote: b.nomineeId ? b.caVote : undefined, rejectedIds: leave(a.rejectedIds, a.nomineeId, b.nomineeId) }
        : c,
  );
  s.trust = trust;
  s.flags = flags;
  if (!other) freshNames(s, from);
  report.notes.push(`${mover.name} is now ${titleOf(to)}.`, other ? `${other.name} is now ${titleOf(from)}.` : `${titleOf(from)} is vacant.`);
}
