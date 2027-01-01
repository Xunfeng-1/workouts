import { useEffect, useRef, useState } from 'react';
import {
  Bike,
  Filter,
  Footprints,
  House,
  LayoutGrid,
  Medal,
  Mountain,
  PersonStanding,
  Route,
  Waves,
  Dumbbell,
} from 'lucide-react';
import type { Activity, SportFilter } from '../types';
import { toSportFilter } from '../core/sport';
import { useLocale } from '../hooks/useLocale';

type Page = 'home' | 'tracks' | 'summary' | 'memory' | 'share';

interface HeaderProps {
  typeFilters: SportFilter[];
  setTypeFilters: (filters: SportFilter[]) => void;
  dark: boolean;
  toggleTheme: () => void;
  activities: Activity[];
  page: Page;
  onNavigate: (page: Page) => void;
}

function SportFilterDropdown({
  typeFilters,
  setTypeFilters,
  tabs,
}: {
  typeFilters: SportFilter[];
  setTypeFilters: (filters: SportFilter[]) => void;
  tabs: {
    label: string;
    value: SportFilter;
    icon: typeof Footprints;
    color: string;
  }[];
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(event: MouseEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const active = (value: SportFilter) => typeFilters.includes(value);
  const allActive = typeFilters.filter((value) => value !== 'all').length === 0;
  const selectedTabs = tabs.filter(
    (tab) => tab.value !== 'all' && active(tab.value)
  );
  const triggerLabel = allActive
    ? (tabs.find((tab) => tab.value === 'all')?.label ?? 'All')
    : selectedTabs.map((tab) => tab.label).join(', ');
  const allTab = tabs.find((tab) => tab.value === 'all');
  const singleTab =
    !allActive && selectedTabs.length === 1 ? selectedTabs[0] : null;
  const TriggerIcon = allActive
    ? (allTab?.icon ?? Filter)
    : singleTab
      ? singleTab.icon
      : Filter;
  const triggerColor = allActive
    ? 'var(--color-accent)'
    : singleTab
      ? singleTab.color
      : undefined;

  const toggle = (value: SportFilter) => {
    if (value === 'all') {
      setTypeFilters(['all']);
      return;
    }
    const concrete = typeFilters.filter((item) => item !== 'all');
    const next = concrete.includes(value)
      ? concrete.filter((item) => item !== value)
      : [...concrete, value];
    setTypeFilters(next.length === 0 ? ['all'] : next);
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
          open
            ? 'text-[var(--color-accent)]'
            : 'text-[var(--color-muted)] hover:text-[var(--color-text)]'
        }`}
        title={triggerLabel}
        aria-label={triggerLabel}
        aria-expanded={open}
      >
        <TriggerIcon
          className="h-4 w-4"
          strokeWidth={2}
          style={{ color: triggerColor }}
        />
      </button>
      {open && (
        <div className="absolute top-10 right-0 z-50 w-40 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] py-1 shadow-lg">
          {tabs.map((tab) => {
            const checked = tab.value === 'all' ? allActive : active(tab.value);
            const Icon = tab.icon;
            return (
              <button
                type="button"
                key={tab.value}
                onClick={() => {
                  toggle(tab.value);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-sm transition-colors ${
                  checked
                    ? 'font-medium'
                    : 'text-[var(--color-text)] hover:bg-[var(--color-border)]/40'
                }`}
                style={checked ? { color: tab.color } : undefined}
              >
                <span className="flex items-center gap-2">
                  <Icon
                    className="h-4 w-4 shrink-0"
                    style={{ color: tab.color }}
                  />
                  {tab.label}
                </span>
                {checked && (
                  <svg
                    className="h-3.5 w-3.5 shrink-0"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2.5}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function Header({
  typeFilters,
  setTypeFilters,
  dark,
  toggleTheme,
  activities,
  page,
  onNavigate,
}: HeaderProps) {
  const { locale, setLocale, t } = useLocale();
  const existingSports = new Set(
    activities
      .map((activity) => toSportFilter(activity.type))
      .filter((sport): sport is Exclude<SportFilter, 'all'> => sport !== null)
  );

  const allTabs: {
    label: string;
    value: SportFilter;
    icon: typeof Footprints;
    color: string;
  }[] = [
    {
      label: t('all'),
      value: 'all',
      icon: LayoutGrid,
      color: 'var(--color-accent)',
    },
    { label: t('run'), value: 'Run', icon: Footprints, color: '#f97316' },
    { label: t('ride'), value: 'Ride', icon: Bike, color: '#3b82f6' },
    { label: t('hike'), value: 'Hike', icon: Mountain, color: '#22c55e' },
    { label: t('walk'), value: 'Walk', icon: PersonStanding, color: '#84cc16' },
    { label: t('swim'), value: 'Swim', icon: Waves, color: '#06b6d4' },
    { label: t('gym'), value: 'Gym', icon: Dumbbell, color: '#c026d3' },
  ];
  const tabs = allTabs.filter(
    (tab) => tab.value === 'all' || existingSports.has(tab.value)
  );

  const navItems: { label: string; page: Page }[] = [
    { label: t('home'), page: 'home' },
    { label: t('tracks'), page: 'tracks' },
    { label: t('memory'), page: 'memory' },
    { label: t('summary'), page: 'summary' },
  ];
  const mobileNavItems: {
    label: string;
    page: Page;
    Icon: typeof House;
  }[] = [
    { label: t('home'), page: 'home', Icon: House },
    { label: t('tracks'), page: 'tracks', Icon: Route },
    { label: t('memory'), page: 'memory', Icon: Medal },
    { label: t('summary'), page: 'summary', Icon: LayoutGrid },
  ];

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-[var(--color-border)] bg-[var(--color-bg)]/70 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              aria-label={
                locale === 'zh' ? '回到运动看板' : 'Back to dashboard'
              }
              title={locale === 'zh' ? '回到运动看板' : 'Back to dashboard'}
              className="cursor-pointer border-0 bg-transparent p-0 text-lg font-bold text-[var(--color-text)] sm:text-xl"
            >
              Xunfeng <span className="text-[var(--color-run)]">的运动</span>
            </button>
            <a
              href="https://xunfeng-1.github.io"
              className="text-sm text-[var(--color-muted)] transition-colors hover:text-[var(--color-text)]"
            >
              {locale === 'zh' ? '主页' : 'Home'}
            </a>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-4">
            {navItems.map((item) => (
              <button
                aria-current={item.page === page ? 'page' : undefined}
                type="button"
                key={item.page}
                onClick={() => onNavigate(item.page)}
                className={`hidden cursor-pointer border-0 bg-transparent p-0 text-sm transition-colors lg:inline ${
                  item.page === page
                    ? 'font-medium text-[var(--color-accent)]'
                    : 'text-[var(--color-muted)] hover:text-[var(--color-text)]'
                }`}
              >
                {item.label}
              </button>
            ))}
            <SportFilterDropdown
              typeFilters={typeFilters}
              setTypeFilters={setTypeFilters}
              tabs={tabs}
            />
            <button
              type="button"
              aria-label={
                locale === 'zh'
                  ? dark
                    ? '切换浅色模式'
                    : '切换深色模式'
                  : dark
                    ? 'Switch to light mode'
                    : 'Switch to dark mode'
              }
              title={
                locale === 'zh'
                  ? dark
                    ? '切换浅色模式'
                    : '切换深色模式'
                  : dark
                    ? 'Switch to light mode'
                    : 'Switch to dark mode'
              }
              onClick={toggleTheme}
              className="flex h-8 w-8 items-center justify-center rounded-lg transition-colors hover:bg-[var(--color-card)]"
            >
              {dark ? (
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
                    d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"
                  />
                </svg>
              ) : (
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
                    d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"
                  />
                </svg>
              )}
            </button>
            <button
              type="button"
              onClick={() => setLocale(locale === 'zh' ? 'en' : 'zh')}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-xs font-bold text-[var(--color-muted)] transition-colors hover:bg-[var(--color-card)] hover:text-[var(--color-text)]"
              title={locale === 'zh' ? 'Switch to English' : '切换中文'}
            >
              {locale === 'zh' ? 'EN' : '中'}
            </button>
            <a
              href="https://github.com/Xunfeng-1/workouts"
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--color-muted)] transition-colors hover:bg-[var(--color-card)] hover:text-[var(--color-text)]"
              title="GitHub"
            >
              <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
              </svg>
            </a>
          </div>
        </div>
      </header>

      <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-[var(--color-border)] bg-[var(--color-bg)]/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden">
        <div className="grid grid-cols-4">
          {mobileNavItems.map(({ label, page: itemPage, Icon }) => (
            <button
              type="button"
              key={itemPage}
              onClick={() => {
                onNavigate(itemPage);
                window.scrollTo({ top: 0 });
              }}
              className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] transition-colors ${
                itemPage === page
                  ? 'font-medium text-[var(--color-accent)]'
                  : 'text-[var(--color-muted)]'
              }`}
            >
              <Icon className="h-5 w-5" />
              {label}
            </button>
          ))}
        </div>
      </nav>
    </>
  );
}
