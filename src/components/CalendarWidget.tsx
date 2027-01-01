import { useMemo, useState } from 'react';
import * as polyline from '@mapbox/polyline';
import {
  Bike,
  Dumbbell,
  Footprints,
  Mountain,
  PersonWalking,
  Waves,
} from 'lucide-react';
import type { Activity } from '../types';
import {
  formatDistance,
  formatDuration,
  formatPace,
} from '../hooks/useActivities';
import { sportColor, sportLabel, toSportFilter } from '../core/sport';
import { useLocale } from '../hooks/useLocale';

interface CalendarWidgetProps {
  activities: Activity[];
  selectedActivity?: Activity | null;
  onSelectActivity: (activity: Activity | null) => void;
}

function renderTrackSVG(
  summaryPolyline: string,
  width: number,
  height: number
): string {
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
    const pad = 4;
    const scale = Math.min(
      (width - pad * 2) / lngRange,
      (height - pad * 2) / latRange
    );
    const offsetX = (width - lngRange * scale) / 2;
    const offsetY = (height - latRange * scale) / 2;
    return coords
      .map(([lat, lng]) => {
        const x = (lng - minLng) * scale + offsetX;
        const y = height - ((lat - minLat) * scale + offsetY);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  } catch {
    return '';
  }
}

function sportIcon(type: string) {
  const sport = toSportFilter(type);
  if (sport === 'Run') return Footprints;
  if (sport === 'Ride') return Bike;
  if (sport === 'Hike') return Mountain;
  if (sport === 'Walk') return PersonWalking;
  if (sport === 'Swim') return Waves;
  return Dumbbell;
}

function TypeGlyph({ type, size = 18 }: { type: string; size?: number }) {
  const Icon = sportIcon(type);
  return (
    <Icon
      size={size}
      strokeWidth={2}
      style={{ color: sportColor(type) }}
      aria-hidden="true"
    />
  );
}

export function CalendarWidget({
  activities,
  selectedActivity,
  onSelectActivity,
}: CalendarWidgetProps) {
  const { locale } = useLocale();
  const zh = locale === 'zh';
  const [today] = useState(() => new Date());
  const latest = useMemo(
    () =>
      activities.reduce(
        (last, a) => (a.start_date_local > last ? a.start_date_local : last),
        ''
      ),
    [activities]
  );
  const initial = selectedActivity?.start_date_local || latest;
  const [month, setMonth] = useState(() => {
    const date = initial ? new Date(initial) : today;
    return new Date(date.getFullYear(), date.getMonth(), 1);
  });
  const [day, setDay] = useState<number | null>(() =>
    selectedActivity
      ? new Date(selectedActivity.start_date_local).getDate()
      : null
  );
  const [hoverInfo, setHoverInfo] = useState<{
    x: number;
    y: number;
    activities: Activity[];
  } | null>(null);
  const [previousSelection, setPreviousSelection] = useState(
    selectedActivity?.run_id
  );
  if (previousSelection !== selectedActivity?.run_id) {
    setPreviousSelection(selectedActivity?.run_id);
    if (selectedActivity) {
      const date = new Date(selectedActivity.start_date_local);
      setMonth(new Date(date.getFullYear(), date.getMonth(), 1));
      setDay(date.getDate());
    }
  }
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const byDay = useMemo(() => {
    const result = new Map<number, Activity[]>();
    for (const activity of activities) {
      const date = new Date(activity.start_date_local);
      if (date.getFullYear() === year && date.getMonth() === monthIndex) {
        const list = result.get(date.getDate()) ?? [];
        list.push(activity);
        result.set(date.getDate(), list);
      }
    }
    for (const list of result.values())
      list.sort((a, b) => a.start_date_local.localeCompare(b.start_date_local));
    return result;
  }, [activities, year, monthIndex]);
  const monthActivities = [...byDay.values()].flat();
  const distance = monthActivities.reduce((sum, a) => sum + a.distance, 0);
  const offset = (month.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const dayActivities = day === null ? [] : (byDay.get(day) ?? []);
  const moveMonth = (delta: number) => {
    setMonth(new Date(year, monthIndex + delta, 1));
    setDay(null);
  };
  const goToDate = (date: Date) => {
    setMonth(new Date(date.getFullYear(), date.getMonth(), 1));
    setDay(null);
  };
  const monthLabel = month.toLocaleDateString(zh ? 'zh-CN' : 'en-US', {
    year: 'numeric',
    month: 'long',
  });

  const dayTrack = (list: Activity[]) => {
    let best: Activity | null = null;
    for (const activity of list) {
      if (
        activity.summary_polyline &&
        activity.summary_polyline.length > 20 &&
        (!best || activity.distance > best.distance)
      ) {
        best = activity;
      }
    }
    return best;
  };

  return (
    <section
      aria-label={zh ? '活动日历' : 'Activity calendar'}
      className="w-full min-w-0 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-4"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">{monthLabel}</h2>
        <div className="flex items-center gap-1">
          <button
            className="rounded px-2 text-sm"
            onClick={() => moveMonth(-1)}
            aria-label={zh ? '上个月' : 'Previous month'}
          >
            ←
          </button>
          <button
            className="rounded px-2 text-sm"
            onClick={() => moveMonth(1)}
            aria-label={zh ? '下个月' : 'Next month'}
          >
            →
          </button>
        </div>
      </div>
      <div className="mb-3 flex items-center gap-2 text-xs text-[var(--color-muted)]">
        <span className="mr-auto">
          {monthActivities.length} {zh ? '次活动' : 'activities'} ·{' '}
          {formatDistance(distance)} {zh ? '公里' : 'km'}
        </span>
        <button
          className="rounded px-2 hover:bg-[var(--color-bg)]"
          onClick={() => goToDate(today)}
        >
          {zh ? '本月' : 'This month'}
        </button>
        {latest && (
          <button
            className="rounded px-2 hover:bg-[var(--color-bg)]"
            onClick={() => goToDate(new Date(latest))}
          >
            {zh ? '最近活动' : 'Latest'}
          </button>
        )}
      </div>
      <div className="mb-1 grid grid-cols-7 text-center text-xs text-[var(--color-muted)]">
        {(zh
          ? ['一', '二', '三', '四', '五', '六', '日']
          : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
        ).map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: 42 }, (_, i) => {
          const number = i - offset + 1;
          if (number < 1 || number > daysInMonth)
            return <span key={i} className="h-9" />;
          const list = byDay.get(number) ?? [];
          const km = list.reduce((sum, a) => sum + a.distance, 0) / 1000;
          const track = dayTrack(list);
          const points = track?.summary_polyline
            ? renderTrackSVG(track.summary_polyline, 28, 28)
            : '';
          return (
            <button
              key={i}
              type="button"
              disabled={!list.length}
              aria-pressed={day === number}
              aria-label={`${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(number).padStart(2, '0')} · ${list.length} ${zh ? '次活动' : 'activities'} · ${km.toFixed(1)} km`}
              className={`calendar-day relative flex h-9 flex-col items-center justify-center rounded-md text-xs ${list.length ? 'bg-[var(--color-accent)]/15 text-[var(--color-accent)] hover:bg-[var(--color-accent)]/30' : 'text-[var(--color-muted)]'} ${day === number ? 'ring-2 ring-[var(--color-accent)]' : ''}`}
              onClick={() => {
                setDay(number);
                if (list.length === 1) onSelectActivity(list[0]);
              }}
              onMouseEnter={(event) => {
                if (!list.length) return;
                const rect = event.currentTarget.getBoundingClientRect();
                setHoverInfo({
                  x: rect.left + rect.width / 2,
                  y: rect.top,
                  activities: list,
                });
              }}
              onMouseLeave={() => setHoverInfo(null)}
            >
              {points ? (
                <svg
                  width={22}
                  height={22}
                  viewBox="0 0 28 28"
                  aria-hidden="true"
                >
                  <polyline
                    points={points}
                    fill="none"
                    stroke={sportColor(track!.type)}
                    strokeWidth={1.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              ) : list.length > 0 ? (
                <TypeGlyph type={list[0].type} size={16} />
              ) : (
                <span>{number}</span>
              )}
            </button>
          );
        })}
      </div>
      {hoverInfo && hoverInfo.activities.length > 0 && (
        <div
          className="pointer-events-none fixed z-50 max-w-[240px] min-w-[170px] rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] p-2 shadow-lg"
          style={{
            left: hoverInfo.x,
            top: hoverInfo.y,
            transform: 'translate(-50%, calc(-100% - 8px))',
          }}
        >
          <div className="mb-1 border-b border-[var(--color-border)]/60 px-1 pb-1 text-[10px] font-medium text-[var(--color-muted)]">
            {new Date(
              hoverInfo.activities[0].start_date_local
            ).toLocaleDateString(zh ? 'zh-CN' : 'en-US', {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
            })}
          </div>
          <div className="space-y-1.5">
            {hoverInfo.activities.map((activity) => (
              <div
                key={activity.run_id}
                className="flex items-start gap-1.5 text-[11px]"
              >
                <span className="mt-0.5 shrink-0">
                  <TypeGlyph type={activity.type} size={13} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-[var(--color-text)]">
                    {activity.name || sportLabel(activity.type, locale)}
                  </p>
                  <p className="flex flex-wrap items-center gap-1.5 text-[10px] text-[var(--color-muted)]">
                    <span>{sportLabel(activity.type, locale)}</span>
                    {activity.distance > 0 && (
                      <span className="font-mono">
                        {(activity.distance / 1000).toFixed(1)}{' '}
                        {zh ? '公里' : 'km'}
                      </span>
                    )}
                    <span>{formatDuration(activity.moving_time, locale)}</span>
                    {toSportFilter(activity.type) === 'Run' &&
                      activity.average_speed > 0 && (
                        <span className="font-mono">
                          {formatPace(activity.average_speed)}
                        </span>
                      )}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      {day !== null && dayActivities.length > 0 && (
        <div className="mt-3 space-y-1 border-t border-[var(--color-border)] pt-3">
          <p className="mb-2 text-xs text-[var(--color-muted)]">
            {monthIndex + 1}/{day} ·{' '}
            {zh ? '选择活动查看路线' : 'Select an activity to view its route'}
          </p>
          {dayActivities.map((activity) => (
            <button
              key={activity.run_id}
              aria-pressed={selectedActivity?.run_id === activity.run_id}
              className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-2 text-left text-xs hover:bg-[var(--color-bg)] aria-pressed:bg-[var(--color-accent)]/10"
              onClick={() => onSelectActivity(activity)}
            >
              <span className="min-w-0 truncate">
                {activity.start_date_local.slice(11, 16)} · {activity.name}
              </span>
              <span className="shrink-0 font-mono">
                {(activity.distance / 1000).toFixed(1)} {zh ? '公里' : 'km'}
              </span>
            </button>
          ))}
        </div>
      )}
      {!monthActivities.length && (
        <p className="mt-3 text-center text-xs text-[var(--color-muted)]">
          {zh ? '本月没有活动' : 'No activities this month'}
        </p>
      )}
    </section>
  );
}
