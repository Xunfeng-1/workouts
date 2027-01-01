import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { Footprints, Bike, Mountain, Dumbbell } from 'lucide-react';
import * as polyline from '@mapbox/polyline';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import type { Activity } from '../types';
import { parseMovingTime, formatPace } from '../hooks/useActivities';
import { useLocale } from '../hooks/useLocale';
import { MAPBOX_TOKEN } from '../config';
import { toSportFilter } from '../core/sport';

interface MarathonPageProps {
  activities: Activity[];
  dark?: boolean;
  onBack: () => void;
  onSelectActivity?: (a: Activity | null) => void;
}

// Long-distance milestone thresholds (km) per sport type.
const THRESHOLDS: {
  type: string;
  km: number;
  zh: string;
  en: string;
  color: string;
}[] = [
  {
    type: 'Run',
    km: 21,
    zh: '跑步 21公里+',
    en: 'Run 21km+',
    color: '#f97316',
  },
  {
    type: 'Ride',
    km: 40,
    zh: '骑行 40公里+',
    en: 'Ride 40km+',
    color: '#3b82f6',
  },
  {
    type: 'Hike',
    km: 10,
    zh: '徒步 10公里+',
    en: 'Hike 10km+',
    color: '#22c55e',
  },
  {
    type: 'Walk',
    km: 10,
    zh: '步行 10公里+',
    en: 'Walk 10km+',
    color: '#84cc16',
  },
];

function typeColor(type: string): string {
  return (
    THRESHOLDS.find((t) => t.type === (toSportFilter(type) ?? type))?.color ??
    'var(--color-accent)'
  );
}

function TypeIcon({
  type,
  className = 'w-3.5 h-3.5',
  style,
}: {
  type: string;
  className?: string;
  style?: CSSProperties;
}) {
  const sport = toSportFilter(type);
  const Icon =
    sport === 'Run'
      ? Footprints
      : sport === 'Ride'
        ? Bike
        : sport === 'Hike' || sport === 'Walk'
          ? Mountain
          : Dumbbell;
  return (
    <Icon
      className={className}
      style={style}
      strokeWidth={2}
      aria-hidden="true"
    />
  );
}

