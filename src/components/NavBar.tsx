import React from 'react';
import { Settings } from 'lucide-react';
import type { AppStyle, NavTab, ThemeMode } from '../types/music';

export type RailSection =
  | 'quick_picks'
  | 'explore'
  | 'playlists'
  | 'library'
  | 'search'
  | 'settings';

interface NavBarProps {
  activeTab: NavTab;
  activeSection: RailSection;
  onSelectSection: (section: RailSection) => void;
  appStyle: AppStyle;
  themeMode: ThemeMode;
  accent: string;
}

const RAIL_ITEMS: Array<{
  id: 'quick_picks' | 'explore' | 'playlists' | 'library';
  label: string;
}> = [
  { id: 'quick_picks', label: 'Home' },
  { id: 'explore', label: 'Explore' },
  { id: 'playlists', label: 'Playlists' },
  { id: 'library', label: 'Library' },
];

export const NavBar: React.FC<NavBarProps> = React.memo(
  ({ activeSection, onSelectSection, accent }) => {
    return (
      <aside
        className="flex flex-col items-center w-[36px] sm:w-[42px] shrink-0 h-full pt-3 pb-4 bg-transparent select-none z-20"
        aria-label="Primary navigation"
      >
        {/* Top Settings icon */}
        <button
          type="button"
          onClick={() => onSelectSection('settings')}
          className={`smooth-interactive w-8 h-8 rounded-full flex items-center justify-center cursor-pointer shrink-0 hover:bg-current/10 ${
            activeSection === 'settings'
              ? 'text-[var(--text)] scale-105'
              : 'text-[var(--text-muted)]/75 hover:text-[var(--text)]'
          }`}
          title="Settings"
          aria-label="Settings"
          aria-current={activeSection === 'settings' ? 'page' : undefined}
        >
          <Settings
            className="w-[17px] h-[17px] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:rotate-45"
            strokeWidth={activeSection === 'settings' ? 2.3 : 1.85}
          />
        </button>

        {/* Slim transparent text-only vertical navigation tabs */}
        <nav className="flex-1 flex flex-col items-center justify-center gap-7 sm:gap-8 py-2 overflow-y-auto no-scrollbar">
          {RAIL_ITEMS.map((item) => {
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                className={`smooth-interactive relative flex items-center justify-center min-w-[32px] py-1 px-0.5 cursor-pointer focus-visible:outline-none ${
                  active
                    ? 'text-[var(--text)] scale-105'
                    : 'text-[var(--text-muted)]/65 hover:text-[var(--text)]'
                }`}
                aria-current={active ? 'page' : undefined}
              >
                <span
                  className={`vimusic-rail-label text-[12.5px] sm:text-[13px] leading-none tracking-[0.015em] whitespace-nowrap transition-[font-weight,opacity] duration-200 ${
                    active ? 'font-semibold opacity-100' : 'font-normal opacity-80'
                  }`}
                >
                  {item.label}
                </span>
                <span
                  className={`absolute left-0.5 w-[3px] rounded-full transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    active ? 'h-3.5 opacity-100 scale-y-100' : 'h-0 opacity-0 scale-y-0'
                  }`}
                  style={{ backgroundColor: accent }}
                />
              </button>
            );
          })}
        </nav>
      </aside>
    );
  }
);

NavBar.displayName = 'NavBar';
