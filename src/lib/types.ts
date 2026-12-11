// The data model from the product plan: Game → Trailers → Copies.

export type Platform = 'ps5' | 'xbox' | 'switch2' | 'pc';

/** Decides which copy of a trailer is shown: publisher first, media last. */
export type ChannelKind = 'publisher' | 'platform' | 'showcase' | 'media';

export interface Channel {
  id: string;
  name: string;
  youtubeChannelId: string;
  kind: ChannelKind;
}

export type CopyStatus = 'unchecked' | 'ok' | 'removed' | 'private' | 'age-restricted' | 'no-embed';

/** One upload of a trailer on one YouTube channel. */
export interface Copy {
  youtubeId: string;
  channelId: string;
  title?: string;
  publishedAt: string;
  status: CopyStatus;
  language?: string;
}

export type TrailerType = 'reveal' | 'trailer' | 'gameplay' | 'release-date' | 'launch' | 'dlc';

/** One trailer, however many channels uploaded it. Its id never changes, so links keep working. */
export interface Trailer {
  id: string;
  title: string;
  type: TrailerType;
  worldPremiere: boolean;
  publishedAt: string;
  gameId: string | null;
  eventId: string | null;
  /** Position in the show recording, e.g. "1:12:40". */
  shownAt?: string;
  needsReview?: boolean;
  copies: Copy[];
}

export interface Release {
  platform: Platform;
  /** Exact date, YYYY-MM-DD. */
  date?: string;
  /** Vague date when there is no exact one: "Q3 2027", "2027", "TBA". */
  window?: string;
  earlyAccess?: boolean;
  /** Deluxe-edition early play start, YYYY-MM-DD. */
  earlyPlay?: string;
}

export type Subscription = 'game-pass' | 'ps-plus';

export interface Game {
  id: string;
  slug: string;
  name: string;
  publisher?: string;
  platforms: Platform[];
  genres?: string[];
  releases: Release[];
  dayOne?: Subscription[];
  igdbId?: number;
  sample?: boolean;
}

export interface ShowEvent {
  slug: string;
  name: string;
  startsAt: string;
  /** Defaults to six hours after the start. */
  endsAt?: string;
  /** The showcase's own channel: its uploads in the 24 hours after the start belong to the event. */
  channelId?: string;
  /** Uploads whose title contains this belong to the event, e.g. "The Game Awards 2026". */
  titleMatch?: string;
  liveId?: string;
  recordingId?: string;
  confirmed?: string[];
  sample?: boolean;
}

export type EventStatus = 'upcoming' | 'live' | 'ended';
