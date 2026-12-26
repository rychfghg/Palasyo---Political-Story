import { CABINET_POSTS, VP_NOMINEE_ID, resolveNominee, type CabinetPost, type Nominee } from '@/data/government/cabinet';

/** The person behind a nominee id. Looks at the post's own candidates first, then everywhere, because secretaries can be moved between posts. */
export function findHolder(postId: string, nomineeId: string | null, vpName: string, extra?: Record<string, Nominee[]>): Nominee | undefined {
  if (!nomineeId) return undefined;
  const posts = [...CABINET_POSTS].sort((a, b) => Number(b.id === postId) - Number(a.id === postId));
  for (const p of posts) {
    const n = resolveNominee(p, nomineeId, vpName) ?? extra?.[p.id]?.find((x) => x.id === nomineeId);
    if (n) return n;
  }
  return undefined;
}

/** How many new names the advisers put forward at a time. */
export const SHORTLIST_SIZE = 2;

/**
 * The candidates for a post. After a secretary is fired or resigns, only the freshly
 * generated names are offered — the old shortlist has moved on. Once newer names arrive,
 * those the Commission already rejected are no longer shown.
 */
export function candidatesFor(post: CabinetPost, flags: Record<string, unknown>, extra: Record<string, Nominee[]> | undefined, rejectedIds: string[] = []): Nominee[] {
  const fresh = extra?.[post.id] ?? [];
  if (!fresh.length) return post.nominees;
  const latest = fresh.slice(-SHORTLIST_SIZE);
  const pool = flags[`fired_${post.id}`] ? fresh.slice(-3) : [...post.nominees, ...fresh];
  return pool.filter((n) => latest.includes(n) || !rejectedIds.includes(n.id));
}

/** True while at least one candidate can still be nominated. */
export function hasCandidate(post: CabinetPost, flags: Record<string, unknown>, extra: Record<string, Nominee[]> | undefined, rejectedIds: string[]): boolean {
  const vpElsewhere = !!flags.vp_in_cabinet && flags.vp_in_cabinet !== post.id;
  return candidatesFor(post, flags, extra, rejectedIds).some((n) => !rejectedIds.includes(n.id) && !(n.id === VP_NOMINEE_ID && vpElsewhere));
}

/** True when the Commission rejected the earlier names and nobody on the latest list has been voted on yet. */
export function isNewShortlist(postId: string, extra: Record<string, Nominee[]> | undefined, rejectedIds: string[]): boolean {
  const latest = (extra?.[postId] ?? []).slice(-SHORTLIST_SIZE);
  return latest.length > 0 && !latest.some((n) => rejectedIds.includes(n.id));
}
