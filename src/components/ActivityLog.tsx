import { useState, useMemo } from 'react';
import * as polyline from '@mapbox/polyline';
import {
  Calendar,
  ChevronDown,
  Clock,
  Gauge,
  Heart,
  Route,
  Rows3,
  Tag,
} from 'lucide-react';
import type { Activity, SportFilter } from '../types';
import { formatDuration, formatPace } from '../hooks/useActivities';
import { sportColor, sportLabel, toSportFilter } from '../core/sport';
import { useLocale } from '../hooks/useLocale';

interface ActivityLogProps {
  activities: Activity[];
  years: number[];
  year: number | null;
  setYear: (y: number | null) => void;
  selectedActivity?: Activity | null;
  onSelectActivity?: (a: Activity | null) => void;
  filter?: SportFilter;
  selectedProvince?: string | null;
  selectedCountry?: string | null;
  onClearPlace?: () => void;
}

const PAGE_SIZE = 16;
const MOBILE_VISIBLE_YEARS = 3;

type DistanceFilter = 'all' | '10' | '20' | '40';

function typeIcon(type: string): string {
  const sport = toSportFilter(type);
  if (sport === 'Run') return '🏃';
  if (sport === 'Ride') return '🚴';
  if (sport === 'Hike') return '🥾';
  if (sport === 'Walk') return '🚶';
  if (sport === 'Swim') return '🏊';
  if (sport === 'Gym') return '🏋️';
  return '📌';
}

function HeaderIcon({
  kind,
}: {
  kind: 'date' | 'type' | 'name' | 'distance' | 'duration' | 'pace' | 'hr';
}) {
  const map = {
    date: Calendar,
    type: Rows3,
    name: Tag,
    distance: Route,
    duration: Clock,
    pace: Gauge,
    hr: Heart,
  };
  const Icon = map[kind];
  return (
    <Icon
      className="hidden h-3 w-3 shrink-0 sm:inline"
      strokeWidth={2}
      aria-hidden="true"
    />
  );
}

