import { PROVINCES } from '@/data/world/provinces';
import { EVENTS_BY_ID } from '@/features/game-engine/engine/engine';
import type { MapMarker } from '@/features/map/components/ArchipelagoMap';
import type { EventCategory, StoryEvent } from '@/features/narrative/types/event';
import type { CampaignState } from '@/features/game-engine/types/campaign';

const at = (id: string) => PROVINCES.find((p) => p.id === id)!;

export interface Landmark {
  id: string;
  name: string;
  icon: string;
  x: number;
  y: number;
}

/**
 * The seats of power in Maynilad (map units, 1000×1000). They are drawn on the map, and matters
 * about each office appear at its building.
 */
export const LANDMARKS: Landmark[] = [
  { id: 'palasyo', name: 'Palasyo ng Malaya', icon: '🏛️', x: 412, y: 330 },
  { id: 'batasan', name: 'Batasan (House)', icon: '🏢', x: 452, y: 288 },
  { id: 'senate', name: 'Senado', icon: '⚖️', x: 368, y: 300 },
  { id: 'court', name: 'Korte Suprema', icon: '🔨', x: 372, y: 362 },
  { id: 'bank', name: 'Bangko Sentral', icon: '🏦', x: 455, y: 360 },
  { id: 'justice', name: 'Ombudsman & courts', icon: '📜', x: 412, y: 395 },
  { id: 'ministries', name: 'Departments', icon: '🗂️', x: 412, y: 262 },
  { id: 'avenida', name: 'Avenida Liwayway', icon: '📣', x: 492, y: 322 },
  { id: 'ovp', name: 'Office of the VP', icon: '🏠', x: 340, y: 332 },
];
const LM = Object.fromEntries(LANDMARKS.map((l) => [l.id, l]));

/** Words in an event's location (then its title) that place it, most specific first. */
const PLACES: [RegExp, () => { x: number; y: number }][] = [
  [/Kataas-taasang Hukuman|Supreme Court|Korte Suprema|Judicial and Bar Council|\bJBC\b/i, () => LM.court],
  [/Senate|Senado|Blue Ribbon/i, () => LM.senate],
  [/House|Batasan|Congress|Session Hall|Kongreso|Speaker/i, () => LM.batasan],
  [/Bangko Sentral|central bank|Monetary Board|peso/i, () => LM.bank],
  [/Ombudsman|Sandiganbayan|anti-graft|NBI|Penitentiary|prosecutor|trial/i, () => LM.justice],
  [/Vice President/i, () => LM.ovp],
  [/Avenida|EDSA|protest|rally|march|strike/i, () => LM.avenida],
  [/Department of|Trade Department|Board of Investments|Statistics|Rating agencies|Finance|Budget|Customs|BIR/i, () => LM.ministries],
  [/Palasyo|Malacañ|Cabinet Room|Rizal Hall|Your study|Private residence|Presidential Security|National Security Council|press conference|State of the Nation/i, () => LM.palasyo],
  [/West Sea|Pag-asa|coast guard|shoal|Haizhou/i, () => ({ x: 215, y: 470 })],
  [/Sugbu/i, () => at('sugbu')],
  [/Davira/i, () => at('davira_city')],
  [/Marawira|Bangsamoro|Hilagang Mindara/i, () => at('marawira')],
  [/Cagayan de Ilog/i, () => at('cagayan')],
  [/Kapatagan/i, () => at('kapatagan')],
  [/San Fernando|Hilagang Luzara/i, () => at('sanfernando')],
  [/Legazpira|Bicol/i, () => at('legazpira')],
  [/Iloilanan|Kanlurang Visara/i, () => at('iloilanan')],
  [/Tacloban|Silangang Visara/i, () => at('tacloban')],
  [/Palawira/i, () => at('palawira')],
  [/Kanlurang Luzara/i, () => at('kanlurang_luzara')],
  [/Mindara/i, () => at('davira_city')],
  [/Visara/i, () => at('sugbu')],
];

/** The symbol inside each matter's pin: simple line drawings on a 24×24 grid. */
export const CATEGORY_ICON: Partial<Record<EventCategory, string>> = {
  congress: 'M3 21h18M4 10h16M12 3 4 8h16zM6 10v9M10 10v9M14 10v9M18 10v9',
  court: 'M12 3v18M7 21h10M5 7h14M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z',
  calamity: 'M3 8h11a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h8',
  crisis: 'M12 22c4 0 7-3 7-7 0-4-3-6-4-9-1 3-3 4-4 4 0-3-1-5-3-7 0 5-5 7-5 12 0 4 3 7 9 7z',
  media: 'M4 4h13v16H6a2 2 0 0 1-2-2zM17 8h3v10a2 2 0 0 1-2 2M8 8h5M8 12h5M8 16h5',
  scandal: 'M12 3 2 21h20zM12 10v5M12 18h.01',
  society: 'M3 11v3l12 5V6L3 11zM15 9a4 4 0 0 1 0 6M6 15l1 5h3l-1-4',
  diplomacy: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  economy: 'M3 3v18h18M7 15l4-4 3 3 5-6',
  family: 'M3 11 12 4l9 7M5 10v10h14V10M10 20v-6h4v6',
  cabinet: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20a6 6 0 0 1 12 0M17 11a3 3 0 1 0 0-6M21 20a6 6 0 0 0-4-5.6',
  election: 'M4 10h16v10H4zM9 15l2 2 4-4M8 10V4h8v6',
  address: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3',
  chapter: 'M12 3l2.8 5.8 6.2.9-4.5 4.4 1 6.3L12 17.5 6.5 20.4l1-6.3L3 9.7l6.2-.9z',
};
const ICON_DEFAULT = 'M12 3v11M12 18h.01';

/** When the text names no place, the kind of matter decides which building it belongs to. */
const BY_CATEGORY: Partial<Record<EventCategory, string>> = {
  court: 'court', cabinet: 'palasyo', address: 'palasyo', family: 'palasyo', media: 'palasyo', scandal: 'justice', economy: 'ministries', election: 'batasan', crisis: 'palasyo', society: 'avenida', diplomacy: 'palasyo', chapter: 'palasyo',
};

export function placeOf(ev: StoryEvent): { x: number; y: number } {
  const hit = PLACES.find(([re]) => re.test(ev.location)) ?? PLACES.find(([re]) => re.test(ev.title));
  if (hit) return hit[1]();
  return LM[BY_CATEGORY[ev.category] ?? 'palasyo'];
}

/** One pin per matter, at the place it happens. Several at one building fan out around it. */
export function deskMarkers(s: CampaignState, title: (id: string) => string, colors: Record<EventCategory, string>): MapMarker[] {
  const seen: Record<string, number> = {};
  return s.queue
    .filter((id) => EVENTS_BY_ID[id])
    .map((id, i) => {
      const ev = EVENTS_BY_ID[id];
      const p = placeOf(ev);
      const key = `${Math.round(p.x)},${Math.round(p.y)}`;
      const n = (seen[key] = (seen[key] ?? -1) + 1);
      // Pins sit just above the building so its name stays readable; extras line up beside the first.
      const side = n === 0 ? 0 : (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 15;
      return { id, x: p.x + side, y: p.y - 8, label: title(id), color: colors[ev.category], order: i, icon: CATEGORY_ICON[ev.category] ?? ICON_DEFAULT };
    });
}
