/** A video's 16:9 thumbnail. hq720 exists for HD uploads, which official trailers are. */
export const thumbnail = (id: string) => `https://i.ytimg.com/vi/${id}/hq720.jpg`;

/** Falls back to the always-present (letterboxed) thumbnail if hq720 is missing. */
export const thumbnailFallback = (id: string) =>
  `this.onerror=null;this.src='https://i.ytimg.com/vi/${id}/hqdefault.jpg'`;

export const watchUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`;
