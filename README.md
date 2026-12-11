# Games Revealed

Official trailers for new and upcoming PC and console games: a reveals feed, a page per showcase event, and a release calendar.
*No news. No opinions. No rumors. Just official trailers.*

Lives at **thomasaj.com/gamesrevealed** until it moves to gamesrevealed.com.

## Run it

```bash
npm install
npm run ingest   # pull new trailers into data/trailers.json and view counts into data/views.json
npm run dev      # http://localhost:4321/gamesrevealed/
npm run build    # static site in dist/
```

## How it fits together

| Path | What it is |
| --- | --- |
| `data/channels.json` | The official YouTube channels watched, each marked `publisher`, `platform`, `showcase` or `media`. That kind decides which copy of a trailer is shown. |
| `data/trailers.json` | Written by the ingest script. One entry per trailer, each with one or more copies (uploads). |
| `data/events.json` | Showcase events. Trailers join an event by title (`titleMatch`) or by going up on the show's channel within 24 hours. |
| `data/games.json` | Games and per-platform release dates. **Sample data for now**; IGDB fills this later. |
| `scripts/ingest-youtube.mjs` | Reads each channel's free RSS feed, keeps trailers, merges copies of the same trailer. |
| `scripts/views.mjs` | Records hourly view counts in `data/views.json` for Trending and each event's "Biggest reveals". Not in git: the workflow keeps it in the Actions cache. |
| `src/lib/views.ts` | Turns the counts into rankings: views gained in 24 hours (Trending), total views (Biggest reveals). |
| `src/lib/` | Types (Game → Trailer → Copy), data helpers (best copy, event matching, calendar), formatting, base-path links. |
| `src/pages/` | Home, reveals feed, events and event pages, calendar, game pages, trailer pages, about. |
| `.github/workflows/deploy.yml` | Hourly: ingest, commit new trailers, build, publish to GitHub Pages. |

**Copy priority:** publisher → platform holder → showcase → media. A trailer that only exists on a media channel shows a "Premiered on …" label.

**Base path:** all internal links go through `href()` in `src/lib/url.ts`. To move to the own domain, change `site` and remove `base` in `astro.config.mjs`.

**Search engines:** blocked until launch (`noindex` in `src/lib/site.ts`).

**Trending needs a YouTube Data API key.** The channel feeds carry view counts, but only for each channel's 15 newest uploads, so trailers on busy channels drop out within hours. With `YOUTUBE_API_KEY` set (a GitHub Actions secret, and `.env` locally), the ingest asks the API about every upload from the last 60 days. The live site shows Trending and Biggest reveals only with those complete numbers; `npm run dev` shows the partial feed numbers too, marked as a preview.

## Not built yet

- IGDB import: match trailers to games, real release dates, platforms, cover art (needs Twitch API keys, see `.env.example`)
- Review queue for unclear matches and non-game videos
- Daily health check for removed or age-restricted copies
- Summer Game Fest channel, plus more publishers and studios (about 50 to start)
- Follows and alerts, calendar sync, newsletter, store links, supporter tier
