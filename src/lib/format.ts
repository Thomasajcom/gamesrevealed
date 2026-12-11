import type { EventStatus, Platform, Release, Subscription, TrailerType } from './types';

export const STATUS_LABEL: Record<EventStatus, string> = {
  upcoming: 'Upcoming',
  live: 'Live now',
  ended: 'Recap',
};

export const PLATFORMS: Platform[] = ['ps5', 'xbox', 'switch2', 'pc'];

export const PLATFORM_LABEL: Record<Platform, string> = {
  ps5: 'PS5',
  xbox: 'Xbox Series X|S',
  switch2: 'Switch 2',
  pc: 'PC',
};

export const SUBSCRIPTION_LABEL: Record<Subscription, string> = {
  'game-pass': 'Day one on Game Pass',
  'ps-plus': 'Day one on PS Plus',
};

export const TYPE_LABEL: Record<TrailerType, string> = {
  reveal: 'Reveal',
  trailer: 'Trailer',
  gameplay: 'Gameplay',
  'release-date': 'Release date',
  launch: 'Launch',
  dlc: 'DLC',
};

const dateFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const monthFmt = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** "Mar 12, 2027" */
export const formatDate = (iso: string) => dateFmt.format(new Date(iso));

/** "2027-03" → "March 2027" */
export const formatMonth = (yearMonth: string) => monthFmt.format(new Date(`${yearMonth}-01T00:00:00Z`));

/** An exact date when there is one, else the window, else TBA. */
export const formatRelease = (r: Release) => (r.date ? formatDate(r.date) : (r.window ?? 'TBA'));
