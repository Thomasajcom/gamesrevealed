// Pulls the latest uploads from every official channel in data/channels.json
// (via each channel's free YouTube RSS feed, no API key needed), keeps the
// ones that look like trailers, and merges them into data/trailers.json.
//
// A new upload that looks like a copy of a trailer we already have (same
// title from another channel, within a few days) is added as an extra copy
// instead of a new trailer. Everything new is flagged needsReview until it
// is matched to a game.
//
// It also records each upload's view count for Trending (see views.mjs).

import { readFile, writeFile } from 'node:fs/promises';
import { updateViews } from './views.mjs';

const CHANNELS_FILE = new URL('../data/channels.json', import.meta.url);
const TRAILERS_FILE = new URL('../data/trailers.json', import.meta.url);
const FEED_URL = 'https://www.youtube.com/feeds/videos.xml?channel_id=';
const COPY_WINDOW_DAYS = 3;

const LOOKS_LIKE_TRAILER = /\b(trailer|teaser|reveal|announce(ment)?|world premiere)\b/i;
const NOT_A_TRAILER =
  /\b(reaction|reacts?|review|livestream|live stream|podcast|recap|highlights|top \d+|ranking|tier list|interview|preview|hands[- ]on|explained|breakdown|rumou?rs?|leaks?|#shorts)\b/i;

const decode = (s) =>
  s
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

const pick = (xml, tag) => {
  const m = xml.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`));
  return m ? decode(m[1].trim()) : '';
};

function parseFeed(xml) {
  const entries = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map((m) => m[1]);
  return entries.map((e) => ({
    youtubeId: pick(e, 'yt:videoId'),
    title: pick(e, 'title'),
    publishedAt: pick(e, 'published'),
    views: Number(e.match(/<media:statistics views="(\d+)"/)?.[1] ?? NaN),
  }));
}

function isTrailer(title, channelKind) {
  if (!LOOKS_LIKE_TRAILER.test(title) || NOT_A_TRAILER.test(title)) return false;
  // Media channels also upload their own videos: only take the ones they label official.
  if (channelKind === 'media' && !/\bofficial\b/i.test(title)) return false;
  return true;
}

function trailerType(title) {
  if (/\blaunch trailer\b/i.test(title)) return 'launch';
  if (/\brelease date\b/i.test(title)) return 'release-date';
  if (/\b(reveal|announce(ment)?|world premiere)\b/i.test(title)) return 'reveal';
  if (/\bgameplay\b/i.test(title)) return 'gameplay';
  if (/\b(dlc|expansion)\b/i.test(title)) return 'dlc';
  return 'trailer';
}

// Best guess at the game's name from a trailer title, so uploads of the same
// trailer on different channels compare equal. Channels decorate titles
// differently:
//   "Dawnfire World Premiere Trailer from The Game Awards 2026"   (showcase)
//   "The Duskbloods - Official Release Date Trailer | The Game Awards 2026"  (IGN)
//   "Dead Rising Wreckoning - Announcement Trailer | PS5 Games"   (PlayStation)
//   "The Duskbloods – Nintendo Switch 2 – The Game Awards 2026 Trailer"  (Nintendo)
function gameKey(title) {
  return title
    .split(/\s[|｜]\s/)[0]
    .replace(/\s+(world premiere\s+)?trailer from the game awards \d{4}$/i, '')
    .split(/\s[-–—]\s/)[0]
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// Two uploads are copies of one trailer when they name the same game, are the
// same kind of trailer and went up within a few days of each other. Anything
// less certain stays separate and is left for review.
const sameTrailer = (t, title, publishedAt) =>
  gameKey(t.title) === gameKey(title) &&
  t.type === trailerType(title) &&
  days(t.publishedAt, publishedAt) <= COPY_WINDOW_DAYS;

const days = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5;

async function fetchChannel(channel) {
  try {
    const res = await fetch(FEED_URL + channel.youtubeChannelId);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return parseFeed(await res.text());
  } catch (err) {
    console.warn(`  ! ${channel.name}: ${err.message}`);
    return [];
  }
}

async function main() {
  const channels = JSON.parse(await readFile(CHANNELS_FILE, 'utf8'));
  let trailers = [];
  try {
    trailers = JSON.parse(await readFile(TRAILERS_FILE, 'utf8'));
  } catch {
    // first run
  }

  const known = new Set(trailers.flatMap((t) => t.copies.map((c) => c.youtubeId)));
  let added = 0;
  let copies = 0;

  const feeds = await Promise.all(channels.map(async (ch) => [ch, await fetchChannel(ch)]));

  for (const [channel, videos] of feeds) {
    for (const v of videos) {
      if (!v.youtubeId || known.has(v.youtubeId) || !isTrailer(v.title, channel.kind)) continue;
      known.add(v.youtubeId);

      const copy = { youtubeId: v.youtubeId, channelId: channel.id, title: v.title, publishedAt: v.publishedAt, status: 'unchecked' };
      const existing = trailers.find((t) => sameTrailer(t, v.title, v.publishedAt));

      if (existing) {
        existing.copies.push(copy);
        existing.worldPremiere ||= /\bworld premiere\b/i.test(v.title);
        copies++;
      } else {
        trailers.push({
          id: v.youtubeId,
          title: v.title,
          type: trailerType(v.title),
          worldPremiere: /\bworld premiere\b/i.test(v.title),
          publishedAt: v.publishedAt,
          gameId: null,
          eventId: null,
          needsReview: true,
          copies: [copy],
        });
        added++;
      }
    }
  }

  trailers.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
  await writeFile(TRAILERS_FILE, JSON.stringify(trailers, null, 2) + '\n');
  console.log(`Checked ${channels.length} channels: ${added} new trailers, ${copies} extra copies, ${trailers.length} total.`);

  const feedViews = new Map();
  for (const [, videos] of feeds) {
    for (const v of videos) if (known.has(v.youtubeId) && Number.isFinite(v.views)) feedViews.set(v.youtubeId, v.views);
  }
  await updateViews(trailers, feedViews);
}

main();
