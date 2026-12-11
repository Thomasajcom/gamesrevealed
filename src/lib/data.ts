import channelsJson from '../../data/channels.json';
import eventsJson from '../../data/events.json';
import gamesJson from '../../data/games.json';
import trailersJson from '../../data/trailers.json';
import { TYPE_LABEL } from './format';
import type {
  Channel,
  ChannelKind,
  Copy,
  CopyStatus,
  EventStatus,
  Game,
  Platform,
  ShowEvent,
  Trailer,
} from './types';

const HOUR = 3600e3;
const time = (iso: string) => Date.parse(iso);

export const channels = channelsJson as unknown as Channel[];
export const games = gamesJson as unknown as Game[];
export const trailers = (trailersJson as unknown as Trailer[])
  .slice()
  .sort((a, b) => time(b.publishedAt) - time(a.publishedAt));
export const events = (eventsJson as unknown as ShowEvent[])
  .slice()
  .sort((a, b) => time(b.startsAt) - time(a.startsAt));

const channelMap = new Map(channels.map((c) => [c.id, c]));
const gameMap = new Map(games.map((g) => [g.id, g]));

export const channelById = (id: string) => channelMap.get(id);
export const gameById = (id: string | null) => (id ? gameMap.get(id) : undefined);

// ---- Trailers and copies -------------------------------------------------

const COPY_PRIORITY: Record<ChannelKind, number> = { publisher: 0, platform: 1, showcase: 2, media: 3 };
const PLAYABLE: CopyStatus[] = ['unchecked', 'ok'];
const kindOf = (c: Copy) => channelById(c.channelId)?.kind ?? 'media';

/** The copy to show: publisher, then platform holder, then showcase, then media; earliest first within each. */
export function bestCopy(t: Trailer): Copy | undefined {
  return t.copies
    .filter((c) => PLAYABLE.includes(c.status))
    .sort((a, b) => COPY_PRIORITY[kindOf(a)] - COPY_PRIORITY[kindOf(b)] || time(a.publishedAt) - time(b.publishedAt))[0];
}

/** Any copy, playable or not, for the "Watch on YouTube" fallback. */
export const anyCopy = (t: Trailer) => bestCopy(t) ?? t.copies[0];

/** Title without channel decoration: drops "| PS5 Games" and "from The Game Awards 2026". */
export function cleanTitle(title: string): string {
  return title
    .split(/\s[|｜]\s/)[0]
    .replace(/\s+from the game awards \d{4}$/i, '')
    .trim();
}

export const displayTitle = (t: Trailer) => cleanTitle(bestCopy(t)?.title ?? t.title);

const TRAILER_WORDS =
  /^(.+?)\s+((?:official\s+)?(?:world premiere|reveal|announcement|announce|launch|release date|gameplay|story|cinematic|teaser|overview)?\s*(?:trailer|teaser|video)\b.*)$/i;

/**
 * Splits a trailer title into the game's name (the headline) and what kind of
 * trailer it is (the line under it):
 *   "Dawnfire - Announcement Trailer"              → Dawnfire / Announcement Trailer
 *   "Injustice 3 World Premiere Trailer"           → Injustice 3 / World Premiere Trailer
 * A matched game's own name always wins.
 */
export function titleParts(t: Trailer): { name: string; label: string } {
  const full = displayTitle(t);
  let name = full;
  let label = '';
  const dashed = full.split(/\s[-–—]\s/);
  if (dashed.length > 1) {
    name = dashed[0];
    label = dashed.slice(1).join(' – ');
  } else {
    const m = full.match(TRAILER_WORDS);
    if (m) [, name, label] = m;
  }
  return { name: gameById(t.gameId)?.name ?? name, label: label || TYPE_LABEL[t.type] };
}

/** The media channel a trailer premiered on, while no official copy exists yet. */
export function premieredOn(t: Trailer): Channel | undefined {
  const c = bestCopy(t);
  const ch = c && channelById(c.channelId);
  return ch?.kind === 'media' ? ch : undefined;
}

// A trailer's platforms and genres come from its game, so they stay empty
// until the trailer is matched to one (the IGDB import).
export const trailerPlatforms = (t: Trailer): Platform[] => gameById(t.gameId)?.platforms ?? [];
export const trailerGenres = (t: Trailer): string[] => gameById(t.gameId)?.genres ?? [];

/** Genre name → filter value: "Role-playing (RPG)" → "role-playing-rpg". */
export const genreValue = (genre: string) =>
  genre
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** Genre filter options for a set of items (one genre list per item), most common first. */
export function genreOptions(genreLists: string[][]) {
  const counts = new Map<string, number>();
  for (const list of genreLists) for (const g of new Set(list)) counts.set(g, (counts.get(g) ?? 0) + 1);
  return [...counts]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([g]) => ({ value: genreValue(g), label: g }));
}

export const firstSeen = (t: Trailer) => Math.min(...t.copies.map((c) => time(c.publishedAt)));

export const trailersForGame = (g: Game) => trailers.filter((t) => t.gameId === g.id);

// ---- Events ----------------------------------------------------------------

export function eventStatus(e: ShowEvent, now = Date.now()): EventStatus {
  const start = time(e.startsAt);
  const end = e.endsAt ? time(e.endsAt) : start + 6 * HOUR;
  if (now < start) return 'upcoming';
  return now < end ? 'live' : 'ended';
}

/** The trailer that represents an event in banners: its first world premiere, else its first trailer. */
export const eventLead = (list: Trailer[]) => list.find((t) => t.worldPremiere) ?? list[0];

/** Trailers shown at an event, in the order they went up (a stand-in for the order shown). */
export function trailersForEvent(e: ShowEvent): Trailer[] {
  const start = time(e.startsAt);
  const match = e.titleMatch?.toLowerCase();
  const onShowChannel = (c: Copy) =>
    c.channelId === e.channelId && time(c.publishedAt) >= start && time(c.publishedAt) <= start + 24 * HOUR;

  return trailers
    .filter(
      (t) =>
        t.eventId === e.slug ||
        t.copies.some((c) => (match && (c.title ?? t.title).toLowerCase().includes(match)) || onShowChannel(c)),
    )
    .sort((a, b) => firstSeen(a) - firstSeen(b));
}

// ---- Calendar --------------------------------------------------------------

export interface CalendarEntry {
  game: Game;
  date: string;
  platforms: Platform[];
  earlyAccess: boolean;
  /** Deluxe-edition early play start, when there is one. */
  earlyPlay?: string;
}

/** Exact release dates from today on, one entry per game and date, platforms sharing a date grouped. */
export function calendarEntries(today = new Date().toISOString().slice(0, 10)): CalendarEntry[] {
  const entries: CalendarEntry[] = [];
  for (const game of games) {
    const byDate = new Map<string, CalendarEntry>();
    for (const r of game.releases) {
      if (!r.date || r.date < today) continue;
      const entry = byDate.get(r.date) ?? { game, date: r.date, platforms: [], earlyAccess: false };
      entry.platforms.push(r.platform);
      entry.earlyAccess ||= Boolean(r.earlyAccess);
      entry.earlyPlay ??= r.earlyPlay;
      byDate.set(r.date, entry);
    }
    entries.push(...byDate.values());
  }
  return entries.sort((a, b) => a.date.localeCompare(b.date));
}

/** Games with at least one platform that has no exact date yet. */
export const comingEventually = () => games.filter((g) => g.releases.some((r) => !r.date));
