import React, { useRef } from 'react';
import { RotateCcw, X } from 'lucide-react';
import {
  DEFAULT_EQ,
  EQ_LABELS,
  EQ_PRESETS,
  type AppStyle,
  type EqSettings,
  type ThemeMode,
} from '../types/music';
import { surfaceClasses } from '../store/storage';
import { useAnimatedMount } from '../hooks/useAnimatedMount';

interface EqualizerModalProps {
  open: boolean;
  onClose: () => void;
  eq: EqSettings;
  accent: string;
  appStyle: AppStyle;
  themeMode: ThemeMode;
  onChange: (next: EqSettings) => void;
}

export const EqualizerModal: React.FC<EqualizerModalProps> = ({
  open,
  onClose,
  eq,
  accent,
  appStyle,
  themeMode,
  onChange,
}) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const dragging = useRef(false);
  const mount = useAnimatedMount(open, 220);

  if (!mount.shouldRender) return null;
  const surface = surfaceClasses(appStyle, themeMode);

  const updateFromPointer = (clientX: number, clientY: number) => {
    const rect = padRef.current?.getBoundingClientRect();
    if (!rect) return;
    const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -(((clientY - rect.top) / rect.height) * 2 - 1);
    onChange({
      ...eq,
      enabled: true,
      mode: 'dynamic',
      toneX: Math.max(-1, Math.min(1, nx)),
      toneY: Math.max(-1, Math.min(1, ny)),
    });
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm transition-opacity duration-220 ease-out ${
        mount.visible ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
      onClick={onClose}
    >
      <div
        className={`w-full max-w-lg rounded-3xl p-5 flex flex-col gap-5 max-h-[90vh] overflow-y-auto ${surface} transition-[transform,opacity] duration-240 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          mount.visible
            ? 'opacity-100 scale-100 translate-y-0'
            : 'opacity-0 scale-95 translate-y-4'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-title font-extrabold text-lg">Equalizer</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Dynamic tone pad &amp; 7-band parametric curve
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              role="switch"
              aria-checked={eq.enabled}
              onClick={() => onChange({ ...eq, enabled: !eq.enabled })}
              className="w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer"
              style={{
                backgroundColor: eq.enabled ? accent : 'rgba(142,142,147,0.35)',
              }}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  eq.enabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
            <button
              type="button"
              onClick={() => onChange({ ...DEFAULT_EQ, enabled: eq.enabled, mode: eq.mode })}
              className="p-2 rounded-full hover:bg-current/10 transition-colors cursor-pointer"
              title="Reset all bands"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-full hover:bg-current/10 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mode switcher */}
        <div className="grid grid-cols-2 p-1 rounded-2xl bg-current/8">
          {(['dynamic', 'manual'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onChange({ ...eq, mode: m })}
              className={`py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer capitalize ${
                eq.mode === m
                  ? 'bg-white text-black shadow'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        {eq.mode === 'dynamic' ? (
          <div key="eq-dynamic" className="animate-tab-enter space-y-3">
            <div
              ref={padRef}
              className="relative h-56 rounded-2xl overflow-hidden cursor-crosshair select-none touch-none border border-current/12"
              style={{
                backgroundImage:
                  'radial-gradient(rgba(142,142,147,0.35) 1.5px, transparent 1.5px)',
                backgroundSize: '20px 20px',
                backgroundColor: 'rgba(128,128,128,0.06)',
              }}
              onPointerDown={(e) => {
                dragging.current = true;
                (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
                updateFromPointer(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (!dragging.current) return;
                updateFromPointer(e.clientX, e.clientY);
              }}
              onPointerUp={() => {
                dragging.current = false;
              }}
            >
              {/* Axis labels */}
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] pointer-events-none">
                Warm
              </span>
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] pointer-events-none">
                Bright
              </span>
              <span className="absolute top-2.5 left-1/2 -translate-x-1/2 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] pointer-events-none">
                Mid-Forward
              </span>
              <span className="absolute bottom-2.5 left-1/2 -translate-x-1/2 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] pointer-events-none">
                Scooped
              </span>

              {/* Crosshair */}
              <div className="absolute inset-x-0 top-1/2 h-px bg-current/10 pointer-events-none" />
              <div className="absolute inset-y-0 left-1/2 w-px bg-current/10 pointer-events-none" />

              {/* Puck */}
              <div
                className="absolute w-10 h-10 -ml-5 -mt-5 rounded-full shadow-lg border-2 border-white flex items-center justify-center pointer-events-none transition-[left,top] duration-75"
                style={{
                  left: `${((eq.toneX + 1) / 2) * 100}%`,
                  top: `${((-eq.toneY + 1) / 2) * 100}%`,
                  backgroundColor: eq.enabled ? accent : '#71717a',
                  boxShadow: eq.enabled ? `0 0 24px ${accent}88` : undefined,
                }}
              >
                <div className="w-2.5 h-2.5 rounded-full bg-white" />
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
              <span>Curve shape</span>
              <div className="flex gap-1.5">
                {[false, true].map((focused) => (
                  <button
                    key={String(focused)}
                    type="button"
                    onClick={() => onChange({ ...eq, focused })}
                    className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                      eq.focused === focused ? 'text-white' : 'bg-current/10 text-[var(--text-muted)]'
                    }`}
                    style={eq.focused === focused ? { backgroundColor: accent } : undefined}
                  >
                    {focused ? 'Focused' : 'Broad'}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div key="eq-manual" className="animate-tab-enter space-y-4">
            {/* Presets */}
            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
              {Object.keys(EQ_PRESETS).map((presetName) => {
                const active = eq.preset === presetName;
                return (
                  <button
                    key={presetName}
                    type="button"
                    onClick={() =>
                      onChange({
                        ...eq,
                        enabled: true,
                        preset: presetName,
                        bands: [...EQ_PRESETS[presetName]],
                      })
                    }
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                      active ? 'text-white' : 'bg-current/8 text-[var(--text-muted)] hover:bg-current/15'
                    }`}
                    style={active ? { backgroundColor: accent } : undefined}
                  >
                    {presetName}
                  </button>
                );
              })}
            </div>

            {/* 7-band sliders */}
            <div className="grid grid-cols-7 gap-2 pt-2">
              {EQ_LABELS.map((label, idx) => {
                const val = eq.bands[idx] ?? 0;
                return (
                  <div key={label} className="flex flex-col items-center gap-2">
                    <span className="text-[10px] font-semibold tabular-nums text-[var(--text-muted)]">
                      {val > 0 ? `+${val.toFixed(0)}` : val.toFixed(0)}
                    </span>
                    <div className="h-36 flex items-center justify-center">
                      <input
                        type="range"
                        min={-12}
                        max={12}
                        step={0.5}
                        value={val}
                        onChange={(e) => {
                          const nextBands = [...eq.bands];
                          nextBands[idx] = Number(e.target.value);
                          onChange({
                            ...eq,
                            enabled: true,
                            preset: 'Custom',
                            bands: nextBands,
                          });
                        }}
                        className="w-32 -rotate-90 dial-slider"
                        style={{
                          background: `linear-gradient(to right, ${accent} ${((val + 12) / 24) * 100}%, rgba(142,142,147,0.25) ${((val + 12) / 24) * 100}%)`,
                          height: '6px',
                          borderRadius: '9999px',
                        }}
                      />
                    </div>
                    <span className="text-[10px] text-[var(--text-muted)]">{label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Balance */}
        <div className="space-y-2 pt-2 border-t border-current/10">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold">Balance</span>
            <span className="text-[var(--text-muted)] tabular-nums">
              {Math.abs(eq.balance) < 0.05
                ? 'Center'
                : eq.balance < 0
                  ? `${Math.round(-eq.balance * 100)}% L`
                  : `${Math.round(eq.balance * 100)}% R`}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold text-[var(--text-muted)]">L</span>
            <input
              type="range"
              min={-1}
              max={1}
              step={0.05}
              value={eq.balance}
              onChange={(e) => onChange({ ...eq, enabled: true, balance: Number(e.target.value) })}
              className="flex-1 dial-slider"
              style={{
                background: 'rgba(142,142,147,0.25)',
                height: '6px',
                borderRadius: '9999px',
              }}
            />
            <span className="text-xs font-semibold text-[var(--text-muted)]">R</span>
          </div>
        </div>
      </div>
    </div>
  );
};
