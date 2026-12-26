import React from 'react';
import { ExternalLink, Globe, ShieldCheck } from 'lucide-react';
import { DialLogo } from './DialLogo';
import { PWAInstallButton } from './PWAInstallButton';

const YOUTUBE_MUSIC_URL = 'https://music.youtube.com/';

interface ConnectScreenProps {
  onSignIn: () => void;
  onContinueAsGuest: () => void;
  isSigningIn: boolean;
  notice: string | null;
}

export const ConnectScreen: React.FC<ConnectScreenProps> = ({
  onSignIn,
  onContinueAsGuest,
  isSigningIn,
  notice,
}) => {
  return (
    <div className="min-h-screen w-screen bg-black text-white flex items-center justify-center p-5 relative overflow-hidden">
      {/* Ambient glow */}
      <div
        className="pointer-events-none absolute -top-32 -left-24 w-[32rem] h-[32rem] rounded-full blur-[140px] opacity-30"
        style={{ backgroundColor: '#fa2d48' }}
      />
      <div
        className="pointer-events-none absolute -bottom-32 -right-24 w-[30rem] h-[30rem] rounded-full blur-[140px] opacity-25"
        style={{ backgroundColor: '#6366f1' }}
      />

      <div className="animate-view-enter relative z-10 w-full max-w-md rounded-3xl bg-zinc-950/80 backdrop-blur-2xl border border-white/12 p-7 shadow-[0_24px_80px_rgba(0,0,0,0.75)] space-y-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <DialLogo withBadge className="w-12 h-12 shrink-0" />
            <div className="min-w-0">
              <h1 className="font-title font-extrabold text-2xl tracking-tight leading-none">
                Usic
              </h1>
              <p className="text-xs text-zinc-400 mt-1 truncate">
                YouTube Music &amp; Streaming Player
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onContinueAsGuest}
            className="smooth-interactive text-xs font-semibold text-zinc-300 hover:text-white px-3 py-1.5 rounded-full bg-white/8 hover:bg-white/14 cursor-pointer shrink-0"
          >
            Guest Mode
          </button>
        </div>

        <div className="space-y-2">
          <h2 className="text-lg font-bold tracking-tight">
            Sign in to YouTube Music
          </h2>
          <p className="text-sm text-zinc-400 leading-relaxed">
            Sign in with your real Google account to load your YouTube Music playlists, liked tracks, and subscriptions.
          </p>
        </div>

        <div className="space-y-2.5">
          {/* Official Google OAuth Sign-in Button */}
          <button
            type="button"
            onClick={onSignIn}
            disabled={isSigningIn}
            className="smooth-interactive w-full h-12 rounded-full bg-white text-[#1f1f1f] hover:bg-zinc-100 font-medium text-sm flex items-center justify-center gap-3 shadow-lg disabled:opacity-60 cursor-pointer"
          >
            <svg
              version="1.1"
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 48 48"
              className="w-5 h-5 shrink-0"
              aria-hidden="true"
            >
              <path
                fill="#EA4335"
                d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
              />
              <path
                fill="#4285F4"
                d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
              />
              <path
                fill="#FBBC05"
                d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
              />
              <path
                fill="#34A853"
                d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
              />
              <path fill="none" d="M0 0h48v48H0z" />
            </svg>
            <span>{isSigningIn ? 'Signing in...' : 'Sign in with Google'}</span>
          </button>

          {/* Direct link to real YouTube Music web app */}
          <a
            href={YOUTUBE_MUSIC_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="smooth-interactive w-full h-11 rounded-full bg-zinc-900 border border-white/15 hover:bg-zinc-800 text-zinc-200 hover:text-white font-medium text-sm flex items-center justify-center gap-2"
          >
            <ExternalLink className="w-4 h-4 text-[#fa2d48]" />
            <span>Open music.youtube.com</span>
          </a>

          <div className="flex justify-center pt-1">
            <PWAInstallButton accent="#fa2d48" compact />
          </div>
        </div>

        {notice && (
          <div className="animate-fade-soft rounded-2xl bg-red-500/15 border border-red-500/30 px-3.5 py-2.5 text-xs text-red-200 leading-relaxed">
            {notice}
          </div>
        )}

        <p className="text-[11px] text-zinc-500 leading-relaxed">
          Browsers block embedding Google&apos;s YouTube Music login page inside another site. Usic uses Google&apos;s official OAuth pop-up with read-only YouTube access—never passwords or fake cookies.
        </p>

        <div className="grid grid-cols-2 gap-2 text-[11px] text-zinc-400">
          <div className="flex items-center gap-2 bg-white/5 rounded-xl p-2.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>Read-only YouTube API</span>
          </div>
          <div className="flex items-center gap-2 bg-white/5 rounded-xl p-2.5">
            <Globe className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span>Official Google OAuth</span>
          </div>
        </div>
      </div>
    </div>
  );
};
