// Keeps data/views.json: recent view counts for every official upload we show.
// The site turns them into "Trending" and each event's "Biggest reveals".
//
// With a YouTube Data API key (YOUTUBE_API_KEY) it asks YouTube about every
// upload from the last TRACK_DAYS days, 50 videos per request, so complete
// numbers cost a few dozen units of the free daily quota. Without a key it
// falls back to the counts in the channel feeds. Those only list each
// channel's 15 newest uploads, so trailers on busy channels drop out within
// hours, and the site only shows rankings from complete numbers (source "api").
//
// The file changes every hour, so it is kept out of git: the workflow carries
// it from one run to the next in the Actions cache.

import { readFile, writeFile } from 'node:fs/promises';

const VIEWS_FILE = new URL('../data/views.json', import.meta.url);
const API_URL = 'https://www.googleapis.com/youtube/v3/videos';
const TRACK_DAYS = 60; // ask the API about uploads up to this old
const KEEP_HOURS = 30; // hourly counts kept for the 24-hour trending window, plus slack
const DROP_DAYS = 30; // forget a video whose count has not been refreshed for this long

const hourOf = (ms) => Math.floor(ms / 36e5);

async function fetchFromApi(ids, key) {
  const views = new Map();
  for (let i = 0; i < ids.length; i += 50) {
    const params = new URLSearchParams({ part: 'statistics', id: ids.slice(i, i + 50).join(','), key });
    const res = await fetch(`${API_URL}?${params}`);
    if (!res.ok) throw new Error(`YouTube API answered HTTP ${res.status}`);
    const body = await res.json();
    for (const item of body.items ?? []) {
      if (item.statistics?.viewCount != null) views.set(item.id, Number(item.statistics.viewCount));
    }
  }
  return views;
}

/**
 * @param trailers every trailer, with its copies
 * @param feedViews view counts read from the channel feeds, by YouTube id
 */
export async function updateViews(trailers, feedViews) {
  let videos = {};
  try {
    videos = JSON.parse(await readFile(VIEWS_FILE, 'utf8')).videos ?? {};
  } catch {
    // first run, or the cache was emptied: trending starts over
  }

  const now = Date.now();
  const hour = hourOf(now);
  let views = feedViews;
  let source = 'feeds';

  const key = process.env.YOUTUBE_API_KEY;
  if (key) {
    const since = now - TRACK_DAYS * 864e5;
    const ids = [
      ...new Set(
        trailers.flatMap((t) => t.copies.filter((c) => Date.parse(c.publishedAt) >= since).map((c) => c.youtubeId)),
      ),
    ];
    try {
      views = new Map([...feedViews, ...(await fetchFromApi(ids, key))]);
      source = 'api';
    } catch (err) {
      console.warn(`  ! ${err.message}; using the feed counts instead`);
    }
  }

  for (const [id, count] of views) {
    const samples = (videos[id] ??= []);
    const last = samples.at(-1);
    if (last?.[0] === hour) last[1] = count;
    else samples.push([hour, count]);
  }

  for (const [id, samples] of Object.entries(videos)) {
    if (samples.at(-1)[0] < hour - DROP_DAYS * 24) {
      delete videos[id];
      continue;
    }
    videos[id] = samples.filter((s, i) => s[0] >= hour - KEEP_HOURS || i === samples.length - 1);
  }

  const store = { hour, updatedAt: new Date(hour * 36e5).toISOString(), source, videos };
  await writeFile(VIEWS_FILE, JSON.stringify(store) + '\n');
  console.log(`View counts: ${views.size} videos, from ${source === 'api' ? 'the YouTube API' : 'the channel feeds only'}.`);
}
