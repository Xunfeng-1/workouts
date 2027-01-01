import type { SportFilter } from './types';

const RUN_TYPES = new Set([
  'Run',
  'TrailRun',
  'VirtualRun',
  'track_running',
  'TrackRun',
]);
const RIDE_TYPES = new Set([
  'Ride',
  'VirtualRide',
  'EBikeRide',
  'cycling',
  'Cycling',
]);
const HIKE_TYPES = new Set(['Hike', 'hiking', 'Hiking']);
const WALK_TYPES = new Set(['Walk', 'walking', 'Walking']);
const SWIM_TYPES = new Set(['Swim', 'OpenWaterSwim', 'swimming']);
const GYM_TYPES = new Set([
  'WeightTraining',
  'Workout',
  'StairStepper',
  'WaterSport',
  'Gym',
]);

export const GYM_WORKOUT_TYPES = [
  'WeightTraining',
  'Workout',
  'StairStepper',
  'WaterSport',
] as const;

/** Map Garmin / Strava activity types onto the dashboard sport filters. */
export function toSportFilter(
  type: string
): Exclude<SportFilter, 'all'> | null {
  if (RUN_TYPES.has(type)) return 'Run';
  if (RIDE_TYPES.has(type)) return 'Ride';
  if (HIKE_TYPES.has(type)) return 'Hike';
  if (WALK_TYPES.has(type)) return 'Walk';
  if (SWIM_TYPES.has(type)) return 'Swim';
  if (GYM_TYPES.has(type)) return 'Gym';
  return null;
}

export function matchesSportFilter(type: string, filter: SportFilter): boolean {
  if (filter === 'all') return true;
  return toSportFilter(type) === filter;
}

export function matchesAnySportFilter(
  type: string,
  filters: SportFilter[]
): boolean {
  const active = filters.filter((filter) => filter !== 'all');
  if (active.length === 0) return true;
  return active.some((filter) => matchesSportFilter(type, filter));
}

export function sportColor(type: string): string {
  const sport = toSportFilter(type);
  if (sport === 'Run') return '#f97316';
  if (sport === 'Ride') return '#3b82f6';
  if (sport === 'Hike') return '#22c55e';
  if (sport === 'Walk') return '#84cc16';
  if (sport === 'Swim') return '#06b6d4';
  if (sport === 'Gym') return '#c026d3';
  return '#a855f7';
}

export function sportLabel(type: string, locale: string): string {
  const sport = toSportFilter(type);
  const zh = locale === 'zh';
  if (sport === 'Run') return zh ? '跑步' : 'Run';
  if (sport === 'Ride') return zh ? '骑行' : 'Ride';
  if (sport === 'Hike') return zh ? '徒步' : 'Hike';
  if (sport === 'Walk') return zh ? '步行' : 'Walk';
  if (sport === 'Swim') return zh ? '游泳' : 'Swim';
  if (sport === 'Gym') return zh ? '健身' : 'Gym';
  return type;
}