function renderTrackSVG(summaryPolyline: string, size = 120): string {
  try {
    const coords = polyline.decode(summaryPolyline);
    if (coords.length < 2) return '';
    const lats = coords.map((c) => c[0]);
    const lngs = coords.map((c) => c[1]);
    const minLat = Math.min(...lats),
      maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs),
      maxLng = Math.max(...lngs);
    const latRange = maxLat - minLat || 0.001;
    const lngRange = maxLng - minLng || 0.001;
    const pad = 8;
    const scale = Math.min(
      (size - pad * 2) / lngRange,
      (size - pad * 2) / latRange
    );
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

function fmtDate(a: Activity, locale: string): string {
  return new Date(a.start_date_local).toLocaleDateString(
    locale === 'zh' ? 'zh-CN' : 'en-US',
    {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }
  );
}

// Fullscreen-ish map modal showing a single track.
function TrackMapModal({
  activity,
  dark,
  onClose,
}: {
  activity: Activity;
  dark?: boolean;
  onClose: () => void;
}) {
  const { locale } = useLocale();
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const style =
    dark !== false
      ? 'mapbox://styles/mapbox/dark-v11'
      : 'mapbox://styles/mapbox/light-v11';

  const [mapError, setMapError] = useState<string | null>(null);

  useEffect(() => {
    if (!mapContainer.current) return;
    if (!MAPBOX_TOKEN) {
      setMapError(
        locale === 'zh'
          ? '未配置 Mapbox token，无法加载地图'
          : 'Mapbox token is missing, so the map cannot load'
      );
      return;
    }
    setMapError(null);
    mapboxgl.accessToken = MAPBOX_TOKEN;
    let created: mapboxgl.Map | null = null;
    try {
      created = new mapboxgl.Map({
        container: mapContainer.current,
        style,
        center: [108, 35],
        zoom: 4,
      });
    } catch {
      setMapError(
        locale === 'zh'
          ? '地图加载失败，请检查 Mapbox token 或网络'
          : 'Failed to load the map. Check the Mapbox token or network.'
      );
      return;
    }
    const m = created;
    m.addControl(new mapboxgl.NavigationControl(), 'top-right');
    map.current = m;
    m.on('load', () => {
      if (!activity.summary_polyline) return;
      const coords = polyline
        .decode(activity.summary_polyline)
        .map(([lat, lng]) => [lng, lat] as [number, number]);
      m.addSource('route', {
        type: 'geojson',
        data: {
          type: 'Feature',
          properties: {},
          geometry: { type: 'LineString', coordinates: coords },
        },
      });
      m.addLayer({
        id: 'route',
        type: 'line',
        source: 'route',
        paint: {
          'line-color': typeColor(activity.type),
          'line-width': 3,
          'line-opacity': 0.95,
        },
      });
      const bounds = new mapboxgl.LngLatBounds();
      coords.forEach((c) => bounds.extend(c));
      m.fitBounds(bounds, { padding: 60, maxZoom: 14 });
    });
    return () => {
      m.remove();
      map.current = null;
    };
  }, [activity, locale, style]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex h-[80vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--color-border)] px-4 py-3">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-[var(--color-text)]">
              <TypeIcon
                type={activity.type}
                className="h-4 w-4"
                style={{ color: typeColor(activity.type) }}
              />{' '}
              {activity.name || activity.type}
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--color-muted)]">
              {fmtDate(activity, locale)} ·{' '}
              {(activity.distance / 1000).toFixed(2)}{' '}
              {locale === 'zh' ? '公里' : 'km'}
            </p>
          </div>
          <button
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded text-[var(--color-muted)] hover:text-[var(--color-text)]"
            aria-label={locale === 'zh' ? '关闭' : 'Close'}
          >
            <svg
              className="h-4 w-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>
        <div className="relative flex-1" ref={mapContainer}>
          {mapError && (
            <div className="absolute inset-0 flex items-center justify-center p-4 text-center text-sm text-[var(--color-muted)]">
              {mapError}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function MarathonPage({
  activities,
  dark,
  onBack,
  onSelectActivity,
}: MarathonPageProps) {
  const { locale } = useLocale();
  const [selected, setSelected] = useState<Activity | null>(null);
  const [typeFilter, setTypeFilter] = useState<string | null>(null);

  // Long-distance activities by per-type threshold.
  const longActs = useMemo(() => {
    return activities
      .filter((a) => {
        const sport = toSportFilter(a.type);
        const t = THRESHOLDS.find((x) => x.type === sport);
        if (!t) return false;
        return (
          a.distance / 1000 >= t.km &&
          !!a.summary_polyline &&
          a.summary_polyline.length > 20
        );
      })
      .sort(
        (a, b) =>
          new Date(b.start_date_local).getTime() -
          new Date(a.start_date_local).getTime()
      );
  }, [activities]);

  const filtered = typeFilter
    ? longActs.filter((a) => toSportFilter(a.type) === typeFilter)
    : longActs;

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const a of longActs) {
      const sport = toSportFilter(a.type);
      if (sport) c[sport] = (c[sport] ?? 0) + 1;
    }
    return c;
  }, [longActs]);

  const presentTypes = THRESHOLDS.filter((t) => (counts[t.type] ?? 0) > 0);

  return (
    <div className="mx-auto max-w-[1400px] px-3 py-4 sm:px-6 sm:py-6">
      {/* Top bar */}
      <div className="mb-5 flex items-center gap-4">
        <button
          onClick={onBack}
          className="hidden shrink-0 items-center gap-1.5 text-sm text-[var(--color-muted)] transition-colors hover:text-[var(--color-text)] lg:flex"
        >
          <svg
            className="h-4 w-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M10 19l-7-7m0 0l7-7m-7 7h18"
            />
          </svg>
          {locale === 'zh' ? '返回' : 'Back'}
        </button>
        <h1 className="shrink-0 text-lg font-bold">
          {locale === 'zh' ? '纪念' : 'Memory'}
        </h1>
        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-muted)]">
          {THRESHOLDS.map((t) => (
            <span
              key={t.type}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--color-border)] px-2 py-0.5"
            >
              <TypeIcon type={t.type} style={{ color: t.color }} />
              {locale === 'zh' ? t.zh : t.en}
            </span>
          ))}
        </div>
      </div>

      {/* Type filter chips */}
      {presentTypes.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <button
            onClick={() => setTypeFilter(null)}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition-all ${typeFilter === null ? 'border-transparent bg-[var(--color-accent)] text-white' : 'border-[var(--color-border)] text-[var(--color-muted)] hover:text-[var(--color-text)]'}`}
          >
            {locale === 'zh' ? '全部' : 'All'} · {longActs.length}
          </button>
          {presentTypes.map((t) => (
            <button
              key={t.type}
              onClick={() =>
                setTypeFilter(typeFilter === t.type ? null : t.type)
              }
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-all ${typeFilter === t.type ? 'border-transparent text-white' : 'border-[var(--color-border)] text-[var(--color-muted)] hover:text-[var(--color-text)]'}`}
              style={typeFilter === t.type ? { backgroundColor: t.color } : {}}
            >
              <span className="inline-flex items-center gap-1">
                <TypeIcon
                  type={t.type}
                  style={{ color: typeFilter === t.type ? '#fff' : t.color }}
                />
                {locale === 'zh'
                  ? t.type === 'Run'
                    ? '跑步'
                    : t.type === 'Ride'
                      ? '骑行'
                      : t.type === 'Walk'
                        ? '步行'
                        : '徒步'
                  : t.type}{' '}
                · {counts[t.type]}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Cards */}
      {filtered.length === 0 ? (
        <p className="py-12 text-center text-sm text-[var(--color-muted)]">
          {locale === 'zh'
            ? '暂无长距离记录'
            : 'No long-distance activities yet'}
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((a) => {
            const points = renderTrackSVG(a.summary_polyline!, 120);
            const isRun = toSportFilter(a.type) === 'Run';
            return (
              <button
                key={a.run_id}
                onClick={() => {
                  setSelected(a);
                  onSelectActivity?.(a);
                }}
                className="group rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-3 text-left transition-all hover:border-[var(--color-accent)]/60 hover:shadow-lg"
              >
                <div className="relative flex h-[120px] items-center justify-center overflow-hidden rounded-lg bg-[var(--color-bg)]">
                  {/* Map-like backdrop: grid texture + soft vignette */}
                  <svg
                    width={120}
                    height={120}
                    viewBox="0 0 120 120"
                    className="absolute inset-0"
                    aria-hidden="true"
                  >
                    <defs>
                      <pattern
                        id={`grid-${a.run_id}`}
                        width="12"
                        height="12"
                        patternUnits="userSpaceOnUse"
                      >
                        <path
                          d="M12 0H0V12"
                          fill="none"
                          stroke="var(--color-border)"
                          strokeWidth="0.5"
                          opacity="0.5"
                        />
                      </pattern>
                    </defs>
                    <rect
                      width="120"
                      height="120"
                      fill={`url(#grid-${a.run_id})`}
                    />
                  </svg>
                  <svg
                    width={120}
                    height={120}
                    viewBox="0 0 120 120"
                    className="relative"
                    aria-hidden="true"
                  >
                    {points && (
                      <>
                        <polyline
                          points={points}
                          fill="none"
                          stroke={typeColor(a.type)}
                          strokeWidth={4}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          opacity={0.18}
                        />
                        <polyline
                          points={points}
                          fill="none"
                          stroke={typeColor(a.type)}
                          strokeWidth={2}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </>
                    )}
                  </svg>
                  <span
                    className="absolute top-1.5 left-1.5 inline-flex items-center justify-center"
                    style={{ color: typeColor(a.type) }}
                  >
                    <TypeIcon type={a.type} className="h-4 w-4" />
                  </span>
                </div>
                <div className="mt-2.5">
                  <p className="truncate text-sm font-semibold text-[var(--color-text)]">
                    {a.name || a.type}
                  </p>
                  <div className="mt-1 flex items-center justify-between text-xs">
                    <span className="font-mono font-bold text-[var(--color-text)]">
                      {(a.distance / 1000).toFixed(isRun ? 2 : 1)}{' '}
                      <span className="font-normal text-[var(--color-muted)]">
                        {locale === 'zh' ? '公里' : 'km'}
                      </span>
                    </span>
                    <span className="text-[var(--color-muted)]">
                      {isRun
                        ? formatPace(a.average_speed)
                        : `${(a.average_speed * 3.6).toFixed(1)} ${locale === 'zh' ? '公里/小时' : 'km/h'}`}
                    </span>
                  </div>
                  <p className="mt-1 flex items-center justify-between text-[10px] text-[var(--color-muted)]">
                    <span>{fmtDate(a, locale)}</span>
                    <span>
                      {locale === 'zh'
                        ? `${Math.floor(parseMovingTime(a.moving_time) / 3600)} 小时 ${Math.floor((parseMovingTime(a.moving_time) % 3600) / 60)} 分钟`
                        : `${Math.floor(parseMovingTime(a.moving_time) / 3600)}h ${Math.floor((parseMovingTime(a.moving_time) % 3600) / 60)}m`}
                    </span>
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {selected && (
        <TrackMapModal
          activity={selected}
          dark={dark}
          onClose={() => {
            setSelected(null);
            onSelectActivity?.(null);
          }}
        />
      )}
    </div>
  );
}