function renderTrackSVG(summaryPolyline: string | null, size = 26): string {
  if (!summaryPolyline) return '';
  try {
    const coords = polyline.decode(summaryPolyline);
    if (coords.length < 2) return '';
    const lats = coords.map((c) => c[0]);
    const lngs = coords.map((c) => c[1]);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const latRange = maxLat - minLat || 0.001;
    const lngRange = maxLng - minLng || 0.001;
    const scale = Math.min((size - 6) / lngRange, (size - 6) / latRange);
    const offsetX = (size - lngRange * scale) / 2;
    const offsetY = (size - latRange * scale) / 2;
    return coords
      .map(([lat, lng]) => {
        const x = (lng - minLng) * scale + offsetX;
        const y = size - ((lat - minLat) * scale + offsetY);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  } catch {
    return '';
  }
}

export function ActivityLog({
  activities,
  years,
  year,
  setYear,
  selectedActivity,
  onSelectActivity,
  filter = 'all',
  selectedProvince,
  selectedCountry,
  onClearPlace,
}: ActivityLogProps) {
  const { t, locale } = useLocale();
  const [page, setPage] = useState(0);
  const [distFilter, setDistFilter] = useState<DistanceFilter>('all');
  const [yearsExpanded, setYearsExpanded] = useState(false);

  const sorted = useMemo(() => {
    const filtered = activities.filter((a) => {
      const km = a.distance / 1000;
      switch (distFilter) {
        case '10':
          return km >= 10;
        case '20':
          return km >= 20;
        case '40':
          return km >= 40;
        default:
          return true;
      }
    });
    return filtered.sort(
      (a, b) =>
        new Date(b.start_date_local).getTime() -
        new Date(a.start_date_local).getTime()
    );
  }, [activities, distFilter]);
  const selectedId = selectedActivity?.run_id;
  const [previousSelection, setPreviousSelection] = useState(selectedId);
  const [previousSorted, setPreviousSorted] = useState(sorted);
  if (previousSelection !== selectedId || previousSorted !== sorted) {
    setPreviousSelection(selectedId);
    setPreviousSorted(sorted);
    const idx = sorted.findIndex((a) => a.run_id === selectedId);
    if (idx >= 0) {
      setPage(Math.floor(idx / PAGE_SIZE));
    } else if (selectedId != null && distFilter !== 'all') {
      setDistFilter('all');
    } else {
      setPage(
        Math.min(page, Math.max(0, Math.ceil(sorted.length / PAGE_SIZE) - 1))
      );
    }
  }

  const totalPages = Math.ceil(sorted.length / PAGE_SIZE);
  const pageData = sorted.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const collapsedYears = years.slice(0, MOBILE_VISIBLE_YEARS);
  const foldedSelectedYear =
    year !== null && !collapsedYears.includes(year) ? year : null;
  const placeLabel = selectedProvince ?? selectedCountry;
  const logTitle =
    filter === 'Run'
      ? locale === 'zh'
        ? '跑步记录'
        : 'Run Log'
      : filter === 'Ride'
        ? locale === 'zh'
          ? '骑行记录'
          : 'Ride Log'
        : filter === 'Hike'
          ? locale === 'zh'
            ? '徒步记录'
            : 'Hike Log'
          : filter === 'Walk'
            ? locale === 'zh'
              ? '步行记录'
              : 'Walk Log'
            : t('activityLog');

  return (
    <div
      aria-label={t('activityLog')}
      role="region"
      className="activity-log-card rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-4 sm:p-6"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">{logTitle}</h2>
        <span className="text-sm text-[var(--color-muted)]">
          {t('showing')} {sorted.length ? page * PAGE_SIZE + 1 : 0}-
          {Math.min((page + 1) * PAGE_SIZE, sorted.length)} {t('of')}{' '}
          {sorted.length}
        </span>
      </div>

      {placeLabel && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="text-xs text-[var(--color-muted)]">
            {locale === 'zh' ? '当前筛选' : 'Filtered by'}
          </span>
          <button
            type="button"
            onClick={() => onClearPlace?.()}
            className="flex items-center gap-1 rounded-full bg-[var(--color-accent)]/15 px-2.5 py-1 text-xs font-medium text-[var(--color-accent)] hover:bg-[var(--color-accent)]/25"
            title={locale === 'zh' ? '清除筛选' : 'Clear filter'}
          >
            {placeLabel}
            <span aria-hidden="true">×</span>
          </button>
        </div>
      )}

      <div
        role="group"
        aria-label={locale === 'zh' ? '活动年份' : 'Activity year'}
        className="mb-3 flex flex-wrap items-center gap-2"
      >
        <button
          aria-pressed={year === null}
          onClick={() => {
            onSelectActivity?.(null);
            setYear(null);
            setPage(0);
          }}
          className={`rounded-full px-3 py-1 text-xs font-medium ${year === null ? 'bg-[var(--color-accent)] text-[var(--color-on-accent)]' : 'bg-[var(--color-border)] text-[var(--color-muted)] hover:text-[var(--color-text)]'}`}
        >
          {t('all')}
        </button>
        {years.map((y, index) => (
          <button
            key={y}
            aria-pressed={year === y}
            onClick={() => {
              onSelectActivity?.(null);
              setYear(y);
              setPage(0);
            }}
            className={`rounded-full px-3 py-1 text-xs font-medium ${
              index >= MOBILE_VISIBLE_YEARS && !yearsExpanded
                ? 'hidden sm:inline-flex'
                : 'inline-flex'
            } ${year === y ? 'bg-[var(--color-accent)] text-[var(--color-on-accent)]' : 'bg-[var(--color-border)] text-[var(--color-muted)] hover:text-[var(--color-text)]'}`}
          >
            {y}
          </button>
        ))}
        {foldedSelectedYear !== null && !yearsExpanded && (
          <button
            onClick={() => {
              onSelectActivity?.(null);
              setYear(foldedSelectedYear);
              setPage(0);
            }}
            className="inline-flex rounded-full bg-[var(--color-accent)] px-3 py-1 text-xs font-medium text-[var(--color-on-accent)] sm:hidden"
          >
            {foldedSelectedYear}
          </button>
        )}
        {years.length > MOBILE_VISIBLE_YEARS && (
          <button
            type="button"
            onClick={() => setYearsExpanded((value) => !value)}
            aria-expanded={yearsExpanded}
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-[var(--color-muted)] hover:text-[var(--color-text)] sm:hidden"
          >
            {yearsExpanded
              ? locale === 'zh'
                ? '收起'
                : 'Less'
              : locale === 'zh'
                ? '更多'
                : 'More'}
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${yearsExpanded ? 'rotate-180' : ''}`}
            />
          </button>
        )}
      </div>

      <div
        role="group"
        aria-label={locale === 'zh' ? '距离筛选' : 'Distance filter'}
        className="mb-5 flex flex-wrap items-center gap-2"
      >
        {(
          [
            ['all', t('all')],
            ['10', locale === 'zh' ? '10公里+' : '10km+'],
            ['20', locale === 'zh' ? '20公里+' : '20km+'],
            ['40', locale === 'zh' ? '40公里+' : '40km+'],
          ] as [DistanceFilter, string][]
        ).map(([val, label]) => (
          <button
            key={val}
            aria-pressed={distFilter === val}
            onClick={() => {
              onSelectActivity?.(null);
              setDistFilter(val);
              setPage(0);
            }}
            className={`rounded-full px-3 py-1 text-xs font-medium ${distFilter === val ? 'bg-[var(--color-accent)] text-[var(--color-on-accent)]' : 'bg-[var(--color-border)] text-[var(--color-muted)] hover:text-[var(--color-text)]'}`}
          >
            {label}
          </button>
        ))}
      </div>

      <p className="table-scroll-hint mb-2 text-xs text-[var(--color-muted)]">
        {locale === 'zh'
          ? '左右滑动查看更多数据，点击记录查看路线'
          : 'Swipe for more details; select a run to view its route'}
      </p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-0 text-sm sm:min-w-[640px]">
          <thead>
            <tr className="border-b border-[var(--color-border)] text-left whitespace-nowrap text-[var(--color-muted)]">
              <th className="pb-3 font-medium">
                <span className="inline-flex items-center gap-1">
                  <HeaderIcon kind="date" />
                  {t('date')}
                </span>
              </th>
              <th className="hidden pb-3 font-medium sm:table-cell">
                <span className="inline-flex items-center gap-1">
                  <HeaderIcon kind="type" />
                  {t('type')}
                </span>
              </th>
              <th className="pb-3 font-medium">
                <span className="inline-flex items-center gap-1">
                  <HeaderIcon kind="name" />
                  {t('name')}
                </span>
              </th>
              <th className="pb-3 font-medium">
                <span className="inline-flex items-center gap-1">
                  <HeaderIcon kind="distance" />
                  {t('distance')}
                </span>
              </th>
              <th className="hidden pb-3 font-medium sm:table-cell">
                <span className="inline-flex items-center gap-1">
                  <HeaderIcon kind="duration" />
                  {t('duration')}
                </span>
              </th>
              <th className="pb-3 font-medium">
                <span className="inline-flex items-center gap-1">
                  <HeaderIcon kind="pace" />
                  {t('pace')}
                </span>
              </th>
              <th className="hidden pb-3 font-medium sm:table-cell">
                <span className="inline-flex items-center gap-1">
                  <HeaderIcon kind="hr" />
                  {t('hr')}
                </span>
              </th>
            </tr>
          </thead>
          <tbody>
            {!pageData.length && (
              <tr>
                <td
                  colSpan={7}
                  className="py-10 text-center text-[var(--color-muted)]"
                >
                  {locale === 'zh'
                    ? '没有符合筛选条件的活动'
                    : 'No activities match these filters'}
                </td>
              </tr>
            )}
            {pageData.map((a) => {
              const points = renderTrackSVG(a.summary_polyline, 28);
              return (
                <tr
                  key={a.run_id}
                  tabIndex={onSelectActivity ? 0 : undefined}
                  aria-selected={selectedActivity?.run_id === a.run_id}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      onSelectActivity?.(
                        selectedActivity?.run_id === a.run_id ? null : a
                      );
                    }
                  }}
                  onClick={() =>
                    onSelectActivity?.(
                      selectedActivity?.run_id === a.run_id ? null : a
                    )
                  }
                  className={`cursor-pointer border-b border-[var(--color-border)]/30 transition-colors ${
                    selectedActivity?.run_id === a.run_id
                      ? 'border-l-2 border-l-[var(--color-accent)] bg-[var(--color-accent)]/10'
                      : 'hover:bg-[var(--color-bg)]'
                  }`}
                >
                  <td className="py-3 text-[var(--color-muted)]">
                    <div className="flex items-center gap-2 whitespace-nowrap">
                      <span className="hidden tabular-nums sm:inline">
                        {a.start_date_local.slice(0, 16).replace('T', ' ')}
                      </span>
                      <span className="tabular-nums sm:hidden">
                        {a.start_date_local.slice(5, 10)}
                      </span>
                      <span className="hidden h-7 w-7 shrink-0 items-center justify-center sm:inline-flex">
                        {points ? (
                          <svg
                            width={28}
                            height={28}
                            viewBox="0 0 28 28"
                            className="rounded bg-[var(--color-border)]/25"
                            aria-hidden="true"
                          >
                            <polyline
                              points={points}
                              fill="none"
                              stroke={sportColor(a.type)}
                              strokeWidth={1.5}
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        ) : null}
                      </span>
                    </div>
                  </td>
                  <td className="hidden py-3 sm:table-cell">
                    <span className="text-[var(--color-muted)]">
                      {typeIcon(a.type)} {sportLabel(a.type, locale)}
                    </span>
                  </td>
                  <td className="max-w-[7.5rem] truncate py-3 sm:max-w-none">
                    <span className="mr-1 sm:hidden">{typeIcon(a.type)}</span>
                    {a.name || sportLabel(a.type, locale)}
                  </td>
                  <td className="py-3 font-mono font-medium whitespace-nowrap">
                    {a.distance > 0 ? (
                      <>
                        {(a.distance / 1000).toFixed(1)}
                        <span className="ml-1 text-xs font-normal text-[var(--color-muted)]">
                          {locale === 'zh' ? '公里' : 'km'}
                        </span>
                      </>
                    ) : (
                      <span className="text-[var(--color-muted)]">--</span>
                    )}
                  </td>
                  <td className="hidden py-3 text-[var(--color-muted)] sm:table-cell">
                    {formatDuration(a.moving_time, locale)}
                  </td>
                  <td className="py-3 whitespace-nowrap text-[var(--color-muted)]">
                    {a.average_speed > 0
                      ? toSportFilter(a.type) === 'Run' ||
                        toSportFilter(a.type) === 'Hike' ||
                        toSportFilter(a.type) === 'Walk'
                        ? formatPace(a.average_speed)
                        : `${(a.average_speed * 3.6).toFixed(1)}${locale === 'zh' ? '公里/时' : ' km/h'}`
                      : '--'}
                  </td>
                  <td className="hidden py-3 text-[var(--color-muted)] sm:table-cell">
                    {a.average_heartrate
                      ? Math.round(a.average_heartrate)
                      : '--'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-[var(--color-border)] pt-4">
        <button
          aria-label={
            locale === 'zh' ? '上一页活动' : 'Previous activities page'
          }
          onClick={() => setPage((p) => Math.max(0, p - 1))}
          disabled={page === 0}
          className="text-[var(--color-muted)] transition-colors hover:text-[var(--color-text)] disabled:opacity-30"
        >
          ←
        </button>
        <span className="text-sm text-[var(--color-muted)]">
          {t('page')} {totalPages ? page + 1 : 0} {t('pageOf')} {totalPages}{' '}
          {t('pages')}
        </span>
        <button
          aria-label={locale === 'zh' ? '下一页活动' : 'Next activities page'}
          onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
          disabled={page >= totalPages - 1}
          className="text-[var(--color-muted)] transition-colors hover:text-[var(--color-text)] disabled:opacity-30"
        >
          →
        </button>
      </div>
    </div>
  );
}
