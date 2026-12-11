// The site lives under a base path (/gamesrevealed) until it gets its own domain.
// Build every internal link with these helpers so moving it is a one-line change.

const base = import.meta.env.BASE_URL.replace(/\/+$/, '');

/** Link to a page: href('events/the-game-awards-2026') → /gamesrevealed/events/the-game-awards-2026/ */
export function href(path = ''): string {
  const clean = path.replace(/^\/+|\/+$/g, '');
  return clean ? `${base}/${clean}/` : `${base}/`;
}

/** Link to a file in public/: asset('favicon.svg') → /gamesrevealed/favicon.svg */
export function asset(path: string): string {
  return `${base}/${path.replace(/^\/+/, '')}`;
}
