import React from 'react';
import { Link2, Lock, RotateCcw, SlidersHorizontal, Unlock, X } from 'lucide-react';
import {
  DEFAULT_AUDIO_FX,
  formatSpeed,
  isAudioFxNormal,
  type AppStyle,
  type AudioFx,
  type ThemeMode,
} from '../types/music';
import { surfaceClasses } from '../store/storage';
import { useAnimatedMount } from '../hooks/useAnimatedMount';

interface AudioEffectsModalProps {
  open: boolean;
  onClose: () => void;
  fx: AudioFx;
  trackTitle: string;
  lockToSong: boolean;
  chainAcrossQueue: boolean;
  accent: string;
  appStyle: AppStyle;
  themeMode: ThemeMode;
  onChangeFx: (next: AudioFx) => void;
  onToggleLock: () => void;
  onToggleChain: () => void;
  onOpenEqualizer: () => void;
}

export const AudioEffectsModal: React.FC<AudioEffectsModalProps> = ({
  open,
  onClose,
  fx,
  trackTitle,
  lockToSong,
  chainAcrossQueue,
  accent,
  appStyle,
  themeMode,
  onChangeFx,
  onToggleLock,
  onToggleChain,
  onOpenEqualizer,
}) => {
  const mount = useAnimatedMount(open, 220);
  if (!mount.shouldRender) return null;
  const surface = surfaceClasses(appStyle, themeMode);
  const normal = isAudioFxNormal(fx);

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm transition-opacity duration-220 ease-out ${
        mount.visible ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
      onClick={onClose}
    >
      <div
        className={`w-full max-w-md rounded-3xl p-5 flex flex-col gap-5 ${surface} transition-[transform,opacity] duration-240 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          mount.visible
            ? 'opacity-100 scale-100 translate-y-0'
            : 'opacity-0 scale-95 translate-y-4'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-title font-extrabold text-lg">Audio Effects</h2>
            <p className="text-xs text-[var(--text-muted)] truncate max-w-[260px]">
              Real-time DSP · {trackTitle}
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onChangeFx({ ...DEFAULT_AUDIO_FX })}
              disabled={normal}
              className="p-2 rounded-full hover:bg-current/10 disabled:opacity-35 transition-colors cursor-pointer"
              title="Reset effects"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-full hover:bg-current/10 transition-colors cursor-pointer"
              aria-label="Close audio effects"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Speed */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium">Speed</span>
            <span className="font-semibold tabular-nums" style={{ color: accent }}>
              {formatSpeed(fx.speed)}
            </span>
          </div>
          <input
            type="range"
            min={0.2}
            max={2.0}
            step={0.2}
            value={fx.speed}
            onChange={(e) => onChangeFx({ ...fx, speed: Number(e.target.value) })}
            className="w-full dial-slider"
            style={{
              background: `linear-gradient(to right, ${accent} ${((fx.speed - 0.2) / 1.8) * 100}%, rgba(142,142,147,0.25) ${((fx.speed - 0.2) / 1.8) * 100}%)`,
              height: '6px',
              borderRadius: '9999px',
            }}
          />
          <div className="flex justify-between text-[10px] text-[var(--text-muted)]">
            <span>0.2x</span>
            <span>1x</span>
            <span>2x</span>
          </div>
        </div>

        {/* Pitch shift */}
        <label className="flex items-center justify-between py-2 border-y border-current/10 cursor-pointer">
          <div>
            <div className="text-sm font-medium">Pitch Shift</div>
            <div className="text-[11px] text-[var(--text-muted)]">
              Let playback speed raise or lower musical pitch
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={fx.pitchShift}
            onClick={() => onChangeFx({ ...fx, pitchShift: !fx.pitchShift })}
            className="w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer shrink-0"
            style={{
              backgroundColor: fx.pitchShift ? accent : 'rgba(142,142,147,0.35)',
            }}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                fx.pitchShift ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </label>

        {/* Reverb */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium">Reverb</span>
            <span className="text-xs font-semibold tabular-nums text-[var(--text-muted)]">
              {fx.reverb}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={10}
            value={fx.reverb}
            onChange={(e) => onChangeFx({ ...fx, reverb: Number(e.target.value) })}
            className="w-full dial-slider"
            style={{
              background: `linear-gradient(to right, ${accent} ${fx.reverb}%, rgba(142,142,147,0.25) ${fx.reverb}%)`,
              height: '6px',
              borderRadius: '9999px',
            }}
          />
        </div>

        {/* Muffle (Low-pass) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium">Muffle (Low-pass)</span>
            <span className="text-xs font-semibold tabular-nums text-[var(--text-muted)]">
              {fx.muffle}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={10}
            value={fx.muffle}
            onChange={(e) => onChangeFx({ ...fx, muffle: Number(e.target.value) })}
            className="w-full dial-slider"
            style={{
              background: `linear-gradient(to right, ${accent} ${fx.muffle}%, rgba(142,142,147,0.25) ${fx.muffle}%)`,
              height: '6px',
              borderRadius: '9999px',
            }}
          />
        </div>

        {/* 8D Spatial Circle */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium">8D Spatial Panning</span>
            <span className="text-xs font-semibold tabular-nums text-[var(--text-muted)]">
              {fx.circle}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={20}
            value={fx.circle}
            onChange={(e) => onChangeFx({ ...fx, circle: Number(e.target.value) })}
            className="w-full dial-slider"
            style={{
              background: `linear-gradient(to right, ${accent} ${fx.circle}%, rgba(142,142,147,0.25) ${fx.circle}%)`,
              height: '6px',
              borderRadius: '9999px',
            }}
          />
        </div>

        {/* Lock & Chain switches matching AudioFx.kt */}
        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={onToggleLock}
            className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-2xl text-xs font-semibold transition-all cursor-pointer border ${
              lockToSong
                ? 'text-white border-transparent'
                : 'border-current/15 text-[var(--text-muted)] hover:bg-current/5'
            }`}
            style={lockToSong ? { backgroundColor: accent } : undefined}
          >
            {lockToSong ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
            <span>{lockToSong ? 'Saved for Song' : 'Lock to Song'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleChain}
            className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-2xl text-xs font-semibold transition-all cursor-pointer border ${
              chainAcrossQueue
                ? 'text-white border-transparent'
                : 'border-current/15 text-[var(--text-muted)] hover:bg-current/5'
            }`}
            style={chainAcrossQueue ? { backgroundColor: accent } : undefined}
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>{chainAcrossQueue ? 'Carry Queue On' : 'Reset Next Song'}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenEqualizer();
          }}
          className="flex items-center justify-center gap-2 py-2.5 rounded-2xl bg-current/8 hover:bg-current/12 text-sm font-medium transition-colors cursor-pointer"
        >
          <SlidersHorizontal className="w-4 h-4" />
          <span>Open Equalizer</span>
        </button>
      </div>
    </div>
  );
};
