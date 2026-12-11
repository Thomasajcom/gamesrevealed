// Rankings from the hourly view counts in data/views.json (see scripts/views.mjs).
// A trailer's views are the sum over all its official uploads.

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { titleParts } from './data';
import type { Copy, Trailer } from './types';

/** [hours since 1970, view count] */
type Sample = [number, number];

interface ViewStore {
  hour: number;
  updatedAt: string;
  source: 'api' | 'feeds';
  videos: Record<string, Sample[]>;
}

const FILE = join(process.cwd(), 'data', 'views.json');
const store: ViewStore | null = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : null;

/** The counts cover every upload: they came from the YouTube API, not just the feeds. */
export const viewsComplete = store?.source === 'api';

/**
 * Whether to show rankings. The live site only shows complete numbers; the
 * dev server also shows partial ones, so the layout can be worked on without
 * an API key.
 */
export const showViews = viewsComplete || (import.meta.env.DEV && store !== null);

/**
 * A copy's views at a given hour: read between the hourly counts, starting
 * from zero when it was published. Past the last count it stays at that count.
 */
function viewsAt(copy: Copy, samples: Sample[], hour: number): number {
  const published = Date.parse(copy.publishedAt) / 36e5;
  if (hour <= published) return 0;
  let prev: Sample = [published, 0];
  for (const s of samples) {
    if (s[0] >= hour) {
      if (s[0] <= prev[0]) return s[1];
      return prev[1] + ((s[1] - prev[1]) * (hour - prev[0])) / (s[0] - prev[0]);
    }
    prev = s;
  }
  return prev[1];
}

const samplesOf = (c: Copy) => store?.videos[c.youtubeId];

/** Total views across a trailer's official uploads, or undefined if none are counted. */
export function totalViews(t: Trailer): number | undefined {
  const counted = t.copies.map(samplesOf).filter((s): s is Sample[] => !!s?.length);
  return counted.length ? counted.reduce((sum, s) => sum + s.at(-1)![1], 0) : undefined;
}

/** Views a trailer gained in the last `hours` hours, across its uploads. */
export function viewsGained(t: Trailer, hours = 24): number {
  if (!store) return 0;
  return t.copies.reduce((sum, c) => {
    const samples = samplesOf(c);
    if (!samples?.length) return sum;
    return sum + viewsAt(c, samples, store.hour) - viewsAt(c, samples, store.hour - hours);
  }, 0);
}

export interface Ranked {
  trailer: Trailer;
  views: number;
}

/** Keeps the first (highest) trailer of each game, so one game can't fill a list. */
function onePerGame(list: Ranked[], n: number): Ranked[] {
  const seen = new Set<string>();
  return list
    .filter(({ trailer }) => {
      const key = titleParts(trailer).name.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, n);
}

/** The trailers that gained the most views in the last 24 hours. */
export function trending(list: Trailer[], n = 5): Ranked[] {
  const ranked = list
    .map((trailer) => ({ trailer, views: Math.round(viewsGained(trailer, 24)) }))
    .filter((r) => r.views > 0)
    .sort((a, b) => b.views - a.views);
  return onePerGame(ranked, n);
}

/** The most watched trailers of a list (an event's), by total views. */
export function mostWatched(list: Trailer[], n = 5): Ranked[] {
  const ranked = list
    .map((trailer) => ({ trailer, views: totalViews(trailer) ?? 0 }))
    .filter((r) => r.views > 0)
    .sort((a, b) => b.views - a.views);
  return onePerGame(ranked, n);
}

const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 0 });
const compactMillions = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
/** 668245 → "668K", 1234567 → "1.2M" */
export const formatViews = (n: number) => (n < 1e6 ? compact : compactMillions).format(n);
